import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useLostFound } from '../context/LostFoundContext';
import { ItemDetailContent } from '../components/ItemDetailModal';

export function ItemDetails() {
  const { id } = useParams();
  const { items, matches, loading } = useLostFound();

  const item = items.find((entry) => entry.id === id);
  const relatedMatch = item
    ? matches.find((m) => m.lostItemId === item.id || m.foundItemId === item.id)
    : null;

  if (loading && !item) {
    return (
      <div className="glass-card mx-auto max-w-xl rounded-3xl p-8 text-center text-sm text-slate-400">
        Loading item details...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="glass-card mx-auto max-w-xl rounded-3xl p-8 text-center">
        <h1 className="text-xl font-bold text-white">Item Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">
          The requested evidence report could not be located in the active dataset.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-cyan-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="glass-card rounded-3xl p-6 sm:p-8">
        <ItemDetailContent item={item} relatedMatch={relatedMatch} />
      </div>
    </div>
  );
}
