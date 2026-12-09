import React from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '../../utils/cn';

interface StudyFlowLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const StudyFlowLogo: React.FC<StudyFlowLogoProps> = ({ className, size = 'md' }) => {
  const iconBox =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-9 w-9 rounded-lg';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-4.5 w-4.5';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center bg-[#C69235] text-white shadow-xs',
          iconBox,
        )}
      >
        <BookOpen className={iconSize} strokeWidth={2.2} />
      </span>
      <span
        className={cn(
          'font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]',
          textClass,
        )}
      >
        Study<span className="text-[#C69235]">Flow</span>
      </span>
    </span>
  );
};
