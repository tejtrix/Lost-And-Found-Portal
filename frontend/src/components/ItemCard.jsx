import { ArrowUpRight, Clock, MapPin, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from './StatusBadge';
import { formatDateTime } from '../utils/formatters';

export function ItemCard({ item, onSelect }) {
  return (
    <article
      onClick={() => onSelect?.(item)}
      className="glass-card glass-card-hover group flex cursor-pointer flex-col overflow-hidden rounded-2xl"
    >
      <div className="relative h-44 w-full overflow-hidden bg-slate-950/80">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No image uploaded
          </div>
        )}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <StatusBadge value={item.type} className="backdrop-blur-md" />
          <StatusBadge value={item.status} className="backdrop-blur-md capitalize" />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 text-base font-semibold text-white transition group-hover:text-cyan-300">
            {item.name}
          </h3>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
          {item.description}
        </p>

        {item.aiTags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.aiTags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md border border-purple-500/20 bg-purple-500/10 px-2 py-0.5 text-[11px] text-purple-200"
              >
                <Sparkles className="h-2.5 w-2.5 text-purple-300" />
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto space-y-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span className="truncate">{item.location}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              {formatDateTime(item.dateTime)}
            </span>
            <Link
              to={`/items/${item.id}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-0.5 font-medium text-cyan-300 hover:text-cyan-200"
            >
              Inspect
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
