import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => {
  return (
    <div 
      className={cn(
        "glass-panel p-4 sm:p-5 md:p-6 overflow-visible relative group w-full",
        "transition-[transform,opacity,background-color,border-color,color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        "hover:-translate-y-1 hover:shadow-[0_14px_30px_-6px_rgba(0,0,0,0.28)] hover:border-slate-300 dark:hover:border-white/20",
        className
      )} 
      {...props}
    >
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden" aria-hidden="true" />
      <div className="relative z-10 h-full flex flex-col">{children}</div>
    </div>
  );
};
