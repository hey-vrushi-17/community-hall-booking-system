'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react';
import type { InAppNotification } from '@/lib/services/in-app-notification-service';

export interface NotificationBellProps {
  scope?: 'citizen' | 'admin';
  tone?: 'light' | 'dark';
}

export function NotificationBell({
  scope = 'citizen',
  tone = 'light',
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const fetchNotifications = React.useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const url =
        scope === 'admin' ? '/api/notifications?scope=admin' : '/api/notifications';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        setUnreadCount(Number(data.unreadCount || 0));
      }
    } catch {
      // Ignore transient network errors
    } finally {
      if (showSpinner) setIsLoading(false);
    }
  }, [scope]);

  React.useEffect(() => {
    let active = true;
    const url =
      scope === 'admin' ? '/api/notifications?scope=admin' : '/api/notifications';
    fetch(url, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.notifications)) return;
        setNotifications(data.notifications);
        setUnreadCount(Number(data.unreadCount || 0));
      })
      .catch(() => undefined);

    const interval = window.setInterval(() => {
      void fetchNotifications(false);
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [scope, fetchNotifications]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MARK_READ', id, scope }),
    }).catch(() => undefined);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MARK_ALL_READ', scope }),
    }).catch(() => undefined);
  };

  const triggerClasses =
    tone === 'dark'
      ? 'relative p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer'
      : 'relative p-2 rounded-lg border border-[#E5DFD5] bg-white text-[#1C1917] hover:bg-[#F3EFE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] cursor-pointer';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) void fetchNotifications(true);
        }}
        aria-expanded={isOpen}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        className={triggerClasses}
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C85A32] text-white text-[10px] font-bold flex items-center justify-center leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notification Center"
          className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-full sm:mt-2 sm:w-96 max-h-[75vh] flex flex-col rounded-xl bg-white border border-[#CDC5B7] shadow-2xl overflow-hidden z-50"
        >
          <div className="px-4 py-3 bg-[#FAF8F4] border-b border-[#E5DFD5] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                Notifications
              </h3>
              <p className="text-[11px] text-[#615B52]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark all as read</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E5DFD5]">
            {isLoading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#615B52]">
                Loading notifications…
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#615B52]">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 space-y-1.5 transition-colors ${
                    n.isRead ? 'bg-white' : 'bg-[#EBF3EE]/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C1917]">{n.title}</span>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(n.id)}
                        title="Mark as read"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1A3B2B] hover:underline shrink-0 cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Mark read</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#4D4841] leading-relaxed">{n.message}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-[#8A8275]">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                    <Link
                      href={n.linkHref}
                      onClick={() => {
                        if (!n.isRead) void handleMarkRead(n.id);
                        setIsOpen(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline"
                    >
                      <span>View details</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
