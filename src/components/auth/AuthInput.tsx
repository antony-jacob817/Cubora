import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon: React.ReactNode;
  error?: string;
  compact?: boolean;
}

export function AuthInput({ icon, error, type, className, compact = false, ...props }: AuthInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const heightClass = compact ? 'h-10 mobile-landscape:h-9' : 'h-11';

  return (
    <div className="w-full relative flex flex-col gap-1 min-w-0">
      <div className={clsx('relative flex items-center w-full min-w-0', heightClass)}>
        {/* Left Icon */}
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-gray-400 pointer-events-none flex items-center justify-center">
          {icon}
        </div>

        <input
          type={isPassword && showPassword ? 'text' : type}
          className={twMerge(
            clsx(
              'w-full bg-slate-100/80 dark:bg-white/[0.04] border text-slate-900 dark:text-white pl-10 text-base sm:text-sm rounded-xl outline-none transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:bg-white dark:focus:bg-white/[0.07]',
              heightClass,
              isPassword ? 'pr-10' : 'pr-3.5',
              error
                ? 'border-red-500/60 focus:border-red-500 focus:ring-1 focus:ring-red-500/60'
                : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 focus:border-primary focus:ring-1 focus:ring-primary/50',
              className
            )
          )}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 dark:text-gray-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>

      {error && (
        <span className="text-[11px] text-red-500 dark:text-red-400 ml-1">
          {error}
        </span>
      )}
    </div>
  );
}
