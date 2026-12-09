import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { Button } from '../../components/buttons/Button';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 text-center dark:bg-[#0F1117]">
      <div className="max-w-md rounded-2xl border border-[#ECEAE5] bg-white p-8 shadow-sm dark:border-[#262A36] dark:bg-[#161922]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#C69235]">
          <BookOpen className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#171923] dark:text-[#F3F4F6]">
          We couldn&apos;t find that study page
        </h1>
        <p className="mt-2 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          The link may have moved or no longer exists. Return to the homepage or your dashboard.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="secondary" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4" />
            Home
          </Button>
          <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
        </div>
      </div>
    </div>
  );
};
