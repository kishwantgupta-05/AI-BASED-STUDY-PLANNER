import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarDays,
  Clock,
  FileDown,
  History,
  Wand2,
} from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';

const FEATURES = [
  {
    title: '7-Day Weekly Study Calendar',
    description:
      'Create, reschedule, edit, and mark study blocks as Done, In Progress, Pending, or Missed across Monday to Sunday.',
    Icon: CalendarDays,
    route: '/weekly-plan',
  },
  {
    title: 'Subject Difficulty & Progress',
    description:
      'Organize subjects by Easy, Medium, or Difficult tiers and track syllabus completion percentages in real time.',
    Icon: BookOpen,
    route: '/subjects',
  },
  {
    title: 'Exam Countdown Tracker',
    description:
      'Stay ahead of midterms and finals with automatic day countdowns separating upcoming exams from past records.',
    Icon: BellRing,
    route: '/exams',
  },
  {
    title: 'Overlap-Safe Availability',
    description:
      'Configure multiple daily study windows with instant validation preventing reversed or overlapping time slots.',
    Icon: Clock,
    route: '/availability',
  },
  {
    title: 'Session History & Analytics',
    description:
      'Review completion rates, filter logs by week, month, or status, and audit past focus sessions.',
    Icon: History,
    route: '/session-history',
  },
  {
    title: 'AI Planner & PDF Export',
    description:
      'Generate personalized AI study allocations based on exam urgency and download formatted weekly PDFs immediately.',
    Icon: Wand2,
    route: '/ai-planner',
  },
];

export const FeaturesPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="bg-white py-14 sm:py-20 dark:bg-[#0F1117]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
            Capabilities
          </p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] sm:text-4xl dark:text-[#F3F4F6]">
            Every study tool unified in one workspace
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
            Explore each screen live right now. All planning modules run with responsive local state
            and an API-ready service layer.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((item) => {
            const Icon = item.Icon;
            return (
              <Card key={item.title} interactive className="flex flex-col justify-between p-6">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:text-[#E7C98D]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
                >
                  Open screen <ArrowRight className="h-4 w-4" />
                </button>
              </Card>
            );
          })}
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#ECEAE5] bg-[#FAF9F6] p-7 sm:flex-row sm:items-center dark:border-[#262A36] dark:bg-[#161922]">
          <div className="flex items-start gap-3.5">
            <FileDown className="mt-0.5 h-6 w-6 shrink-0 text-[#C69235]" />
            <div>
              <h3 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                Exportable Weekly Study Schedules
              </h3>
              <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                Open the AI Study Planner to generate your personalized weekly schedule and export a PDF.
              </p>
            </div>
          </div>
          <Button onClick={() => navigate('/ai-planner')}>Try AI Planner</Button>
        </div>
      </div>
    </div>
  );
};
