import React from 'react';
import { cn } from '../../utils/cn';

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'animate-pulse rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] p-5 dark:border-[#262A36] dark:bg-[#161922]',
      className,
    )}
    aria-hidden="true"
  >
    <div className="h-4 w-1/3 rounded bg-[#ECEAE5] dark:bg-[#262A36]" />
    <div className="mt-3 h-7 w-1/2 rounded bg-[#ECEAE5] dark:bg-[#262A36]" />
    <div className="mt-4 h-3 w-2/3 rounded bg-[#ECEAE5] dark:bg-[#262A36]" />
  </div>
);
