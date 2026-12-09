import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Download,
  Edit3,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { ASSETS } from '../../constants/navigation';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { Modal } from '../../components/modals/Modal';
import {
  useApplyPlanToSchedule,
  useAvailability,
  useGeneratedPlan,
  usePlannerMutations,
  useProfile,
  useSubjects,
} from '../../hooks/useStudyFlow';
import { PlannerItem } from '../../types';
import { downloadStudyPlanPdf } from '../../utils/pdfExport';
import { useToast } from '../../context/ToastContext';
import { useAppAuth } from '../../context/AuthContext';
import { INITIAL_AVAILABILITY } from '../../data/mockData';
import { getErrorMessage } from '../../api/client';

const PLANNER_STEPS = [
  '1. Analyze your subjects, difficulty, and syllabus progress.',
  '2. Factor in upcoming exam countdowns and deadlines.',
  '3. Generate a tailored weekly schedule with Gemini AI.',
];

export const AIPlannerPage: React.FC = () => {
  const [seed, setSeed] = useState(0);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editableItems, setEditableItems] = useState<PlannerItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const navigate = useNavigate();
  const { data: subjects = [] } = useSubjects();
  const { data: availability } = useAvailability();
  const { data: plan } = useGeneratedPlan();
  const { generatePlan, updatePlanItems } = usePlannerMutations();
  const applyPlanToSchedule = useApplyPlanToSchedule();
  const { data: profile } = useProfile();
  const { isClerkConfigured, clerkUser } = useAppAuth();
  const { showToast } = useToast();

  const hasSubjects = subjects.length > 0;
  const planItems = plan?.items ?? [];
  const isFallbackPlan = Boolean(plan?.isFallback || plan?.isDemoResult);

  const handleGenerate = (nextSeed: number) => {
    if (!hasSubjects) return;
    setErrorMessage(null);
    setSeed(nextSeed);
    generatePlan.mutate(nextSeed, {
      onSuccess: (generated) => {
        const usedFallback = Boolean(generated?.isFallback || generated?.isDemoResult);
        showToast({
          title: usedFallback ? 'Fallback Schedule Created' : 'Study Plan Generated',
          description: usedFallback
            ? 'Created a priority-scored schedule using fallback rules because Gemini AI was temporarily unavailable.'
            : 'Created your personalized weekly plan using Gemini AI.',
          variant: usedFallback ? 'info' : 'success',
        });
      },
      onError: (err) => {
        const msg = getErrorMessage(err, 'Unable to generate AI study plan.');
        setErrorMessage(msg);
        showToast({
          title: 'Plan generation failed',
          description: msg,
          variant: 'error',
        });
      },
    });
  };

  const handleApplyToCalendar = () => {
    if (!plan || planItems.length === 0) return;
    applyPlanToSchedule.mutate(
      { plan, availability: availability ?? INITIAL_AVAILABILITY },
      {
        onSuccess: (createdCount) => {
          showToast({
            title:
              createdCount > 0
                ? `Added ${createdCount} study sessions`
                : 'Schedule already up to date',
            description:
              createdCount > 0
                ? 'Your study blocks are now scheduled on your Weekly Plan.'
                : 'These study blocks are already on your Weekly Plan.',
            variant: 'success',
          });
          navigate('/weekly-plan');
        },
        onError: (err) => {
          showToast({
            title: 'Could not publish schedule',
            description: getErrorMessage(err, 'Unable to add study sessions to Weekly Plan.'),
            variant: 'error',
          });
        },
      },
    );
  };

  const openEditPlan = () => {
    if (!plan || planItems.length === 0) return;
    setEditableItems(plan.items.map((item) => ({ ...item })));
    setEditModalOpen(true);
  };

  const saveEditedPlan = () => {
    updatePlanItems.mutate(editableItems, {
      onSuccess: () => {
        setEditModalOpen(false);
        showToast({
          title: 'Plan updated',
          description: 'Your customized study hours have been saved.',
        });
      },
      onError: (err) => {
        showToast({
          title: 'Could not update plan',
          description: getErrorMessage(err, 'Failed to save your study plan changes.'),
          variant: 'error',
        });
      },
    });
  };

  const handleDownloadPdf = () => {
    if (!plan || planItems.length === 0) return;
    const ownerName =
      profile?.fullName?.trim() ||
      (isClerkConfigured && clerkUser ? clerkUser.displayName : '') ||
      'Student';
    downloadStudyPlanPdf(plan, ownerName);
    showToast({
      title: 'PDF Downloaded',
      description: 'Saved your formatted weekly study plan PDF.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* LEFT SIDE */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
              AI Study Planner
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#60616B] sm:text-base dark:text-[#9CA3AF]">
              Let Gemini AI create the ideal study schedule for you based on your exams, subjects,
              and available time.
            </p>
          </div>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
              How Planning Works
            </h2>
            <ul className="mt-4 space-y-3.5">
              {PLANNER_STEPS.map((step) => (
                <li
                  key={step}
                  className="flex items-start gap-3 text-sm text-[#171923] dark:text-[#F3F4F6]"
                >
                  <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#C69235]" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>

            <Button
              size="lg"
              className="mt-6 w-full"
              disabled={!hasSubjects || generatePlan.isPending}
              onClick={() => handleGenerate(0)}
            >
              {generatePlan.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              {generatePlan.isPending ? 'Generating with Gemini AI...' : 'Generate Plan'}
            </Button>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/10 p-3 text-xs text-[#C03030] dark:text-[#F28282]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </Card>

          <div className="rounded-xl border border-[#E7C98D]/80 bg-[#FAF9F6] p-4 text-xs text-[#60616B] dark:border-[#C69235]/35 dark:bg-[#161922] dark:text-[#9CA3AF]">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C69235]" />
              <div>
                <p className="font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  Powered by Gemini AI
                </p>
                <p className="mt-1 leading-relaxed">
                  {plan?.methodologyNote ||
                    'Plans balance subject difficulty, exam proximity, syllabus progress, and your configured weekly study slots.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="space-y-4 lg:col-span-7">
          <div className="relative overflow-hidden rounded-2xl border border-[#ECEAE5] bg-[#171923] dark:border-[#262A36]">
            <img
              src={ASSETS.aiWorkspace}
              alt="Organized student study workspace with laptop, textbooks, and warm lamp light"
              referrerPolicy="no-referrer"
              className="aspect-[16/9] w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171923] via-[#171923]/55 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#E7C98D]">
                  Gemini AI Schedule
                </span>
                <h2 className="mt-0.5 text-xl font-bold text-white">Your Generated Plan</h2>
              </div>
              <span className="rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold text-white tabular-nums backdrop-blur-xs">
                {plan?.totalPlannedHours ?? 0} hrs / week
              </span>
            </div>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE5] pb-4 dark:border-[#262A36]">
              <div>
                <h3 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  {plan?.weekLabel || "This Week's Plan"}
                </h3>
                <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                  Prioritized by subject difficulty, syllabus gaps, and nearest exam dates
                </p>
              </div>
              <span className="rounded-md border border-[#E7C98D] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#A97518] dark:border-[#C69235]/40 dark:bg-[#1C202B] dark:text-[#E7C98D]">
                {planItems.length > 0 && isFallbackPlan ? 'Fallback Schedule' : 'Gemini AI'}
              </span>
            </div>

            {!hasSubjects ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] text-[#C69235] dark:border-[#262A36] dark:bg-[#1C202B]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  Add subjects to build your plan
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                  Add at least one subject first so Gemini AI can allocate weekly study blocks
                  around your exam deadlines.
                </p>
                <Link
                  to="/subjects"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#C69235] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A97518]"
                >
                  Go to Subjects &amp; Exams
                </Link>
              </div>
            ) : planItems.length === 0 ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] text-[#C69235] dark:border-[#262A36] dark:bg-[#1C202B]">
                  <Wand2 className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  Ready to generate your AI plan
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                  You have {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'} ready.
                  Click Generate Plan to create your personalized weekly schedule.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
                {planItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                          {item.subjectName}
                        </p>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            item.priority === 'High'
                              ? 'bg-[#DC4545]/10 text-[#C03030] dark:text-[#F28282]'
                              : item.priority === 'Medium'
                                ? 'bg-[#E3A51D]/15 text-[#9E6E08] dark:text-[#F3C65F]'
                                : 'bg-[#269B59]/10 text-[#1F824A] dark:text-[#5CD38F]'
                          }`}
                        >
                          {item.priority} Priority
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#A97518] dark:text-[#E7C98D]">
                        {item.focusTopic}
                      </p>
                      <p className="mt-0.5 text-xs text-[#60616B] dark:text-[#9CA3AF]">
                        {item.scheduledDays.join(' · ')}
                      </p>
                      <p className="mt-0.5 text-xs text-[#60616B] dark:text-[#9CA3AF]">
                        {item.reason}
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-sm font-bold text-[#C69235] tabular-nums">
                        {item.recommendedHours} hrs
                      </p>
                      <p className="text-[11px] text-[#60616B] dark:text-[#9CA3AF]">per week</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#ECEAE5] pt-4 dark:border-[#262A36]">
              <Button
                disabled={planItems.length === 0 || applyPlanToSchedule.isPending}
                onClick={handleApplyToCalendar}
              >
                <CalendarPlus className="h-4 w-4" />
                Apply to Weekly Plan
              </Button>
              <Button
                variant="secondary"
                disabled={!hasSubjects || generatePlan.isPending}
                onClick={() => handleGenerate(seed + 1)}
              >
                <RefreshCw className="h-4 w-4" />
                Regenerate
              </Button>
              <Button
                variant="secondary"
                disabled={planItems.length === 0}
                onClick={openEditPlan}
              >
                <Edit3 className="h-4 w-4" />
                Edit Plan
              </Button>
              <Button
                variant="outline"
                disabled={planItems.length === 0}
                onClick={handleDownloadPdf}
              >
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Edit Plan Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Generated Plan"
        description="Adjust weekly study hours and priority levels for your study plan."
      >
        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {editableItems.map((item, idx) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] p-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#262A36] dark:bg-[#1C202B]"
            >
              <div>
                <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  {item.subjectName}
                </p>
                <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                  {item.scheduledDays.join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Priority for ${item.subjectName}`}
                  value={item.priority}
                  onChange={(e) => {
                    const next = [...editableItems];
                    next[idx] = {
                      ...next[idx],
                      priority: e.target.value as PlannerItem['priority'],
                    };
                    setEditableItems(next);
                  }}
                  className="h-9 rounded-lg border border-[#ECEAE5] bg-white px-2 text-xs dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Normal">Normal</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  step={0.5}
                  aria-label={`Weekly hours for ${item.subjectName}`}
                  value={item.recommendedHours}
                  onChange={(e) => {
                    const next = [...editableItems];
                    next[idx] = {
                      ...next[idx],
                      recommendedHours: Math.max(0.5, Number(e.target.value) || 1),
                    };
                    setEditableItems(next);
                  }}
                  className="h-9 w-20 rounded-lg border border-[#ECEAE5] bg-white px-2 text-xs tabular-nums dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={updatePlanItems.isPending}
            onClick={() => setEditModalOpen(false)}
          >
            Cancel
          </Button>
          <Button onClick={saveEditedPlan} disabled={updatePlanItems.isPending}>
            {updatePlanItems.isPending ? 'Saving...' : 'Save Plan'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
