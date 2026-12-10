import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Radar,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useLostFound } from '../context/LostFoundContext';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, getScoreColor } from '../utils/formatters';

function SimilarityMeter({ label, score, icon: Icon, barClass }) {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-slate-300">
          <Icon className="h-3.5 w-3.5 text-cyan-300" />
          {label}
        </span>
        <span className="font-mono font-semibold text-white">{score}%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

export function Detective() {
  const {
    matches,
    loading,
    runAiDetective,
    investigateMatch,
    generateVerificationQuestions,
    submitVerificationAnswers,
    initiateRecovery,
    setSelectedItemId,
  } = useLostFound();
  const navigate = useNavigate();

  const [filter, setFilter] = useState('All');
  const [runningDetective, setRunningDetective] = useState(false);
  const [runNotice, setRunNotice] = useState('');
  const [runError, setRunError] = useState('');
  const [investigatingId, setInvestigatingId] = useState(null);
  const [activeMatch, setActiveMatch] = useState(null);

  // Verification modal state
  const [verifyingMatch, setVerifyingMatch] = useState(null);
  const [verificationState, setVerificationState] = useState(null);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [submittingAnswers, setSubmittingAnswers] = useState(false);
  const [initiatingRecovery, setInitiatingRecovery] = useState(false);
  const [answers, setAnswers] = useState({});
  const [verifyError, setVerifyError] = useState('');

  const filteredMatches = matches.filter((m) =>
    filter === 'All' ? true : m.verificationStatus === filter
  );

  const handleRunDetective = async () => {
    setRunningDetective(true);
    setRunNotice('');
    setRunError('');
    try {
      const result = await runAiDetective();
      setRunNotice(
        `AI Detective scan complete: ${result.new_matches_created} new match(es) detected (${result.total_matches} total).`
      );
    } catch (err) {
      setRunError(err?.message || 'Unable to run AI Detective matching.');
    } finally {
      setRunningDetective(false);
    }
  };

  const handleInvestigateMatch = async (match) => {
    setInvestigatingId(match.dbId);
    setRunError('');
    try {
      const refreshed = await investigateMatch(match.dbId);
      setActiveMatch(refreshed);
    } catch (err) {
      setRunError(err?.message || 'Could not refresh match investigation.');
      setActiveMatch(match);
    } finally {
      setInvestigatingId(null);
    }
  };

  const handleOpenVerifyModal = async (match) => {
    setVerifyingMatch(match);
    setVerificationState(null);
    setAnswers({});
    setVerifyError('');
    setGeneratingQuestions(true);

    try {
      const ver = await generateVerificationQuestions(match.dbId);
      setVerificationState(ver);
      if (ver.submitted_answers?.length) {
        const prefilled = {};
        ver.submitted_answers.forEach((ans, idx) => {
          prefilled[idx] = ans;
        });
        setAnswers(prefilled);
      }
    } catch (err) {
      setVerifyError(err?.message || 'Failed to load verification questions.');
    } finally {
      setGeneratingQuestions(false);
    }
  };

  const handleSubmitAnswers = async (e) => {
    e.preventDefault();
    if (!verifyingMatch || !verificationState) return;

    const questions = verificationState.questions || [];
    const prepared = questions.map((_, idx) => (answers[idx] || '').trim());
    if (prepared.some((ans) => !ans)) {
      setVerifyError('Please provide an answer for all 3 verification questions.');
      return;
    }

    setSubmittingAnswers(true);
    setVerifyError('');
    try {
      const updated = await submitVerificationAnswers(verifyingMatch.dbId, prepared);
      setVerificationState(updated);
    } catch (err) {
      setVerifyError(err?.message || 'Failed to validate verification answers.');
    } finally {
      setSubmittingAnswers(false);
    }
  };

  const handleProceedToRecovery = async () => {
    if (!verifyingMatch) return;
    setInitiatingRecovery(true);
    setVerifyError('');
    try {
      await initiateRecovery(verifyingMatch.dbId);
      setVerifyingMatch(null);
      navigate('/recovery');
    } catch (err) {
      if ((err?.message || '').toLowerCase().includes('already been initiated')) {
        setVerifyingMatch(null);
        navigate('/recovery');
        return;
      }
      setVerifyError(err?.message || 'Unable to initiate recovery coordination.');
    } finally {
      setInitiatingRecovery(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-purple-500/35 bg-purple-500/15 text-purple-300">
            <SearchCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">AI Detective Console</h1>
            <p className="text-sm text-slate-400">
              Compare lost and found evidence across visual, text, brand, colour, location, and time.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={runningDetective}
            onClick={handleRunDetective}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:opacity-95 disabled:opacity-60"
          >
            {runningDetective ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Radar className="h-4 w-4" />
            )}
            {runningDetective ? 'Running AI Detective...' : 'Run AI Detective'}
          </button>

          <div className="flex flex-wrap gap-1.5">
            {['All', 'Pending Verification', 'Manual Review', 'Verified', 'Rejected'].map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    filter === tab
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {runningDetective && (
        <div className="glass-card flex items-center gap-3 rounded-2xl border border-cyan-500/30 p-4 text-sm text-cyan-200">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
          <span>
            Scanning lost &amp; found items, computing weighted similarity scores, and running Gemini analysis...
          </span>
        </div>
      )}

      {runNotice && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{runNotice}</span>
        </div>
      )}

      {runError && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{runError}</span>
        </div>
      )}

      {loading ? (
        <div className="glass-card flex items-center justify-center gap-3 rounded-3xl p-12 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
          Loading potential matches...
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <p className="text-sm text-slate-400">
            No potential matches found yet. Submit lost and found reports or click{' '}
            <strong className="text-slate-200">Run AI Detective</strong> to scan for leads.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredMatches.map((match) => (
            <article
              key={match.id}
              className="glass-card overflow-hidden rounded-3xl p-5 sm:p-6"
            >
              {/* Case Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs text-slate-400">
                    CASE #{match.id.toUpperCase()}
                  </span>
                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${getScoreColor(
                      match.confidenceScore
                    )}`}
                  >
                    {match.confidenceScore}% Match
                  </span>
                  <StatusBadge value={match.verificationStatus} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={investigatingId === match.dbId}
                    onClick={() => handleInvestigateMatch(match)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-60"
                  >
                    {investigatingId === match.dbId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <SearchCheck className="h-3.5 w-3.5" />
                    )}
                    {investigatingId === match.dbId ? 'Investigating...' : 'Investigate Match'}
                  </button>

                  {match.verificationStatus === 'Verified' ? (
                    <button
                      type="button"
                      onClick={() => navigate('/recovery')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Recovery Tracker
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenVerifyModal(match)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition hover:opacity-95"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verify Ownership
                    </button>
                  )}
                </div>
              </div>

              {/* Side-by-Side Comparison */}
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {/* Lost Item */}
                <div
                  onClick={() => match.lostItem && setSelectedItemId(match.lostItem.id)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-rose-500/25 bg-slate-950/60 transition hover:border-rose-400/50"
                >
                  <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
                    <StatusBadge value="lost" />
                    <span className="text-xs text-slate-400">
                      {formatDateTime(match.lostItem?.dateTime)}
                    </span>
                  </div>
                  <div className="relative h-48 bg-slate-950">
                    {match.lostItem?.image ? (
                      <img
                        src={match.lostItem.image}
                        alt={match.lostItem.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No reference image
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-white group-hover:text-rose-200">
                      {match.lostItem?.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {match.lostItem?.description}
                    </p>
                    <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-300">
                      <MapPin className="h-3.5 w-3.5 text-rose-400" />
                      {match.lostItem?.location}
                    </p>
                  </div>
                </div>

                {/* Found Item */}
                <div
                  onClick={() => match.foundItem && setSelectedItemId(match.foundItem.id)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-cyan-500/25 bg-slate-950/60 transition hover:border-cyan-400/50"
                >
                  <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
                    <StatusBadge value="found" />
                    <span className="text-xs text-slate-400">
                      {formatDateTime(match.foundItem?.dateTime)}
                    </span>
                  </div>
                  <div className="relative h-48 bg-slate-950">
                    {match.foundItem?.image ? (
                      <img
                        src={match.foundItem.image}
                        alt={match.foundItem.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No evidence image
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-white group-hover:text-cyan-200">
                      {match.foundItem?.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {match.foundItem?.description}
                    </p>
                    <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-300">
                      <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                      {match.foundItem?.location}
                    </p>
                  </div>
                </div>
              </div>

              {/* Similarity Breakdown */}
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <SimilarityMeter
                  label="Visual Similarities"
                  score={match.visualSimilarity}
                  icon={Eye}
                  barClass="bg-gradient-to-r from-cyan-500 to-blue-500"
                />
                <SimilarityMeter
                  label="Description Similarities"
                  score={match.descriptionSimilarity}
                  icon={FileText}
                  barClass="bg-gradient-to-r from-purple-500 to-fuchsia-500"
                />
                <SimilarityMeter
                  label="Location Compatibility"
                  score={match.locationCompatibility}
                  icon={MapPin}
                  barClass="bg-gradient-to-r from-emerald-400 to-cyan-400"
                />
                <SimilarityMeter
                  label="Timestamp Compatibility"
                  score={match.timestampCompatibility}
                  icon={Clock}
                  barClass="bg-gradient-to-r from-amber-400 to-orange-400"
                />
              </div>

              {/* Matching Characteristics & Differences */}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Matching Characteristics
                  </div>
                  {match.matchingFeatures?.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-200">
                      {match.matchingFeatures.map((feature) => (
                        <li key={feature} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">
                      No specific matching attributes logged.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Differences &amp; Missing Evidence
                  </div>
                  {match.differences?.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-200">
                      {match.differences.map((diff) => (
                        <li key={diff} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>{diff}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-emerald-300/80">
                      No major discrepancies detected between reports.
                    </p>
                  )}
                </div>
              </div>

              {/* AI Explanation */}
              <div className="mt-4 rounded-2xl border border-purple-500/25 bg-gradient-to-r from-purple-500/10 to-cyan-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <BrainCircuit className="h-4 w-4" />
                  AI Explanation
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                  {match.aiExplanation}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Investigate Match Modal */}
      {activeMatch && (
        <div
          onClick={() => setActiveMatch(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setActiveMatch(null)}
              aria-label="Close investigation modal"
              className="absolute top-4 right-4 rounded-xl border border-slate-700 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs text-slate-400">
                INVESTIGATION • CASE #{activeMatch.id.toUpperCase()}
              </span>
              <span
                className={`rounded-full border px-3 py-0.5 font-mono text-xs font-semibold ${getScoreColor(
                  activeMatch.confidenceScore
                )}`}
              >
                {activeMatch.confidenceScore}% Match Confidence
              </span>
              <StatusBadge value={activeMatch.verificationStatus} />
            </div>

            <h2 className="mt-3 text-xl font-bold text-white">
              {activeMatch.lostItem?.name} ↔ {activeMatch.foundItem?.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {activeMatch.aiExplanation}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <p className="text-xs font-semibold text-rose-300 uppercase">Lost Evidence</p>
                {activeMatch.lostItem?.image && (
                  <img
                    src={activeMatch.lostItem.image}
                    alt={activeMatch.lostItem.name}
                    className="mt-2 h-40 w-full rounded-xl object-cover"
                  />
                )}
                <p className="mt-2 text-xs text-slate-300">
                  {activeMatch.lostItem?.aiDescription || activeMatch.lostItem?.description}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <p className="text-xs font-semibold text-cyan-300 uppercase">Found Evidence</p>
                {activeMatch.foundItem?.image && (
                  <img
                    src={activeMatch.foundItem.image}
                    alt={activeMatch.foundItem.name}
                    className="mt-2 h-40 w-full rounded-xl object-cover"
                  />
                )}
                <p className="mt-2 text-xs text-slate-300">
                  {activeMatch.foundItem?.aiDescription || activeMatch.foundItem?.description}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-200">
              <span>
                Status: <strong>{activeMatch.verificationStatus}</strong>. Ownership requires
                passing verification questions.
              </span>
              {activeMatch.verificationStatus !== 'Verified' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeMatch;
                    setActiveMatch(null);
                    handleOpenVerifyModal(target);
                  }}
                  className="rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-4 py-1.5 font-semibold text-white"
                >
                  Verify Ownership
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ownership Verification Modal */}
      {verifyingMatch && (
        <div
          onClick={() => setVerifyingMatch(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-7"
          >
            <button
              type="button"
              onClick={() => setVerifyingMatch(null)}
              aria-label="Close verification modal"
              className="absolute top-4 right-4 rounded-xl border border-slate-700 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-between gap-3 pr-8">
              <div className="flex items-center gap-2.5 text-cyan-300">
                <ShieldCheck className="h-5 w-5" />
                <h2 className="text-lg font-bold text-white">Ownership Verification</h2>
              </div>
              {verificationState && (
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                  Attempt {verificationState.attempts_count} / {verificationState.max_attempts}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-slate-400">
              Answer all 3 ownership challenge questions. Expected answers and private clues remain
              strictly hidden.
            </p>

            {generatingQuestions ? (
              <div className="mt-6 flex items-center justify-center gap-3 py-10 text-sm text-cyan-200">
                <Loader2 className="h-5 w-5 animate-spin" />
                Generating ownership verification questions...
              </div>
            ) : (
              <form onSubmit={handleSubmitAnswers} className="mt-5 space-y-4">
                {(verificationState?.questions || []).map((question, idx) => (
                  <div key={question}>
                    <label className="mb-1.5 block text-xs font-medium text-slate-200">
                      {idx + 1}. {question}
                    </label>
                    <input
                      type="text"
                      disabled={
                        submittingAnswers ||
                        verificationState?.verification_status === 'approved' ||
                        verificationState?.attempts_count >= verificationState?.max_attempts
                      }
                      value={answers[idx] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      placeholder="Enter your answer..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none disabled:opacity-60"
                    />
                  </div>
                ))}

                {/* Verification Progress / Result */}
                {verificationState && verificationState.attempts_count > 0 && (
                  <div
                    className={`rounded-2xl border p-3.5 text-xs ${
                      verificationState.verification_status === 'approved'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                        : verificationState.verification_status === 'manual_review'
                          ? 'border-orange-500/35 bg-orange-500/10 text-orange-200'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold uppercase">
                        Result: {verificationState.verification_status.replace('_', ' ')}
                      </span>
                      <span className="font-mono font-semibold">
                        Score: {verificationState.verification_score}%
                      </span>
                    </div>
                    {verificationState.verification_note && (
                      <p className="mt-1 opacity-90">{verificationState.verification_note}</p>
                    )}
                  </div>
                )}

                {verifyError && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                    {verifyError}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setVerifyingMatch(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Close
                  </button>

                  {verificationState?.verification_status === 'approved' ? (
                    <button
                      type="button"
                      disabled={initiatingRecovery}
                      onClick={handleProceedToRecovery}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-5 py-2 text-xs font-semibold text-white"
                    >
                      {initiatingRecovery && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Proceed to Recovery
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={
                        submittingAnswers ||
                        !verificationState ||
                        verificationState.attempts_count >= verificationState.max_attempts
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {submittingAnswers && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {submittingAnswers ? 'Validating Ownership...' : 'Submit Answers'}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
