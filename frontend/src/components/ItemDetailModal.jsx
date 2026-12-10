import {
  Calendar,
  MapPin,
  Palette,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Tag,
  User,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from './StatusBadge';
import { formatDateTime } from '../utils/formatters';

export function ItemDetailContent({ item, relatedMatch, onClose }) {
  if (!item) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950/90">
          {item.image ? (
            <img
              src={item.image}
              alt={item.name}
              className="h-72 w-full object-cover sm:h-80"
            />
          ) : (
            <div className="flex h-72 items-center justify-center text-sm text-slate-500">
              No image provided
            </div>
          )}
        </div>

        {item.aiTags?.length > 0 && (
          <div className="mt-4 rounded-xl border border-purple-500/20 bg-purple-500/5 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI Vision Clues
            </div>
            <div className="flex flex-wrap gap-2">
              {item.aiTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-purple-500/30 bg-purple-500/15 px-2.5 py-1 text-xs text-purple-100"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col lg:col-span-7">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={item.type} />
          <StatusBadge value={item.status} className="capitalize" />
          <span className="font-mono text-xs text-slate-500">{item.id}</span>
        </div>

        <h2 className="mt-3 text-2xl font-bold text-white">{item.name}</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.description}</p>

        {item.aiDescription && (
          <div className="mt-4 rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Generated Visual Description
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-cyan-100/90">
              {item.aiDescription}
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Tag className="h-3.5 w-3.5 text-cyan-400" />
              Category &amp; Brand
            </span>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {item.category} {item.brand ? `• ${item.brand}` : ''}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Palette className="h-3.5 w-3.5 text-purple-400" />
              Primary Colour
            </span>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {item.color || 'Not specified'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              Campus Location
            </span>
            <p className="mt-1 text-sm font-medium text-slate-100">{item.location}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Reported Timestamp
            </span>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {formatDateTime(item.dateTime)}
            </p>
          </div>
        </div>

        {item.identifyingDetails && (
          <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Finder Verification Note
            </div>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
              {item.identifyingDetails}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <User className="h-4 w-4 text-slate-500" />
            <span>
              Reported by <strong className="text-slate-200">{item.reporterName || 'Campus Member'}</strong>
            </span>
          </div>

          {relatedMatch && (
            <Link
              to="/detective"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:opacity-95"
            >
              <SearchCheck className="h-4 w-4" />
              View {relatedMatch.confidenceScore}% AI Match
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function ItemDetailModal({ item, relatedMatch, onClose }) {
  if (!item) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute top-4 right-4 rounded-xl border border-slate-700/70 bg-slate-900/80 p-2 text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <ItemDetailContent item={item} relatedMatch={relatedMatch} onClose={onClose} />
      </div>
    </div>
  );
}
