import React, { useMemo, useState } from 'react';
import { isSameMonth, isSameWeek, parseISO } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, History, Search, Trash2, XCircle } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { CircularProgress } from '../../components/common/CircularProgress';
import { EmptyState } from '../../components/common/EmptyState';
import { SessionStatusBadge } from '../../components/common/StatusBadge';
import { useSessionMutations, useSessions } from '../../hooks/useStudyFlow';
import { calculateStudyProgress } from '../../utils/plannerEngine';
import { formatDurationMinutes, formatShortDate, getLocalTodayIso } from '../../utils/dateUtils';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

type HistoryFilter = 'All' | 'This Week' | 'This Month' | 'Custom Date' | 'Completed' | 'Missed';

const PAGE_SIZE = 6;

export const SessionHistoryPage: React.FC = () => {
  const [filter, setFilter] = useState<HistoryFilter>('All');
  const [customDate, setCustomDate] = useState(() => getLocalTodayIso());
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const { showToast } = useToast();
  const { data: sessions = [] } = useSessions();
  const { updateSessionStatus, deleteSession } = useSessionMutations();

  const stats = useMemo(() => calculateStudyProgress(sessions), [sessions]);

  const filtered = useMemo(() => {
    const now = new Date();
    const q = searchQuery.trim().toLowerCase();

    return sessions
      .filter((s) => {
        if (q && !s.subjectName.toLowerCase().includes(q) && !s.title.toLowerCase().includes(q)) {
          return false;
        }
        if (filter === 'Completed') return s.status === 'Done';
        if (filter === 'Missed') return s.status === 'Missed';
        if (filter === 'Custom Date') return s.date === customDate;
        if (filter === 'This Week') {
          return isSameWeek(parseISO(s.date), now, { weekStartsOn: 1 });
        }
        if (filter === 'This Month') {
          return isSameMonth(parseISO(s.date), now);
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [sessions, filter, customDate, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
          Session History
        </h1>
        <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          Track your study sessions.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex items-center gap-4 p-5">
          <CircularProgress value={stats.completionRate} size={72} strokeWidth={7} />
          <div>
            <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
              Completion Rate
            </p>
            <p className="mt-1 text-lg font-bold text-[#171923] tabular-nums dark:text-[#F3F4F6]">
              {stats.completionRate}%
            </p>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">Total Sessions</p>
          <p className="mt-2.5 text-2xl font-bold text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Across all tracked subjects
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
            Completed Sessions
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#269B59] tabular-nums">
            {stats.completed}
          </p>
          <p className="mt-1 text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
            {stats.completedHours} hours logged
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
            Missed Sessions
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#DC4545] tabular-nums">{stats.missed}</p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Available to reschedule
          </p>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              ['All', 'This Week', 'This Month', 'Custom Date', 'Completed', 'Missed'] as const
            ).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilter(f);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === f
                    ? 'bg-[#C69235] text-white'
                    : 'bg-[#FAF9F6] text-[#60616B] hover:text-[#171923] dark:bg-[#1C202B] dark:text-[#9CA3AF] dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}

            {filter === 'Custom Date' && (
              <input
                type="date"
                aria-label="Filter by custom date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-[#ECEAE5] bg-white px-2.5 text-xs text-[#171923] dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
            )}
          </div>

          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#60616B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search sessions..."
              aria-label="Search session history"
              className="h-9 w-full rounded-lg border border-[#ECEAE5] bg-[#FAF9F6] pl-9 pr-3 text-sm text-[#171923] focus:border-[#C69235] focus:bg-white focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
          </div>
        </div>
      </Card>

      {/* Recent Sessions Table */}
      {paginated.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No sessions match these filters"
          description="Try selecting All or clearing your search query."
          actionLabel="Reset Filters"
          onAction={() => {
            setFilter('All');
            setSearchQuery('');
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEAE5] bg-[#FAF9F6] text-xs font-semibold text-[#60616B] dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#9CA3AF]">
                <tr>
                  <th className="px-5 py-3.5">Subject</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
                {paginated.map((ses) => (
                  <tr
                    key={ses.id}
                    className="transition-colors hover:bg-[#FAF9F6]/60 dark:hover:bg-[#1C202B]/60"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#171923] dark:text-[#F3F4F6]">
                        {ses.subjectName}
                      </p>
                      <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">{ses.title}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#60616B] tabular-nums whitespace-nowrap dark:text-[#9CA3AF]">
                      {formatShortDate(ses.date)}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#171923] tabular-nums whitespace-nowrap dark:text-[#F3F4F6]">
                      {formatDurationMinutes(ses.durationMinutes)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <SessionStatusBadge status={ses.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {ses.status !== 'Done' && (
                          <button
                            type="button"
                            disabled={updateSessionStatus.isPending}
                            onClick={() => {
                              updateSessionStatus.mutate(
                                { id: ses.id, status: 'Done' },
                                {
                                  onSuccess: () => showToast({ title: 'Marked completed' }),
                                  onError: (err) =>
                                    showToast({
                                      title: 'Could not update session',
                                      description: getErrorMessage(err),
                                      variant: 'error',
                                    }),
                                },
                              );
                            }}
                            aria-label={`Mark ${ses.title} Done`}
                            className="rounded-md p-1.5 text-[#269B59] hover:bg-[#269B59]/10 disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {ses.status !== 'Missed' && (
                          <button
                            type="button"
                            disabled={updateSessionStatus.isPending}
                            onClick={() => {
                              updateSessionStatus.mutate(
                                { id: ses.id, status: 'Missed' },
                                {
                                  onSuccess: () =>
                                    showToast({ title: 'Marked missed', variant: 'info' }),
                                  onError: (err) =>
                                    showToast({
                                      title: 'Could not update session',
                                      description: getErrorMessage(err),
                                      variant: 'error',
                                    }),
                                },
                              );
                            }}
                            aria-label={`Mark ${ses.title} Missed`}
                            className="rounded-md p-1.5 text-[#E3A51D] hover:bg-[#E3A51D]/10 disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deleteSession.isPending}
                          onClick={() => {
                            deleteSession.mutate(ses.id, {
                              onSuccess: () =>
                                showToast({ title: 'Session deleted', variant: 'info' }),
                              onError: (err) =>
                                showToast({
                                  title: 'Could not delete session',
                                  description: getErrorMessage(err),
                                  variant: 'error',
                                }),
                            });
                          }}
                          aria-label={`Delete ${ses.title}`}
                          className="rounded-md p-1.5 text-[#60616B] hover:bg-[#DC4545]/10 hover:text-[#DC4545] disabled:opacity-50 dark:text-[#9CA3AF]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#ECEAE5] px-5 py-3 text-xs text-[#60616B] dark:border-[#262A36] dark:text-[#9CA3AF]">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} sessions
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <span className="tabular-nums font-medium text-[#171923] dark:text-[#F3F4F6]">
                {safePage} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
