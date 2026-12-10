export function StatCard({ title, value, subtitle, icon: Icon, accent = 'cyan' }) {
  const accentMap = {
    cyan: 'from-cyan-500/20 to-cyan-500/5 text-cyan-300 border-cyan-500/25',
    purple: 'from-purple-500/20 to-purple-500/5 text-purple-300 border-purple-500/25',
    rose: 'from-rose-500/20 to-rose-500/5 text-rose-300 border-rose-500/25',
    emerald: 'from-emerald-500/20 to-emerald-500/5 text-emerald-300 border-emerald-500/25',
  };

  return (
    <div className="glass-card glass-card-hover rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white">{value}</p>
          {subtitle && <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${accentMap[accent]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
