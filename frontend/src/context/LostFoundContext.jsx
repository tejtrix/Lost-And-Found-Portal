import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

const LostFoundContext = createContext(null);

function resolveImageUrl(imagePath) {
  if (!imagePath) return '';
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('data:')) {
    return imagePath;
  }
  const normalizedPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

function normalizeBackendItem(raw, type) {
  const aiFeatures = raw.ai_analysis?.features || [];
  const fallbackTags = [raw.category, raw.color, raw.brand !== 'Unknown' ? raw.brand : null].filter(Boolean);

  return {
    id: `${type}-${raw.id}`,
    dbId: raw.id,
    type,
    name: raw.item_name,
    category: raw.category,
    description: raw.description,
    brand: raw.brand,
    color: raw.color,
    location: raw.location,
    dateTime: raw.date_time,
    image: resolveImageUrl(raw.image_path),
    identifyingDetails: raw.identifying_details || '',
    reporterName: raw.reporter_name,
    reporterContact: raw.reporter_contact,
    status: raw.status || 'open',
    aiDescription: raw.ai_description || raw.ai_analysis?.description || '',
    aiAnalysis: raw.ai_analysis || null,
    aiError: raw.ai_error || null,
    aiTags: aiFeatures.length > 0 ? aiFeatures : fallbackTags,
    createdAt: raw.created_at,
  };
}

function formatVerificationStatus(rawStatus) {
  if (!rawStatus || rawStatus === 'pending_verification' || rawStatus === 'pending') {
    return 'Pending Verification';
  }
  if (rawStatus === 'verified' || rawStatus === 'approved') return 'Verified';
  if (rawStatus === 'manual_review') return 'Manual Review';
  if (rawStatus === 'rejected') return 'Rejected';
  return rawStatus;
}

function formatRecoveryStatus(rawStatus) {
  if (rawStatus === 'ownership_verified') return 'Ownership Verified';
  if (rawStatus === 'handover_scheduled') return 'Handover Scheduled';
  if (rawStatus === 'recovered') return 'Recovered';
  return formatVerificationStatus(rawStatus);
}

function normalizeMatch(raw) {
  const normalizedStatus = formatVerificationStatus(raw.verification_status || raw.status);
  return {
    id: `match-${raw.id}`,
    dbId: raw.id,
    lostItemId: raw.lost_item ? `lost-${raw.lost_item.id}` : null,
    foundItemId: raw.found_item ? `found-${raw.found_item.id}` : null,
    lostItem: raw.lost_item ? normalizeBackendItem(raw.lost_item, 'lost') : null,
    foundItem: raw.found_item ? normalizeBackendItem(raw.found_item, 'found') : null,
    confidenceScore: raw.match_score ?? raw.confidence_score ?? 0,
    visualSimilarity: raw.visual_similarity ?? 0,
    descriptionSimilarity: raw.description_similarity ?? 0,
    locationCompatibility: raw.location_compatibility ?? 0,
    timestampCompatibility: raw.timestamp_compatibility ?? 0,
    matchingFeatures: raw.matching_features || [],
    differences: raw.differences || [],
    aiExplanation: raw.explanation || raw.ai_explanation || '',
    verificationStatus: normalizedStatus,
    recoveryStage: formatRecoveryStatus(raw.recovery_stage || normalizedStatus),
    meetupSpot: raw.meetup_spot || 'Campus Security Desk',
    pickupCode: raw.pickup_code || `DET-${raw.id}`,
    verificationQuestions: raw.verification_questions || [],
    updatedAt: raw.updated_at,
  };
}

function normalizeRecoveryRecord(raw) {
  return {
    id: raw.id,
    matchId: raw.match_id,
    verificationId: raw.verification_id,
    handoverLocation: raw.handover_location || '',
    scheduledTime: raw.scheduled_time || '',
    rawStatus: raw.recovery_status,
    recoveryStatus: formatRecoveryStatus(raw.recovery_status),
    pickupCode: raw.pickup_code,
    lostItemName: raw.lost_item_name || 'Verified Lost Item',
    foundItemName: raw.found_item_name || 'Matched Found Item',
    ownerName: raw.owner_name || 'Verified Claimant',
    image: resolveImageUrl(raw.image_path),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function normalizeNotification(raw) {
  return {
    id: raw.id,
    recipientId: raw.recipient_id,
    eventType: raw.event_type,
    title: raw.title,
    message: raw.message,
    matchId: raw.match_id,
    isRead: Boolean(raw.is_read),
    createdAt: raw.created_at,
  };
}

export function LostFoundProvider({ children }) {
  const [items, setItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [recoveryRecords, setRecoveryRecords] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState({
    totalLost: 0,
    totalFound: 0,
    potentialMatches: 0,
    successfullyRecovered: 0,
  });
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [selectedItemId, setSelectedItemId] = useState(null);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const [lostRes, foundRes, matchesRes, statsRes, recoveryRes, notifRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/lost-items`),
        fetch(`${API_BASE_URL}/api/found-items`),
        fetch(`${API_BASE_URL}/api/matches`),
        fetch(`${API_BASE_URL}/api/dashboard/stats`),
        fetch(`${API_BASE_URL}/api/recovery`),
        fetch(`${API_BASE_URL}/api/notifications`),
      ]);

      if (
        !lostRes.ok ||
        !foundRes.ok ||
        !matchesRes.ok ||
        !statsRes.ok ||
        !recoveryRes.ok ||
        !notifRes.ok
      ) {
        throw new Error('Backend API returned an unexpected error status.');
      }

      const [lostData, foundData, matchesData, statsData, recoveryData, notifData] =
        await Promise.all([
          lostRes.json(),
          foundRes.json(),
          matchesRes.json(),
          statsRes.json(),
          recoveryRes.json(),
          notifRes.json(),
        ]);

      const combinedItems = [
        ...lostData.map((item) => normalizeBackendItem(item, 'lost')),
        ...foundData.map((item) => normalizeBackendItem(item, 'found')),
      ].sort((a, b) => new Date(b.createdAt || b.dateTime) - new Date(a.createdAt || a.dateTime));

      setItems(combinedItems);
      setMatches(matchesData.map(normalizeMatch));
      setRecoveryRecords(recoveryData.map(normalizeRecoveryRecord));
      setNotifications(notifData.map(normalizeNotification));
      setStats({
        totalLost: statsData.total_lost_items ?? 0,
        totalFound: statsData.total_found_items ?? 0,
        potentialMatches: statsData.potential_matches ?? 0,
        successfullyRecovered: statsData.successfully_recovered ?? 0,
      });
    } catch (err) {
      setApiError(
        err?.message || `Unable to connect to the FastAPI backend at ${API_BASE_URL}.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const submitLostItem = async (formInput) => {
    const payload = new FormData();
    payload.append('item_name', formInput.name);
    payload.append('category', formInput.category);
    payload.append('description', formInput.description);
    payload.append('brand', formInput.brand || 'Unspecified');
    payload.append('color', formInput.color);
    payload.append('location', formInput.location);
    payload.append('date_time', formInput.dateTime);
    if (formInput.privateOwnershipDetails) {
      payload.append('private_ownership_details', formInput.privateOwnershipDetails);
    }
    if (formInput.imageFile) {
      payload.append('image', formInput.imageFile);
    }

    const response = await fetch(`${API_BASE_URL}/api/lost-items`, {
      method: 'POST',
      body: payload,
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || 'Failed to submit lost item report.');
    }

    const createdRaw = await response.json();
    const createdItem = normalizeBackendItem(createdRaw, 'lost');

    await refreshData();
    return createdItem;
  };

  const submitFoundItem = async (formInput) => {
    const payload = new FormData();
    payload.append('description', formInput.description);
    payload.append('location', formInput.location);
    payload.append('date_time', formInput.dateTime);
    if (formInput.identifyingDetails) {
      payload.append('identifying_details', formInput.identifyingDetails);
    }
    if (formInput.imageFile) {
      payload.append('image', formInput.imageFile);
    }

    const response = await fetch(`${API_BASE_URL}/api/found-items`, {
      method: 'POST',
      body: payload,
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || 'Failed to submit found item report.');
    }

    const createdRaw = await response.json();
    const createdItem = normalizeBackendItem(createdRaw, 'found');

    await refreshData();
    return createdItem;
  };

  const runAiDetective = async () => {
    const response = await fetch(`${API_BASE_URL}/api/matches/run`, {
      method: 'POST',
    });
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || 'Failed to run AI Detective matching engine.');
    }
    const result = await response.json();
    await refreshData();
    return result;
  };

  const investigateMatch = async (matchDbId) => {
    const response = await fetch(`${API_BASE_URL}/api/matches/${matchDbId}/refresh`, {
      method: 'POST',
    });
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.detail || 'Failed to investigate match.');
    }
    const updatedRaw = await response.json();
    const normalized = normalizeMatch(updatedRaw);
    setMatches((prev) => prev.map((m) => (m.dbId === matchDbId ? normalized : m)));
    return normalized;
  };

  const generateVerificationQuestions = async (matchDbId, claimantId = 'campus-claimant') => {
    const response = await fetch(`${API_BASE_URL}/api/verification/${matchDbId}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimant_id: claimantId }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to generate verification questions.');
    }
    return data;
  };

  const submitVerificationAnswers = async (matchDbId, answers, claimantId = 'campus-claimant') => {
    const response = await fetch(`${API_BASE_URL}/api/verification/${matchDbId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimant_id: claimantId, answers }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to submit verification answers.');
    }
    await refreshData();
    return data;
  };

  const initiateRecovery = async (matchDbId) => {
    const response = await fetch(`${API_BASE_URL}/api/recovery/${matchDbId}/initiate`, {
      method: 'POST',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Unable to initiate recovery.');
    }
    await refreshData();
    return normalizeRecoveryRecord(data);
  };

  const scheduleRecoveryHandover = async (recoveryId, handoverLocation, scheduledTime) => {
    const response = await fetch(`${API_BASE_URL}/api/recovery/${recoveryId}/schedule`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handover_location: handoverLocation,
        scheduled_time: scheduledTime,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to schedule handover.');
    }
    await refreshData();
    return normalizeRecoveryRecord(data);
  };

  const completeRecoveryHandover = async (recoveryId) => {
    const response = await fetch(`${API_BASE_URL}/api/recovery/${recoveryId}/complete`, {
      method: 'PUT',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to complete recovery.');
    }
    await refreshData();
    return normalizeRecoveryRecord(data);
  };

  const markNotificationRead = async (notificationId) => {
    const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
    if (!response.ok) return;
    const updated = normalizeNotification(await response.json());
    setNotifications((prev) => prev.map((n) => (n.id === notificationId ? updated : n)));
  };

  const markAllNotificationsRead = async () => {
    const response = await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
      method: 'PUT',
    });
    if (!response.ok) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const deleteNotification = async (notificationId) => {
    const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}`, {
      method: 'DELETE',
    });
    if (!response.ok) return;
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      items,
      matches,
      recoveryRecords,
      notifications,
      unreadCount,
      stats,
      loading,
      apiError,
      selectedItemId,
      setSelectedItemId,
      refreshData,
      submitLostItem,
      submitFoundItem,
      runAiDetective,
      investigateMatch,
      generateVerificationQuestions,
      submitVerificationAnswers,
      initiateRecovery,
      scheduleRecoveryHandover,
      completeRecoveryHandover,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
    }),
    [
      items,
      matches,
      recoveryRecords,
      notifications,
      unreadCount,
      stats,
      loading,
      apiError,
      selectedItemId,
      refreshData,
    ]
  );

  return <LostFoundContext.Provider value={value}>{children}</LostFoundContext.Provider>;
}

export function useLostFound() {
  const context = useContext(LostFoundContext);
  if (!context) {
    throw new Error('useLostFound must be used within a LostFoundProvider');
  }
  return context;
}
