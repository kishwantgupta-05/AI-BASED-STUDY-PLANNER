import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarClock, Check, CheckCheck, Sparkles, Trash2, GraduationCap } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNotificationMutations, useNotifications } from '../../hooks/useStudyFlow';
import { NotificationType } from '../../types';
import { cn } from '../../utils/cn';

const TYPE_ICON: Record<NotificationType, React.FC<{ className?: string }>> = {
  exam: GraduationCap,
  reminder: CalendarClock,
  completed: Check,
  plan: Sparkles,
};

export const NotificationCenter: React.FC = () => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { data: notifications = [] } = useNotifications();
  const { markAsRead, markAllAsRead, clearNotification } = useNotificationMutations();

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] bg-white text-[#60616B] transition-colors hover:bg-[#FAF9F6] hover:text-[#171923] dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B] dark:hover:text-[#F3F4F6]"
      >
        <Bell className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span
            data-testid="unread-notification-count"
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C69235] px-1 text-[11px] font-semibold text-white tabular-nums"
          >
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-[#ECEAE5] bg-white shadow-xl dark:border-[#262A36] dark:bg-[#161922]"
            role="region"
            aria-label="Notification Center"
          >
            <div className="flex items-center justify-between border-b border-[#ECEAE5] px-4 py-3 dark:border-[#262A36]">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  Notifications
                </h3>
                <span className="text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                  {unreadCount} unread
                </span>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllAsRead.mutate()}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#A97518] hover:bg-[#FAF9F6] dark:text-[#E7C98D] dark:hover:bg-[#1C202B]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-88 overflow-y-auto divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                    You&apos;re all caught up
                  </p>
                  <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
                    No active study alerts right now.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const Icon = TYPE_ICON[item.type];
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6] dark:hover:bg-[#1C202B]',
                        !item.read && 'bg-[#FAF9F6]/80 dark:bg-[#C69235]/5',
                      )}
                    >
                      <div
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          item.type === 'exam' && 'bg-[#E3A51D]/15 text-[#A97518] dark:text-[#F3C65F]',
                          item.type === 'reminder' && 'bg-[#C69235]/15 text-[#A97518] dark:text-[#E7C98D]',
                          item.type === 'completed' && 'bg-[#269B59]/15 text-[#269B59]',
                          item.type === 'plan' && 'bg-[#C69235]/15 text-[#C69235]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (!item.read) markAsRead.mutate(item.id);
                            if (item.actionRoute) {
                              navigate(item.actionRoute);
                              setOpen(false);
                            }
                          }}
                          className="text-left w-full"
                        >
                          <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#60616B] line-clamp-2 dark:text-[#9CA3AF]">
                            {item.message}
                          </p>
                          <span className="mt-1 inline-block text-[11px] text-[#60616B] dark:text-[#9CA3AF]">
                            {item.timestamp} {!item.read && '· Unread'}
                          </span>
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => markAsRead.mutate(item.id)}
                            aria-label={`Mark "${item.title}" as read`}
                            className="rounded-md p-1.5 text-[#60616B] hover:bg-white hover:text-[#269B59] dark:text-[#9CA3AF] dark:hover:bg-[#262A36]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => clearNotification.mutate(item.id)}
                          aria-label={`Clear "${item.title}"`}
                          className="rounded-md p-1.5 text-[#60616B] hover:bg-white hover:text-[#DC4545] dark:text-[#9CA3AF] dark:hover:bg-[#262A36]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
