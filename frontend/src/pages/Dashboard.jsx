import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  PackageSearch,
  ScanSearch,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import { useLostFound } from '../context/LostFoundContext';
import { StatCard } from '../components/StatCard';
import { ItemCard } from '../components/ItemCard';
import { StatusBadge } from '../components/StatusBadge';
import { getScoreColor } from '../utils/formatters';

export function Dashboard() {
  const { items, matches, stats, loading, apiError, refreshData, setSelectedItemId } =
    useLostFound();

  const recentItems = items.slice(0, 6);
  const recentMatches = matches.slice(0, 3);

  return (
    <div className="space-y-8">
      {apiError && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={refreshData}
            className="self-start rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/25"
          >
            Retry Connection
          </button>
        </div>
      )}
      {/* Welcome Banner */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-purple-600/15 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI Campus Investigation Hub
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, Detective
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Track campus lost &amp; found cases, inspect visual AI similarity leads, and
              verify rightful ownership before coordinating secure pickups.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/report-lost"
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <FilePlus2 className="h-4 w-4" />
              Report Lost Item
            </Link>
            <Link
              to="/report-found"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <ScanSearch className="h-4 w-4" />
              Report Found Item
            </Link>
            <Link
              to="/detective"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:opacity-95"
            >
              <SearchCheck className="h-4 w-4" />
              Open AI Detective
            </Link>
          </div>
        </div>
      </section>

      {/* Statistics Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Lost Items"
          value={stats.totalLost}
          subtitle="Active missing reports"
          icon={AlertCircle}
          accent="rose"
        />
        <StatCard
          title="Total Found Items"
          value={stats.totalFound}
          subtitle="Logged campus turn-ins"
          icon={PackageSearch}
          accent="cyan"
        />
        <StatCard
          title="Potential Matches"
          value={stats.potentialMatches}
          subtitle="AI-correlated case pairs"
          icon={SearchCheck}
          accent="purple"
        />
        <StatCard
          title="Successfully Recovered"
          value={stats.successfullyRecovered}
          subtitle="Returned to verified owners"
          icon={CheckCircle2}
          accent="emerald"
        />
      </section>

      {/* Recent AI-Detected Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Recent AI-Detected Matches
            </h2>
            <p className="text-xs text-slate-400">
              High-confidence leads flagged across visual, text, and campus proximity signals.
            </p>
          </div>
          <Link
            to="/detective"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
          >
            Inspect all matches
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            Loading AI match leads from backend...
          </div>
        ) : recentMatches.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No AI matches logged yet. Submit lost and found reports to populate case comparisons.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {recentMatches.map((match) => (
            <Link
              key={match.id}
              to="/detective"
              className="glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${getScoreColor(
                      match.confidenceScore
                    )}`}
                  >
                    {match.confidenceScore}% Match
                  </span>
                  <StatusBadge value={match.verificationStatus} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                    {match.lostItem?.image ? (
                      <img
                        src={match.lostItem.image}
                        alt={match.lostItem.name}
                        className="h-24 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center text-[11px] text-slate-500">
                        No photo
                      </div>
                    )}
                    <p className="truncate px-2 py-1 text-[11px] font-medium text-rose-300">
                      Lost: {match.lostItem?.name}
                    </p>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                    {match.foundItem?.image ? (
                      <img
                        src={match.foundItem.image}
                        alt={match.foundItem.name}
                        className="h-24 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center text-[11px] text-slate-500">
                        No photo
                      </div>
                    )}
                    <p className="truncate px-2 py-1 text-[11px] font-medium text-cyan-300">
                      Found: {match.foundItem?.name}
                    </p>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-300">
                  {match.aiExplanation}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                <span>{match.lostItem?.location}</span>
                <span className="font-medium text-cyan-300">Open Case &rarr;</span>
              </div>
            </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Lost & Found Items */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Recent Lost &amp; Found Items
            </h2>
            <p className="text-xs text-slate-400">
              Click any card to inspect full evidence details and AI tags.
            </p>
          </div>
          <Link
            to="/recovery"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-purple-200"
          >
            View recovery board
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            Loading reports from SQLite database...
          </div>
        ) : recentItems.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No lost or found items reported yet. Use <strong className="text-slate-200">Report Lost Item</strong> or{' '}
            <strong className="text-slate-200">Report Found Item</strong> above to add your first item.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onSelect={(selected) => setSelectedItemId(selected.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
