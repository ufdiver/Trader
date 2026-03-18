import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

interface BadgeProps {
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'blue' | 'purple';
  className?: string;
  children: ReactNode;
}

export function Badge({ variant = 'default', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
        {
          'bg-gray-700 text-gray-300': variant === 'default',
          'bg-green-900/50 text-green-400': variant === 'success',
          'bg-red-900/50 text-red-400': variant === 'danger',
          'bg-yellow-900/50 text-yellow-400': variant === 'warning',
          'bg-blue-900/50 text-blue-400': variant === 'blue',
          'bg-purple-900/50 text-purple-400': variant === 'purple',
        },
        className
      )}
    >
      {children}
    </span>
  );
}
