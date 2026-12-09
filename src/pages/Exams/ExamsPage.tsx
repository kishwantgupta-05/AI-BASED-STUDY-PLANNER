import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, Edit3, GraduationCap, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/modals/Modal';
import { useExamMutations, useExams, useSubjects } from '../../hooks/useStudyFlow';
import { Exam } from '../../types';
import { computeExamCountdown } from '../../utils/plannerEngine';
import { formatShortDate, getLocalTodayIso } from '../../utils/dateUtils';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

const examSchema = z.object({
  subjectId: z.string().min(1, 'Please select a subject.'),
  title: z
    .string()
    .trim()
    .min(2, 'Exam title must be at least 2 characters.')
    .max(160, 'Exam title must be 160 characters or fewer.'),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid exam date is required.'),
  syllabusTopics: z
    .string()
    .trim()
    .max(1000, 'Syllabus topics must be 1000 characters or fewer.')
    .optional(),
});

type ExamFormValues = z.infer<typeof examSchema>;

export const ExamsPage: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { showToast } = useToast();
  const { data: exams = [] } = useExams();
  const { data: subjects = [] } = useSubjects();
  const { createExam, updateExam, deleteExam } = useExamMutations();

  const todayIso = getLocalTodayIso();

  const { upcomingExams, pastExams } = useMemo(() => {
    const sorted = [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
    return {
      upcomingExams: sorted.filter((e) => e.examDate >= todayIso),
      pastExams: sorted.filter((e) => e.examDate < todayIso).reverse(),
    };
  }, [exams, todayIso]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
  });

  const openAddModal = () => {
    setEditingExam(null);
    setSubmitError(null);
    reset({
      subjectId: subjects[0]?.id || '',
      title: '',
      examDate: todayIso,
      syllabusTopics: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (exam: Exam) => {
    setEditingExam(exam);
    setSubmitError(null);
    reset({
      subjectId: exam.subjectId,
      title: exam.title,
      examDate: exam.examDate,
      syllabusTopics: exam.syllabusTopics || '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: ExamFormValues) => {
    const subject = subjects.find((s) => s.id === values.subjectId);
    const subjectName = subject?.name || 'General Subject';
    setSubmitError(null);

    if (editingExam) {
      updateExam.mutate(
        {
          id: editingExam.id,
          updates: { ...values, subjectName },
        },
        {
          onSuccess: () => {
            setModalOpen(false);
            showToast({ title: 'Exam updated', description: `${subjectName} exam saved.` });
          },
          onError: (err) => {
            const message = getErrorMessage(err, 'Could not update exam.');
            setSubmitError(message);
            showToast({ title: 'Update failed', description: message, variant: 'error' });
          },
        },
      );
    } else {
      createExam.mutate(
        {
          subjectId: values.subjectId,
          subjectName,
          title: values.title,
          examDate: values.examDate,
          syllabusTopics: values.syllabusTopics,
        },
        {
          onSuccess: () => {
            setModalOpen(false);
            showToast({ title: 'Exam added', description: `${subjectName} countdown activated.` });
          },
          onError: (err) => {
            const message = getErrorMessage(err, 'Could not add exam.');
            setSubmitError(message);
            showToast({ title: 'Could not add exam', description: message, variant: 'error' });
          },
        },
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
            Subjects &amp; Exams
          </h1>
          <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Track exam dates, syllabus scope, and countdown deadlines.
          </p>
        </div>
        <Button onClick={openAddModal}>
          <Plus className="h-4 w-4" />
          Add Exam
        </Button>
      </div>

      {/* Tabs: Subjects | Exams */}
      <div
        role="tablist"
        aria-label="Subjects and Exams sections"
        className="inline-flex rounded-xl border border-[#ECEAE5] bg-white p-1 dark:border-[#262A36] dark:bg-[#161922]"
      >
        <Link
          to="/subjects"
          role="tab"
          aria-selected="false"
          className="rounded-lg px-4 py-2 text-sm font-medium text-[#60616B] hover:text-[#171923] whitespace-nowrap dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
        >
          Subjects
        </Link>
        <Link
          to="/exams"
          role="tab"
          aria-selected="true"
          className="rounded-lg bg-[#C69235] px-4 py-2 text-sm font-medium text-white whitespace-nowrap"
        >
          Exams
        </Link>
      </div>

      {/* Upcoming Exams */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
          Upcoming Exams ({upcomingExams.length})
        </h2>
        {upcomingExams.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="No upcoming exams scheduled"
            description="Add your next midterm, quiz, or final exam to keep countdowns visible."
            actionLabel="Add Exam"
            onAction={openAddModal}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingExams.map((exam) => {
              const countdown = computeExamCountdown(exam.examDate, todayIso);
              return (
                <Card key={exam.id} interactive className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#A97518] dark:text-[#E7C98D]">
                          {exam.subjectName}
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                          {exam.title}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium tabular-nums shrink-0 ${
                          countdown.urgency === 'critical'
                            ? 'bg-[#DC4545]/10 text-[#C03030] dark:text-[#F28282]'
                            : countdown.urgency === 'upcoming'
                              ? 'bg-[#E3A51D]/15 text-[#9E6E08] dark:text-[#F3C65F]'
                              : 'bg-[#FAF9F6] text-[#60616B] border border-[#ECEAE5] dark:bg-[#1C202B] dark:border-[#262A36] dark:text-[#9CA3AF]'
                        }`}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        {countdown.label}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                      Exam Date: {formatShortDate(exam.examDate)}
                    </p>
                    {exam.syllabusTopics && (
                      <p className="mt-2 text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                        Topics: {exam.syllabusTopics}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#ECEAE5] pt-3 dark:border-[#262A36]">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditModal(exam)}
                      aria-label={`Edit ${exam.title}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={deleteExam.isPending}
                      onClick={() => {
                        deleteExam.mutate(exam.id, {
                          onSuccess: () => {
                            showToast({ title: 'Exam deleted', variant: 'info' });
                          },
                          onError: (err) => {
                            showToast({
                              title: 'Could not delete exam',
                              description: getErrorMessage(err),
                              variant: 'error',
                            });
                          },
                        });
                      }}
                      aria-label={`Delete ${exam.title}`}
                      className="text-[#DC4545] hover:bg-[#DC4545]/10 hover:text-[#DC4545]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Exams */}
      {pastExams.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-base font-semibold text-[#60616B] dark:text-[#9CA3AF]">
            Past Exams ({pastExams.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pastExams.map((exam) => {
              const countdown = computeExamCountdown(exam.examDate, todayIso);
              return (
                <Card key={exam.id} className="flex items-center justify-between gap-4 p-4 opacity-85">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
                      {exam.subjectName} · {formatShortDate(exam.examDate)}
                    </p>
                    <p className="truncate text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                      {exam.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#60616B] dark:text-[#9CA3AF]">
                      Completed {countdown.label}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(exam)}
                      aria-label={`Edit ${exam.title}`}
                      className="rounded-lg p-2 text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deleteExam.isPending}
                      onClick={() => {
                        deleteExam.mutate(exam.id, {
                          onSuccess: () => {
                            showToast({ title: 'Past exam removed', variant: 'info' });
                          },
                          onError: (err) => {
                            showToast({
                              title: 'Could not delete exam',
                              description: getErrorMessage(err),
                              variant: 'error',
                            });
                          },
                        });
                      }}
                      aria-label={`Delete ${exam.title}`}
                      className="rounded-lg p-2 text-[#60616B] hover:bg-[#DC4545]/10 hover:text-[#DC4545] disabled:opacity-50 dark:text-[#9CA3AF]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Add / Edit Exam Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExam ? 'Edit Exam' : 'Add Exam'}
        description="Select the subject and exam date to track your countdown."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="exam-subject"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Subject
            </label>
            <select
              id="exam-subject"
              {...register('subjectId')}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            >
              {subjects.length === 0 && (
                <option value="">No subjects yet — add one in Subjects first</option>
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
              htmlFor="exam-title"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Exam Name
            </label>
            <input
              id="exam-title"
              type="text"
              {...register('title')}
              placeholder="e.g. Midterm II"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="exam-date"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Exam Date
            </label>
            <input
              id="exam-date"
              type="date"
              {...register('examDate')}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.examDate && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.examDate.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="exam-topics"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Syllabus Topics (Optional)
            </label>
            <textarea
              id="exam-topics"
              rows={2}
              {...register('syllabusTopics')}
              placeholder="Chapters or key modules covered"
              className="mt-1.5 w-full rounded-lg border border-[#ECEAE5] bg-white p-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.syllabusTopics && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.syllabusTopics.message}</p>
            )}
          </div>

          {subjects.length === 0 && (
            <p className="text-xs text-[#A97518] dark:text-[#E7C98D]">
              You need at least one subject before scheduling an exam.{' '}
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

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              disabled={createExam.isPending || updateExam.isPending}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={subjects.length === 0 || createExam.isPending || updateExam.isPending}
            >
              {createExam.isPending || updateExam.isPending ? 'Saving...' : 'Save Exam'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
