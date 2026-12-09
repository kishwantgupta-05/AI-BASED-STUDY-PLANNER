import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';

const PLANS = [
  {
    name: 'Student Starter',
    audience: 'For individual semester planning',
    price: '$0',
    cadence: 'Free forever',
    cta: 'Start Planning Free',
    featured: false,
    limits: [
      'Up to 8 active subjects & exam countdowns',
      'Full 7-day interactive weekly calendar',
      'Availability time-slot overlap validation',
      'Session history filtering & PDF schedule export',
    ],
  },
  {
    name: 'StudyFlow Pro',
    audience: 'For heavy exam seasons',
    price: '$9',
    cadence: 'per month',
    cta: 'Get Started with Pro',
    featured: true,
    limits: [
      'Unlimited subjects, courses & multi-term archives',
      'AI Study Planner powered by Gemini',
      'One-click calendar scheduling from AI plans',
      'Priority exam countdown alerts & reminders',
    ],
  },
];

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="bg-white py-14 sm:py-20 dark:bg-[#0F1117]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
            Transparent Plans
          </p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] sm:text-4xl dark:text-[#F3F4F6]">
            Simple plans built for every semester
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#60616B] sm:text-base dark:text-[#9CA3AF]">
            Start free with full weekly planning tools, or choose Pro for intensive exam prep.
          </p>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-2">
          {PLANS.map((plan) => (
            <Card
              key={plan.name}
              className={`flex flex-col justify-between p-7 ${
                plan.featured
                  ? 'border-[#C69235] bg-[#FAF9F6] dark:border-[#C69235] dark:bg-[#161922]'
                  : ''
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#A97518] dark:text-[#E7C98D]">
                  {plan.audience}
                </p>
                <h2 className="mt-1.5 text-xl font-bold text-[#171923] dark:text-[#F3F4F6]">
                  {plan.name}
                </h2>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-bold tracking-tight text-[#171923] tabular-nums dark:text-[#F3F4F6]">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#60616B] dark:text-[#9CA3AF]">{plan.cadence}</span>
                </div>

                <ul className="mt-6 space-y-3 border-t border-[#ECEAE5] pt-6 dark:border-[#262A36]">
                  {plan.limits.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-[#171923] dark:text-[#F3F4F6]"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#269B59]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                className="mt-8 w-full"
                variant={plan.featured ? 'primary' : 'secondary'}
                onClick={() => navigate('/dashboard')}
              >
                {plan.cta}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
