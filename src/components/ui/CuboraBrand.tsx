import { memo } from 'react';
import { useTheme, type Accent } from '@/context/ThemeContext';
import { clsx } from 'clsx';

export function getCuboraLogoUrl(accent: Accent): string {
  switch (accent) {
    case 'blue':
      return '/favicon-blue.png';
    case 'purple':
      return '/favicon-purple.png';
    case 'matte-black':
      return '/favicon-black.png';
    case 'graphite':
    default:
      return '/favicon-grey.png';
  }
}

interface CuboraBrandProps {
  showWordmark?: boolean;
  wordmarkClassName?: string;
  className?: string;
  tileClassName?: string;
}

export const CuboraBrand = memo(function CuboraBrand({
  showWordmark = true,
  wordmarkClassName,
  className,
  tileClassName
}: CuboraBrandProps) {
  const { accent } = useTheme();

  return (
    <span className={clsx('inline-flex items-center gap-2.5 shrink-0', className)}>
      <span
        className={clsx(
          'w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-animated flex items-center justify-center shrink-0 overflow-hidden shadow-[0_0_15px_var(--accent-glow-intense)]',
          tileClassName
        )}
      >
        <img
          src={getCuboraLogoUrl(accent)}
          alt="Cubora"
          className="w-full h-full object-contain"
        />
      </span>
      {showWordmark && (
        <span
          className={clsx(
            'font-display font-bold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap',
            wordmarkClassName
          )}
        >
          Cubora
        </span>
      )}
    </span>
  );
});
