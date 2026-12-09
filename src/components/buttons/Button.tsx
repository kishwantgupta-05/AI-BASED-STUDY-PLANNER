import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69235] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary:
          'bg-[#C69235] text-white shadow-xs hover:bg-[#A97518] dark:bg-[#C69235] dark:hover:bg-[#B38128]',
        secondary:
          'border border-[#ECEAE5] bg-white text-[#171923] hover:bg-[#FAF9F6] dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6] dark:hover:bg-[#242938]',
        outline:
          'border border-[#C69235]/50 bg-transparent text-[#A97518] hover:bg-[#C69235]/10 dark:border-[#C69235]/50 dark:text-[#E7C98D] dark:hover:bg-[#C69235]/15',
        ghost:
          'bg-transparent text-[#60616B] hover:bg-[#FAF9F6] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B] dark:hover:text-[#F3F4F6]',
        danger:
          'bg-[#DC4545] text-white hover:bg-[#C03030]',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs',
        md: 'h-10 px-4 py-2',
        lg: 'h-11 px-6 text-base',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
