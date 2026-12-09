import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Layers, ShieldCheck } from 'lucide-react';
import { ASSETS } from '../../constants/navigation';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';

export const AboutPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="bg-white py-14 sm:py-20 dark:bg-[#0F1117]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
              About StudyFlow
            </p>
            <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] sm:text-4xl dark:text-[#F3F4F6]">
              Designed for calm, deliberate academic preparation
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
              Students juggle overlapping lectures, lab deadlines, and multi-subject exams.
              StudyFlow replaces scattered sticky notes and rigid spreadsheets with a structured
              weekly rhythm that adapts to your real availability.
            </p>
            <p className="mt-4 text-base leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
              Powered by Clerk authentication and Gemini AI scheduling, StudyFlow turns your real
              syllabus targets, exam dates, and free hours into an actionable weekly study plan.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button onClick={() => navigate('/dashboard')}>
                Explore Workspace <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="secondary" onClick={() => navigate('/contact')}>
                Contact Team
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#ECEAE5] bg-[#FAF9F6] dark:border-[#262A36] dark:bg-[#161922]">
              <img
                src={ASSETS.aiWorkspace}
                alt="Organized student desk workspace with laptop, textbooks, and notebook"
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {[
            {
              title: 'Clarity Over Clutter',
              desc: 'Warm champagne-and-ivory surfaces keep attention on your next study block rather than noisy gamification.',
              Icon: Compass,
            },
            {
              title: 'Modular Architecture',
              desc: 'Dedicated scheduling, availability validation, and AI planning layers keep every study workflow fast and reliable.',
              Icon: Layers,
            },
            {
              title: 'Privacy & Control',
              desc: 'Your study records, exams, and preferences stay strictly scoped to your signed-in student account.',
              Icon: ShieldCheck,
            },
          ].map((pillar) => {
            const Icon = pillar.Icon;
            return (
              <Card key={pillar.title} className="p-6">
                <Icon className="h-6 w-6 text-[#C69235]" />
                <h2 className="mt-3 text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                  {pillar.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                  {pillar.desc}
                </p>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};
