import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CAMPUS_LOCATIONS } from '../data/mockData';
import { useLostFound } from '../context/LostFoundContext';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime } from '../utils/formatters';

const RECOVERY_STAGES = [
  {
    key: 'ownership_verified',
    title: 'Ownership Verified',
    description: 'Claimant passed verification; schedule a campus handover.',
    icon: ShieldCheck,
    accent: 'border-cyan-500/30 text-cyan-300 bg-cyan-500/10',
  },
  {
    key: 'handover_scheduled',
    title: 'Handover Scheduled',
    description: 'Location and time confirmed; ready for physical pickup.',
    icon: Truck,
    accent: 'border-purple-500/30 text-purple-300 bg-purple-500/10',
  },
  {
    key: 'recovered',
    title: 'Recovered',
    description: 'Handover confirmed and item marked as recovered.',
    icon: CheckCircle2,
    accent: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10',
  },
];

export function RecoveryTracker() {
  const {
    matches,
    recoveryRecords,
    loading,
    initiateRecovery,
    scheduleRecoveryHandover,
    completeRecoveryHandover,
  } = useLostFound();

  const [scheduleForms, setScheduleForms] = useState({});
  const [busyKey, setBusyKey] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const initiatedMatchIds = new Set(recoveryRecords.map((rec) => rec.matchId));
  const verifiedPendingInitiation = matches.filter(
    (m) => m.verificationStatus === 'Verified' && !initiatedMatchIds.has(m.dbId)
  );

  const updateScheduleField = (recoveryId, field, value) => {
    setScheduleForms((prev) => ({
      ...prev,
      [recoveryId]: {
        location: prev[recoveryId]?.location || '',
        time: prev[recoveryId]?.time || '',
        [field]: value,
      },
    }));
  };

  const handleInitiate = async (matchDbId) => {
    setBusyKey(`init-${matchDbId}`);
    setErrorMsg('');
    setNotice('');
    try {
      const created = await initiateRecovery(matchDbId);
      setNotice(`Recovery initiated with pickup code ${created.pickupCode}.`);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not initiate recovery.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSchedule = async (e, rec) => {
    e.preventDefault();
    const form = scheduleForms[rec.id] || {};
    const location = (form.location || rec.handoverLocation || '').trim();
    const scheduledTime = (form.time || rec.scheduledTime || '').trim();

    if (!location || !scheduledTime) {
      setErrorMsg('Please select a handover location and scheduled time.');
      return;
    }

    setBusyKey(`schedule-${rec.id}`);
    setErrorMsg('');
    setNotice('');
    try {
      await scheduleRecoveryHandover(rec.id, location, scheduledTime);
      setNotice(`Handover scheduled at ${location}.`);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not schedule handover.');
    } finally {
      setBusyKey('');
    }
  };

  const handleComplete = async (recId) => {
    setBusyKey(`complete-${recId}`);
    setErrorMsg('');
    setNotice('');
    try {
      await completeRecoveryHandover(recId);
      setNotice('Recovery completed! Dashboard statistics have been updated.');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not mark item as recovered.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
            <PackageCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Recovery Coordinator</h1>
            <p className="text-sm text-slate-400">
              Schedule safe campus handovers for verified matches and confirm recovery completion.
            </p>
          </div>
        </div>

        <Link
          to="/detective"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
        >
          Review AI Matches
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {notice && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Verified Matches Ready to Initiate */}
      {verifiedPendingInitiation.length > 0 && (
        <section className="glass-card rounded-3xl border border-cyan-500/30 p-5">
          <h2 className="text-sm font-semibold text-white">
            Verified Matches Ready for Recovery Initiation
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {verifiedPendingInitiation.map((match) => (
              <div
                key={match.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {match.lostItem?.name}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {match.confidenceScore}% match • Verified
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === `init-${match.dbId}`}
                  onClick={() => handleInitiate(match.dbId)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  {busyKey === `init-${match.dbId}` && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Initiate
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="glass-card flex items-center justify-center gap-3 rounded-3xl p-12 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
          Loading recovery records...
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {RECOVERY_STAGES.map((stage) => {
            const StageIcon = stage.icon;
            const stageRecords = recoveryRecords.filter(
              (rec) => rec.rawStatus === stage.key
            );

            return (
              <section key={stage.key} className="glass-card flex flex-col rounded-3xl p-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-800/80 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${stage.accent}`}
                    >
                      <StageIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-white">{stage.title}</h2>
                      <p className="text-[11px] text-slate-400">{stage.description}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs text-slate-200">
                    {stageRecords.length}
                  </span>
                </div>

                <div className="mt-4 flex-1 space-y-4">
                  {stageRecords.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-800 px-4 py-8 text-center text-xs text-slate-500">
                      No cases in this stage
                    </div>
                  ) : (
                    stageRecords.map((rec) => {
                      const form = scheduleForms[rec.id] || {};
                      return (
                        <div
                          key={rec.id}
                          className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-cyan-300">
                              Code: {rec.pickupCode}
                            </span>
                            <StatusBadge value={rec.recoveryStatus} />
                          </div>

                          <div className="mt-3 flex items-center gap-3">
                            {rec.image ? (
                              <img
                                src={rec.image}
                                alt={rec.lostItemName}
                                className="h-12 w-12 shrink-0 rounded-xl border border-slate-800 object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-[10px] text-slate-500">
                                No Img
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {rec.lostItemName}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                Owner: {rec.ownerName}
                              </p>
                            </div>
                          </div>

                          {rec.rawStatus === 'ownership_verified' && (
                            <form
                              onSubmit={(e) => handleSchedule(e, rec)}
                              className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                                Schedule Handover
                              </p>
                              <select
                                value={form.location ?? rec.handoverLocation ?? ''}
                                onChange={(e) =>
                                  updateScheduleField(rec.id, 'location', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                              >
                                <option value="">Select campus handover spot</option>
                                {CAMPUS_LOCATIONS.map((loc) => (
                                  <option key={loc} value={loc}>
                                    {loc}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="datetime-local"
                                value={form.time ?? rec.scheduledTime ?? ''}
                                onChange={(e) =>
                                  updateScheduleField(rec.id, 'time', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={busyKey === `schedule-${rec.id}`}
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 py-2 text-xs font-semibold text-white disabled:opacity-60"
                              >
                                {busyKey === `schedule-${rec.id}` && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                Schedule Handover
                              </button>
                            </form>
                          )}

                          {rec.rawStatus !== 'ownership_verified' && (
                            <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
                              <p className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                                <span>{rec.handoverLocation || 'Campus Desk'}</span>
                              </p>
                              <p className="flex items-center gap-1.5">
                                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                                <span>{formatDateTime(rec.scheduledTime)}</span>
                              </p>
                            </div>
                          )}

                          {rec.rawStatus === 'handover_scheduled' && (
                            <button
                              type="button"
                              disabled={busyKey === `complete-${rec.id}`}
                              onClick={() => handleComplete(rec.id)}
                              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
                            >
                              {busyKey === `complete-${rec.id}` && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              Mark as Recovered
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
