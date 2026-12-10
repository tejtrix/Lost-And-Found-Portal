const STATUS_STYLES = {
  lost: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  found: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  open: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  matched: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  recovered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Pending Verification': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Manual Review': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  Verified: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  manual_review: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  'Ownership Verified': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  'Handover Scheduled': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  'Recovery in Progress': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  Recovered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Successfully Recovered': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function StatusBadge({ value, className = '' }) {
  const normalized = value === 'lost' || value === 'found' ? value.toUpperCase() : value;
  const style =
    STATUS_STYLES[value] || 'bg-slate-700/40 text-slate-300 border-slate-600/40';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {normalized}
    </span>
  );
}
