import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Laptop,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { ASSETS } from '../../constants/navigation';
import { DEMO_TESTIMONIALS } from '../../data/mockData';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { CircularProgress } from '../../components/common/CircularProgress';
import { Modal } from '../../components/modals/Modal';
import { useSessions } from '../../hooks/useStudyFlow';
import { calculateStudyProgress } from '../../utils/plannerEngine';

const FEATURE_STRIP = [
  {
    title: 'Smart Scheduling',
    description: 'Balance difficult subjects across your actual weekly free hours.',
    Icon: CalendarCheck,
  },
  {
    title: 'Track Progress',
    description: 'Monitor completed sessions, study streaks, and syllabus coverage.',
    Icon: TrendingUp,
  },
  {
    title: 'Exam Reminders',
    description: 'Keep upcoming test countdowns visible alongside daily blocks.',
    Icon: BellRing,
  },
  {
    title: 'AI Assistance',
    description: 'Generate prioritized weekly study plans tailored to exam proximity.',
    Icon: Sparkles,
  },
  {
    title: 'Access Anywhere',
    description: 'Responsive study workspace designed for desktop, tablet, and phone.',
    Icon: Laptop,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: 'Step 1',
    title: 'Create Your Account',
    description:
      'Set up your student profile and configure your preferred weekly study availability windows.',
  },
  {
    step: 'Step 2',
    title: 'Add Your Subjects & Exams',
    description:
      'Enter your courses, mark subject difficulty levels, and record upcoming midterm or final dates.',
  },
  {
    step: 'Step 3',
    title: 'Get Your Personalized Plan',
    description:
      'Receive a structured weekly schedule with clear daily blocks, progress tracking, and exam reminders.',
  },
];

export const HomePage: React.FC = () => {
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: sessions = [] } = useSessions();
  const progressStats = calculateStudyProgress(sessions);

  useEffect(() => {
    if (location.hash === '#testimonials') {
      document.getElementById('testimonials')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-white py-14 sm:py-20 lg:py-24 dark:bg-[#0F1117]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E7C98D]/70 bg-[#FAF9F6] px-3.5 py-1.5 text-xs font-medium text-[#A97518] dark:border-[#C69235]/40 dark:bg-[#161922] dark:text-[#E7C98D]">
                <Sparkles className="h-3.5 w-3.5 text-[#C69235]" />
                <span>Smarter Study. Better Results.</span>
              </div>

              <h1 className="mt-5 text-balance text-4xl font-bold tracking-tight text-[#171923] sm:text-5xl lg:text-[54px] lg:leading-[1.1] dark:text-[#F3F4F6]">
                AI-Based{' '}
                <span className="text-[#C69235]">Study Planner</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#60616B] sm:text-lg dark:text-[#9CA3AF]">
                Plan your study schedule, track your progress, and ace your exams with the help of
                AI.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Button size="lg" onClick={() => navigate('/dashboard')}>
                  Start Planning Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={() => setDemoModalOpen(true)}
                >
                  <Play className="h-4 w-4 text-[#C69235]" />
                  Watch Demo
                </Button>
              </div>

              {/* Student Avatars + Demo Stat */}
              <div className="mt-8 flex flex-wrap items-center gap-4 pt-2">
                <div className="flex -space-x-2.5">
                  {[ASSETS.avatar1, ASSETS.avatar2, ASSETS.avatar3].map((src, idx) => (
                    <img
                      key={src}
                      src={src}
                      alt={`Student member ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full border-2 border-white object-cover dark:border-[#0F1117]"
                    />
                  ))}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#171923] tabular-nums dark:text-[#F3F4F6]">
                    10K+ Students
                  </p>
                  <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                    Organizing exams and weekly study blocks
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Right Photography + Floating Study Progress Card */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="relative lg:col-span-6"
            >
              <div className="relative overflow-hidden rounded-2xl border border-[#ECEAE5] bg-[#FAF9F6] shadow-[0_20px_50px_rgba(23,25,35,0.08)] dark:border-[#262A36] dark:bg-[#161922]">
                <img
                  src={ASSETS.heroStudent}
                  alt="Indian college student studying at a wooden desk with notebook, laptop, and books in natural light"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>

              {/* Floating Study Progress Card */}
              <div className="mt-4 rounded-2xl border border-[#ECEAE5] bg-white p-4 shadow-[0_14px_34px_rgba(23,25,35,0.1)] sm:absolute sm:-bottom-6 sm:-left-6 sm:mt-0 sm:w-72 dark:border-[#262A36] dark:bg-[#161922]">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    Your Study Progress
                  </p>
                  <span className="text-xs font-medium text-[#A97518] dark:text-[#E7C98D]">
                    This Week
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-4">
                  <CircularProgress
                    value={progressStats.completionRate || 68}
                    size={84}
                    strokeWidth={8}
                  />
                  <div className="flex-1 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#60616B] dark:text-[#9CA3AF]">Completed</span>
                      <span className="font-semibold text-[#269B59] tabular-nums">
                        {progressStats.completed}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#60616B] dark:text-[#9CA3AF]">Pending</span>
                      <span className="font-semibold text-[#E3A51D] tabular-nums">
                        {progressStats.pending + progressStats.inProgress}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#60616B] dark:text-[#9CA3AF]">Missed</span>
                      <span className="font-semibold text-[#DC4545] tabular-nums">
                        {progressStats.missed}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* FEATURE STRIP */}
      <section className="border-y border-[#ECEAE5] bg-[#FAF9F6] py-12 dark:border-[#262A36] dark:bg-[#161922]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURE_STRIP.map((feat) => {
              const Icon = feat.Icon;
              return (
                <div key={feat.title} className="flex flex-col">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECEAE5] bg-white text-[#C69235] dark:border-[#262A36] dark:bg-[#1C202B]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3.5 text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    {feat.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-white py-16 sm:py-20 dark:bg-[#0F1117]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
              Simple Workflow
            </p>
            <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] sm:text-4xl dark:text-[#F3F4F6]">
              From syllabus chaos to a calm weekly routine
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <Card key={item.step} className="p-6" interactive>
                <span className="text-xs font-semibold text-[#C69235]">{item.step}</span>
                <h3 className="mt-2 text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                  {item.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section
        id="testimonials"
        className="border-t border-[#ECEAE5] bg-[#FAF9F6] py-16 sm:py-20 dark:border-[#262A36] dark:bg-[#161922]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
                Student Stories
              </p>
              <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] sm:text-4xl dark:text-[#F3F4F6]">
                Built around real exam weeks
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
            >
              Explore all features <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between p-6">
                <div>
                  <p className="text-sm leading-relaxed text-[#171923] dark:text-[#F3F4F6]">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>
                <div className="mt-6 border-t border-[#ECEAE5] pt-4 dark:border-[#262A36]">
                  <p className="text-xs font-medium text-[#269B59] tabular-nums">{item.metric}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <img
                      src={item.avatar}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-[#60616B] dark:text-[#9CA3AF]">
                        {item.role}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="bg-white py-16 sm:py-20 dark:bg-[#0F1117]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E7C98D]/70 bg-[#FAF9F6] p-8 text-center sm:p-12 dark:border-[#C69235]/30 dark:bg-[#161922]">
            <h2 className="text-balance text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
              Ready to organize your semester with clarity?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#60616B] sm:text-base dark:text-[#9CA3AF]">
              Jump directly into the interactive StudyFlow workspace or create an account to tailor
              your weekly schedule.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={() => navigate('/dashboard')}>
                Open StudyFlow Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/signup')}>
                Create Free Account
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* WATCH DEMO MODAL */}
      <Modal
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        title="StudyFlow Interactive Walkthrough"
        description="Preview how StudyFlow structures your subjects, availability, and weekly revision."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                title: '1. Subjects & Exams',
                desc: 'Rate difficulty and track countdowns for every midterm.',
                icon: CheckCircle2,
              },
              {
                title: '2. Weekly Availability',
                desc: 'Define open morning or evening study windows without overlap.',
                icon: Clock,
              },
              {
                title: '3. Smart Weekly Plan',
                desc: 'Manage 7-day sessions, mark Done/Missed, or export PDF.',
                icon: Sparkles,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] p-4 dark:border-[#262A36] dark:bg-[#1C202B]"
                >
                  <Icon className="h-5 w-5 text-[#C69235]" />
                  <p className="mt-2.5 text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    {card.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDemoModalOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setDemoModalOpen(false);
                navigate('/dashboard');
              }}
            >
              Launch Live Workspace
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
