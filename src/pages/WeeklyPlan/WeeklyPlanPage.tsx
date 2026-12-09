import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addWeeks, format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Trash2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { SessionStatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/modals/Modal';
import { useSessionMutations, useSessions, useSubjects } from '../../hooks/useStudyFlow';
import { SessionStatus, StudySession } from '../../types';
import {
  formatDurationMinutes,
  formatTime12h,
  getLocalTodayIso,
  getMondayOfWeek,
  getWeekDates,
} from '../../utils/dateUtils';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

const sessionFormSchema = z
  .object({
    subjectId: z.string().min(1, 'Please select a subject.'),
    title: z
      .string()
      .trim()
      .min(2, 'Topic or session title must be at least 2 characters.')
      .max(160, 'Session title must be 160 characters or fewer.'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date is required.'),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Valid start time required.'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Valid end time required.'),
    status: z.enum(['Done', 'In Progress', 'Pending', 'Missed']),
    notes: z.string().trim().max(1000, 'Notes must be 1000 characters or fewer.').optional(),
  })
  .refine((v) => v.startTime < v.endTime, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

type SessionFormValues = z.infer<typeof sessionFormSchema>;

export const WeeklyPlanPage: React.FC = () => {
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [editMode, setEditMode] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data: sessions = [] } = useSessions();
  const { data: subjects = [] } = useSubjects();
  const { createSession, updateSession, updateSessionStatus, deleteSession } =
    useSessionMutations();

  const weekDays = useMemo(() => getWeekDates(weekStart), [weekStart]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
  });

  const todayIso = getLocalTodayIso();

  const openCreateModal = (defaultDate?: string) => {
    setEditingSession(null);
    setSubmitError(null);
    reset({
      subjectId: subjects[0]?.id || '',
      title: '',
      date: defaultDate || weekDays[0].iso,
      startTime: '09:00',
      endTime: '10:30',
      status: 'Pending',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (session: StudySession) => {
    setEditingSession(session);
    setSubmitError(null);
    reset({
      subjectId: session.subjectId,
      title: session.title,
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status,
      notes: session.notes || '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: SessionFormValues) => {
    const chosenSubject = subjects.find((s) => s.id === values.subjectId);
    const subjectName = chosenSubject?.name || 'General Study';
    setSubmitError(null);

    if (editingSession) {
      updateSession.mutate(
        {
          id: editingSession.id,
          updates: {
            ...values,
            subjectName,
          },
        },
        {
          onSuccess: () => {
            setModalOpen(false);
            showToast({ title: 'Study session updated', description: `${subjectName} rescheduled.` });
          },
          onError: (err) => {
            const message = getErrorMessage(err, 'Could not update session.');
            setSubmitError(message);
            showToast({ title: 'Update failed', description: message, variant: 'error' });
          },
        },
      );
    } else {
      createSession.mutate(
        {
          subjectId: values.subjectId,
          subjectName,
          title: values.title,
          date: values.date,
          startTime: values.startTime,
          endTime: values.endTime,
          status: values.status as SessionStatus,
          notes: values.notes,
        },
        {
          onSuccess: () => {
            setModalOpen(false);
            showToast({ title: 'Study session added', description: `${subjectName} scheduled.` });
          },
          onError: (err) => {
            const message = getErrorMessage(err, 'Could not create session.');
            setSubmitError(message);
            showToast({ title: 'Could not create session', description: message, variant: 'error' });
          },
        },
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
            Weekly Study Plan
          </h1>
          <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Your personalized revision schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant={editMode ? 'primary' : 'secondary'}
            onClick={() => setEditMode((prev) => !prev)}
          >
            <Edit3 className="h-4 w-4" />
            {editMode ? 'Done Editing' : 'Edit Plan'}
          </Button>
          <Button variant="outline" onClick={() => navigate('/ai-planner')}>
            <Wand2 className="h-4 w-4" />
            Generate with AI
          </Button>
          <Button onClick={() => openCreateModal()}>
            <Plus className="h-4 w-4" />
            New Session
          </Button>
        </div>
      </div>

      {/* Week Controls */}
      <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4.5 w-4.5 text-[#C69235]" />
          <span className="text-sm font-semibold text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {format(weekDays[0].date, 'MMM d')} – {format(weekDays[6].date, 'MMM d, yyyy')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setWeekStart((d) => addWeeks(d, -1))}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
          >
            Today
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setWeekStart((d) => addWeeks(d, 1))}
            aria-label="Next week"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {/* Edit Mode Hint */}
      {editMode && (
        <div className="rounded-xl border border-[#E7C98D] bg-[#FAF9F6] px-4 py-2.5 text-xs font-medium text-[#A97518] dark:border-[#C69235]/40 dark:bg-[#1C202B] dark:text-[#E7C98D]">
          Edit mode active — click the edit or trash icons on any session block to reschedule or remove it.
        </div>
      )}

      {/* 7-Day Calendar Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {weekDays.map(({ day, iso, display }) => {
          const daySessions = sessions
            .filter((s) => s.date === iso)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          const isToday = iso === todayIso;

          return (
            <Card
              key={iso}
              className={`flex flex-col p-3.5 ${
                isToday ? 'border-[#C69235] bg-[#FAF9F6]/60 dark:border-[#C69235] dark:bg-[#1C202B]' : ''
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#ECEAE5] pb-2.5 dark:border-[#262A36]">
                <div>
                  <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">{day}</p>
                  <p className="text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                    {display} {isToday && '· Today'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateModal(iso)}
                  aria-label={`Add study session on ${day}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ECEAE5] text-[#60616B] hover:border-[#C69235] hover:text-[#C69235] dark:border-[#262A36] dark:text-[#9CA3AF]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex-1 space-y-2.5">
                {daySessions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#60616B] dark:text-[#9CA3AF]">
                    No sessions
                  </p>
                ) : (
                  daySessions.map((ses) => (
                    <div
                      key={ses.id}
                      className={`rounded-lg border p-2.5 transition-colors ${
                        editMode
                          ? 'border-[#E7C98D] bg-[#FAF9F6]/60 dark:border-[#C69235]/45 dark:bg-[#1C202B]'
                          : 'border-[#ECEAE5] bg-white dark:border-[#262A36] dark:bg-[#161922]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-xs font-semibold text-[#171923] dark:text-[#F3F4F6]">
                          {ses.subjectName}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-[#60616B] line-clamp-2 dark:text-[#9CA3AF]">
                        {ses.title}
                      </p>
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          {formatTime12h(ses.startTime)} · {formatDurationMinutes(ses.durationMinutes)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <SessionStatusBadge status={ses.status} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-[#ECEAE5] pt-2 dark:border-[#262A36]">
                        <button
                          type="button"
                          disabled={updateSessionStatus.isPending}
                          onClick={() => {
                            updateSessionStatus.mutate(
                              { id: ses.id, status: 'Done' },
                              {
                                onSuccess: () => showToast({ title: 'Session marked Done' }),
                                onError: (err) =>
                                  showToast({
                                    title: 'Could not update session',
                                    description: getErrorMessage(err),
                                    variant: 'error',
                                  }),
                              },
                            );
                          }}
                          aria-label={`Mark ${ses.title} completed`}
                          title="Mark completed"
                          className="rounded p-1 text-[#269B59] hover:bg-[#269B59]/10 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={updateSessionStatus.isPending}
                          onClick={() => {
                            updateSessionStatus.mutate(
                              { id: ses.id, status: 'Missed' },
                              {
                                onSuccess: () =>
                                  showToast({ title: 'Session marked Missed', variant: 'info' }),
                                onError: (err) =>
                                  showToast({
                                    title: 'Could not update session',
                                    description: getErrorMessage(err),
                                    variant: 'error',
                                  }),
                              },
                            );
                          }}
                          aria-label={`Mark ${ses.title} missed`}
                          title="Mark missed"
                          className="rounded p-1 text-[#DC4545] hover:bg-[#DC4545]/10 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ses)}
                          aria-label={`Edit or reschedule ${ses.title}`}
                          title="Edit or reschedule"
                          className="rounded p-1 text-[#60616B] hover:bg-[#FAF9F6] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {editMode && (
                          <button
                            type="button"
                            disabled={deleteSession.isPending}
                            onClick={() => {
                              deleteSession.mutate(ses.id, {
                                onSuccess: () =>
                                  showToast({ title: 'Session removed', variant: 'info' }),
                                onError: (err) =>
                                  showToast({
                                    title: 'Could not remove session',
                                    description: getErrorMessage(err),
                                    variant: 'error',
                                  }),
                              });
                            }}
                            aria-label={`Delete ${ses.title}`}
                            title="Delete session"
                            className="ml-auto rounded p-1 text-[#60616B] hover:bg-[#DC4545]/10 hover:text-[#DC4545] disabled:opacity-50 dark:text-[#9CA3AF]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Create / Edit / Reschedule Session Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSession ? 'Edit / Reschedule Session' : 'Create Study Session'}
        description="Schedule a study block on your weekly calendar."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="ses-subject"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Subject
            </label>
            <select
              id="ses-subject"
              {...register('subjectId')}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            >
              {subjects.length === 0 && (
                <option value="">No subjects yet — add one in Subjects &amp; Exams</option>
              )}
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            {errors.subjectId && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.subjectId.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="ses-title"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Session Topic
            </label>
            <input
              id="ses-title"
              type="text"
              {...register('title')}
              placeholder="e.g. Graph Traversal Practice"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.title.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ses-date"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Date
              </label>
              <input
                id="ses-date"
                type="date"
                {...register('date')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
              {errors.date && (
                <p className="mt-1 text-xs text-[#DC4545]">{errors.date.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="ses-status"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Status
              </label>
              <select
                id="ses-status"
                {...register('status')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
                <option value="Missed">Missed</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ses-start"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Start Time
              </label>
              <input
                id="ses-start"
                type="time"
                {...register('startTime')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="ses-end"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                End Time
              </label>
              <input
                id="ses-end"
                type="time"
                {...register('endTime')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
              {errors.endTime && (
                <p className="mt-1 text-xs text-[#DC4545]">{errors.endTime.message}</p>
              )}
            </div>
          </div>

          {subjects.length === 0 && (
            <p className="text-xs text-[#A97518] dark:text-[#E7C98D]">
              You need at least one subject before creating a study session.{' '}
              <Link to="/subjects" className="underline font-semibold" onClick={() => setModalOpen(false)}>
                Add a subject
              </Link>
              .
            </p>
          )}

          {submitError && (
            <p role="alert" className="text-xs font-medium text-[#DC4545]">
              {submitError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingSession ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={deleteSession.isPending}
                onClick={() => {
                  deleteSession.mutate(editingSession.id, {
                    onSuccess: () => {
                      setModalOpen(false);
                      showToast({ title: 'Session removed', variant: 'info' });
                    },
                    onError: (err) => {
                      setSubmitError(getErrorMessage(err, 'Could not remove session.'));
                    },
                  });
                }}
                className="text-[#DC4545] hover:bg-[#DC4545]/10 hover:text-[#DC4545]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Session
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                disabled={createSession.isPending || updateSession.isPending}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={subjects.length === 0 || createSession.isPending || updateSession.isPending}
              >
                {createSession.isPending || updateSession.isPending
                  ? 'Saving...'
                  : editingSession
                    ? 'Save Changes'
                    : 'Create Session'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
