import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  FilePlus2,
  LayoutDashboard,
  Menu,
  PackageCheck,
  Radar,
  ScanSearch,
  SearchCheck,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useLostFound } from '../context/LostFoundContext';
import { ItemDetailModal } from './ItemDetailModal';
import { formatDateTime } from '../utils/formatters';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/report-lost', label: 'Report Lost Item', icon: FilePlus2 },
  { to: '/report-found', label: 'Report Found Item', icon: ScanSearch },
  { to: '/detective', label: 'AI Detective', icon: SearchCheck },
  { to: '/recovery', label: 'Recovery Tracker', icon: PackageCheck },
];

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const navigate = useNavigate();
  const {
    items,
    matches,
    notifications,
    unreadCount,
    stats,
    apiError,
    selectedItemId,
    setSelectedItemId,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useLostFound();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await markNotificationRead(notif.id);
    }
    setNotifOpen(false);
    if (notif.eventType === 'handover_scheduled' || notif.eventType === 'item_recovered') {
      navigate('/recovery');
    } else {
      navigate('/detective');
    }
  };

  const selectedItem = items.find((i) => i.id === selectedItemId) || null;
  const relatedMatch = selectedItem
    ? matches.find(
        (m) => m.lostItemId === selectedItem.id || m.foundItemId === selectedItem.id
      )
    : null;

  const navLinkClass = ({ isActive }) =>
    `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'border border-cyan-500/35 bg-gradient-to-r from-cyan-500/15 to-purple-500/15 text-white shadow-sm shadow-cyan-500/10'
        : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-purple-600 text-white shadow-lg shadow-cyan-500/20">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              Lost &amp; Found
            </p>
            <p className="text-[11px] font-medium tracking-wider text-cyan-300 uppercase">
              AI Detective
            </p>
          </div>
        </Link>

        <nav className="mt-6 space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={navLinkClass}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-cyan-300" />
                {label}
              </span>
              {to === '/detective' && stats.potentialMatches > 0 && (
                <span className="rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-[11px] text-purple-200">
                  {stats.potentialMatches}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-slate-900/90 to-indigo-950/60 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
          <ShieldCheck className="h-4 w-4" />
          Case Pipeline Status
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          5 AI agents armed for visual matching, ownership verification, and campus handoff.
        </p>
        <div
          className={`mt-3 flex items-center gap-2 text-[11px] ${
            apiError ? 'text-rose-300' : 'text-emerald-300'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              apiError ? 'bg-rose-400' : 'animate-pulse bg-emerald-400'
            }`}
          />
          {apiError ? 'FastAPI Backend Offline' : 'FastAPI + Gemini Vision Connected'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="detective-grid-bg flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-slate-800/80 bg-[#070b18]/90 backdrop-blur-xl lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-72 border-r border-slate-800 bg-[#070b18]"
          >
            <div className="flex justify-end p-3 pb-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#060914]/80 px-4 py-3 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-400">
                Campus AI Investigation Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notification Bell + Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 transition hover:border-cyan-500/40 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 px-1 font-mono text-[10px] font-bold text-white shadow-md shadow-cyan-500/30">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="glass-card absolute right-0 mt-2.5 w-80 overflow-hidden rounded-2xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-96 divide-y divide-slate-800/70 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-400">
                        No notifications yet. Alerts for AI matches, verification, and handoffs will appear here.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => handleNotificationClick(notif)}
                          className={`flex cursor-pointer items-start justify-between gap-3 px-4 py-3 transition hover:bg-slate-900/70 ${
                            notif.isRead ? 'opacity-70' : 'bg-cyan-500/5'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {!notif.isRead && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                              )}
                              <p className="truncate text-xs font-semibold text-white">
                                {notif.title}
                              </p>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-300">
                              {notif.message}
                            </p>
                            <p className="mt-1.5 font-mono text-[10px] text-slate-500">
                              {formatDateTime(notif.createdAt)}
                            </p>
                          </div>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex shrink-0 items-center gap-1"
                          >
                            {!notif.isRead && (
                              <button
                                type="button"
                                title="Mark as read"
                                onClick={() => markNotificationRead(notif.id)}
                                className="rounded-lg border border-slate-800 p-1 text-cyan-300 hover:border-cyan-500/40 hover:bg-cyan-500/10"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Delete notification"
                              onClick={() => deleteNotification(notif.id)}
                              className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/report-lost"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              + Report Lost
            </Link>
            <Link
              to="/report-found"
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition hover:opacity-95"
            >
              + Report Found
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      <ItemDetailModal
        item={selectedItem}
        relatedMatch={relatedMatch}
        onClose={() => setSelectedItemId(null)}
      />
    </div>
  );
}
