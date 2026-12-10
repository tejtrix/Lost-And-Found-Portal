export function formatDateTime(isoString) {
  if (!isoString) return 'Unknown time';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getScoreColor(score) {
  if (score >= 90) return 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10';
  if (score >= 75) return 'text-purple-300 border-purple-500/40 bg-purple-500/10';
  return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
}
