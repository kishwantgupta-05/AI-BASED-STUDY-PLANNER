import React from 'react';
import { Button } from '../buttons/Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#ECEAE5] bg-[#FAF9F6] px-6 py-12 text-center dark:border-[#262A36] dark:bg-[#161922]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:text-[#E7C98D]">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#60616B] dark:text-[#9CA3AF]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
