import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { DifficultyBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/modals/Modal';
import { useSubjectMutations, useSubjects } from '../../hooks/useStudyFlow';
import { DifficultyLevel, Subject } from '../../types';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Subject name must be at least 2 characters.')
    .max(120, 'Subject name must be 120 characters or fewer.'),
  difficulty: z.enum(['Easy', 'Medium', 'Difficult']),
  progress: z.coerce.number().min(0).max(100),
  targetHoursPerWeek: z.coerce.number().min(1).max(40),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

export const SubjectsPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { showToast } = useToast();
  const { data: subjects = [] } = useSubjects();
  const { createSubject, updateSubject, deleteSubject } = useSubjectMutations();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema) as never,
    defaultValues: {
      name: '',
      difficulty: 'Medium',
      progress: 0,
      targetHoursPerWeek: 4,
    },
  });

  const filteredSubjects = useMemo(() => {
    return subjects.filter((sub) => {
      const matchesSearch = sub.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      const matchesDifficulty =
        difficultyFilter === 'All' || sub.difficulty === difficultyFilter;
      return matchesSearch && matchesDifficulty;
    });
  }, [subjects, searchQuery, difficultyFilter]);

  const openAddModal = () => {
    setEditingSubject(null);
    setSubmitError(null);
    reset({ name: '', difficulty: 'Medium', progress: 0, targetHoursPerWeek: 4 });
    setModalOpen(true);
  };

  const openEditModal = (sub: Subject) => {
    setEditingSubject(sub);
    setSubmitError(null);
    reset({
      name: sub.name,
      difficulty: sub.difficulty,
      progress: sub.progress,
      targetHoursPerWeek: sub.targetHoursPerWeek,
    });
    setModalOpen(true);
  };

  const onSubmit = (values: SubjectFormValues) => {
    setSubmitError(null);
    if (editingSubject) {
      updateSubject.mutate(
        { id: editingSubject.id, updates: values },
        {
          onSuccess: () => {
            setModalOpen(false);
            showToast({ title: 'Subject updated', description: `${values.name} saved.` });
          },
          onError: (err) => {
            const message = getErrorMessage(err, 'Could not update subject.');
            setSubmitError(message);
            showToast({ title: 'Update failed', description: message, variant: 'error' });
          },
        },
      );
    } else {
      createSubject.mutate(values, {
        onSuccess: () => {
          setModalOpen(false);
          showToast({ title: 'Subject added', description: `${values.name} added to your plan.` });
        },
        onError: (err) => {
          const message = getErrorMessage(err, 'Could not add subject.');
          setSubmitError(message);
          showToast({ title: 'Could not add subject', description: message, variant: 'error' });
        },
      });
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
            Organize your courses by difficulty and monitor syllabus progress.
          </p>
        </div>
        <Button onClick={openAddModal}>
          <Plus className="h-4 w-4" />
          Add Subject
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
          aria-selected="true"
          className="rounded-lg bg-[#C69235] px-4 py-2 text-sm font-medium text-white whitespace-nowrap"
        >
          Subjects
        </Link>
        <Link
          to="/exams"
          role="tab"
          aria-selected="false"
          className="rounded-lg px-4 py-2 text-sm font-medium text-[#60616B] hover:text-[#171923] whitespace-nowrap dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
        >
          Exams
        </Link>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#60616B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subjects..."
            aria-label="Search subjects"
            className="h-10 w-full rounded-lg border border-[#ECEAE5] bg-white pl-9 pr-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#ECEAE5] bg-white p-1 dark:border-[#262A36] dark:bg-[#161922]">
          {(['All', 'Easy', 'Medium', 'Difficult'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficultyFilter(level)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                difficultyFilter === level
                  ? 'bg-[#FAF9F6] text-[#171923] shadow-xs dark:bg-[#262A36] dark:text-[#F3F4F6]'
                  : 'text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Subjects Grid */}
      {filteredSubjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No matching subjects"
          description="Add a subject or adjust your search and difficulty filters."
          actionLabel="Add Subject"
          onAction={openAddModal}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSubjects.map((subject) => (
            <Card key={subject.id} interactive className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    {subject.name}
                  </h2>
                  <DifficultyBadge difficulty={subject.difficulty} />
                </div>

                <p className="mt-2 text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                  Target: {subject.targetHoursPerWeek} hrs/week
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#60616B] dark:text-[#9CA3AF]">Syllabus progress</span>
                    <span className="font-semibold text-[#171923] tabular-nums dark:text-[#F3F4F6]">
                      {subject.progress}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#ECEAE5] dark:bg-[#262A36]">
                    <div
                      className="h-full rounded-full bg-[#C69235] transition-all duration-300"
                      style={{ width: `${subject.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#ECEAE5] pt-3.5 dark:border-[#262A36]">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openEditModal(subject)}
                  aria-label={`Edit ${subject.name}`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={deleteSubject.isPending}
                  onClick={() => {
                    deleteSubject.mutate(subject.id, {
                      onSuccess: () => {
                        showToast({
                          title: 'Subject deleted',
                          description: `${subject.name} removed.`,
                          variant: 'info',
                        });
                      },
                      onError: (err) => {
                        showToast({
                          title: 'Could not delete subject',
                          description: getErrorMessage(err),
                          variant: 'error',
                        });
                      },
                    });
                  }}
                  aria-label={`Delete ${subject.name}`}
                  className="text-[#DC4545] hover:bg-[#DC4545]/10 hover:text-[#DC4545]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
        description="Configure subject name, difficulty level, and syllabus progress."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="subject-name"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Subject Name
            </label>
            <input
              id="subject-name"
              type="text"
              {...register('name')}
              placeholder="e.g. Computer Networks"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.name.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="subject-difficulty"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Difficulty
              </label>
              <select
                id="subject-difficulty"
                {...register('difficulty')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Difficult">Difficult</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="subject-hours"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Weekly Target (hrs)
              </label>
              <input
                id="subject-hours"
                type="number"
                min={1}
                max={40}
                {...register('targetHoursPerWeek')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] tabular-nums focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
              {errors.targetHoursPerWeek && (
                <p className="mt-1 text-xs text-[#DC4545]">{errors.targetHoursPerWeek.message}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="subject-progress"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Progress Percentage (0–100%)
            </label>
            <input
              id="subject-progress"
              type="number"
              min={0}
              max={100}
              {...register('progress')}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] tabular-nums focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            />
            {errors.progress && (
              <p className="mt-1 text-xs text-[#DC4545]">{errors.progress.message}</p>
            )}
          </div>

          {submitError && (
            <p role="alert" className="text-xs font-medium text-[#DC4545]">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              disabled={createSubject.isPending || updateSubject.isPending}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createSubject.isPending || updateSubject.isPending}>
              {createSubject.isPending || updateSubject.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
