import React from 'react';
import { CheckCircle2, Clock, PlayCircle, XCircle } from 'lucide-react';
import { DifficultyLevel, SessionStatus } from '../../types';
import { cn } from '../../utils/cn';

export const SessionStatusBadge: React.FC<{ status: SessionStatus; className?: string }> = ({
  status,
  className,
}) => {
  const config: Record<
    SessionStatus,
    { label: string; classes: string; Icon: React.FC<{ className?: string }> }
  > = {
    Done: {
      label: 'Done',
      classes:
        'bg-[#269B59]/10 text-[#1F824A] border-[#269B59]/25 dark:bg-[#269B59]/20 dark:text-[#5CD38F] dark:border-[#269B59]/30',
      Icon: CheckCircle2,
    },
    'In Progress': {
      label: 'In Progress',
      classes:
        'bg-[#C69235]/12 text-[#A97518] border-[#C69235]/30 dark:bg-[#C69235]/20 dark:text-[#E7C98D] dark:border-[#C69235]/35',
      Icon: PlayCircle,
    },
    Pending: {
      label: 'Pending',
      classes:
        'bg-[#E3A51D]/12 text-[#9E6E08] border-[#E3A51D]/30 dark:bg-[#E3A51D]/20 dark:text-[#F3C65F] dark:border-[#E3A51D]/35',
      Icon: Clock,
    },
    Missed: {
      label: 'Missed',
      classes:
        'bg-[#DC4545]/10 text-[#C03030] border-[#DC4545]/25 dark:bg-[#DC4545]/20 dark:text-[#F28282] dark:border-[#DC4545]/35',
      Icon: XCircle,
    },
  };

  const { label, classes, Icon } = config[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        classes,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export const DifficultyBadge: React.FC<{ difficulty: DifficultyLevel; className?: string }> = ({
  difficulty,
  className,
}) => {
  const styles: Record<DifficultyLevel, string> = {
    Easy: 'bg-[#269B59]/10 text-[#1F824A] border-[#269B59]/25 dark:bg-[#269B59]/20 dark:text-[#5CD38F]',
    Medium:
      'bg-[#E3A51D]/12 text-[#9E6E08] border-[#E3A51D]/30 dark:bg-[#E3A51D]/20 dark:text-[#F3C65F]',
    Difficult:
      'bg-[#DC4545]/10 text-[#C03030] border-[#DC4545]/25 dark:bg-[#DC4545]/20 dark:text-[#F28282]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        styles[difficulty],
        className,
      )}
    >
      {difficulty}
    </span>
  );
};
