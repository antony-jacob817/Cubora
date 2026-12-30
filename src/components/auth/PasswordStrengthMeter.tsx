import { useMemo } from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePassword, type PasswordContext } from '@/utils/passwordPolicy';
import { clsx } from 'clsx';

interface PasswordStrengthMeterProps {
  password: string;
  context?: PasswordContext;
  className?: string;
}

const STRENGTH_META = {
  weak: {
    label: 'Weak',
    bar: 'bg-rose-500',
    text: 'text-rose-600 dark:text-rose-400'
  },
  fair: {
    label: 'Fair',
    bar: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400'
  },
  good: {
    label: 'Good',
    bar: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-400'
  },
  strong: {
    label: 'Strong',
    bar: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400'
  }
} as const;

export function PasswordStrengthMeter({
  password,
  context,
  className
}: PasswordStrengthMeterProps) {
  const result = useMemo(
    () => evaluatePassword(password, context),
    [password, context?.email, context?.username, context?.name]
  );

  if (!password) return null;

  const meta = STRENGTH_META[result.strength];
  const rules = [
    { key: 'length', label: '8+ chars', met: result.checks.length },
    { key: 'caseMix', label: 'Upper & lower', met: result.checks.caseMix },
    { key: 'number', label: 'Number', met: result.checks.number },
    { key: 'symbol', label: 'Symbol', met: result.checks.symbol },
    { key: 'noWeakPattern', label: 'No common/repeated patterns', met: result.checks.noWeakPattern }
  ];

  return (
    <div
      className={clsx(
        'rounded-xl px-3 py-2.5 bg-slate-100/75 dark:bg-white/[0.035] border border-slate-200/70 dark:border-white/[0.08] space-y-2',
        className
      )}
    >
      {/* 4-segment strength bar + label */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 grid grid-cols-4 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((seg) => (
            <div
              key={seg}
              className={clsx(
                'h-1.5 rounded-full transition-colors duration-200',
                seg <= result.score
                  ? meta.bar
                  : 'bg-slate-300/60 dark:bg-white/[0.09]'
              )}
            />
          ))}
        </div>
        <span className={clsx('text-[10px] font-mono font-bold uppercase tracking-wider shrink-0', meta.text)}>
          {meta.label}
        </span>
      </div>

      {/* Live checklist */}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {rules.map((rule) => (
          <span
            key={rule.key}
            className={clsx(
              'inline-flex items-center gap-1 text-[10.5px] leading-tight transition-colors duration-150',
              rule.met
                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                : 'text-slate-500 dark:text-gray-400'
            )}
          >
            {rule.met ? (
              <Check className="w-3 h-3 shrink-0" />
            ) : (
              <Circle className="w-2.5 h-2.5 shrink-0 opacity-60" />
            )}
            <span>{rule.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
