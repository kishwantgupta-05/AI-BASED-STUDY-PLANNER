import * as React from 'react';
import { cn } from '../../utils/cn';

export const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }
>(({ className, interactive = false, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-xl border border-[#ECEAE5] bg-white shadow-[0_1px_2px_rgba(23,25,35,0.04)] dark:border-[#262A36] dark:bg-[#161922]',
      interactive &&
        'transition-all duration-150 hover:border-[#E7C98D] hover:shadow-[0_6px_18px_rgba(23,25,35,0.06)] dark:hover:border-[#C69235]/50',
      className,
    )}
    {...props}
  />
));
Card.displayName = 'Card';

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...props} />;

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  ...props
}) => (
  <h3
    className={cn(
      'text-base font-semibold tracking-tight text-[#171923] dark:text-[#F3F4F6]',
      className,
    )}
    {...props}
  />
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => (
  <p
    className={cn('text-sm text-[#60616B] dark:text-[#9CA3AF]', className)}
    {...props}
  />
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('p-5 pt-2', className)} {...props} />;
