import { ShieldCheck } from 'lucide-react';
import { clsx } from 'clsx';

export interface WcaBadgeStats {
  threeByThreeSingleMs?: number | null;
  threeByThreeAvgMs?: number | null;
}

interface WcaVerifiedBadgeProps {
  wcaId?: string | null;
  wcaVerified?: boolean;
  wcaStats?: WcaBadgeStats | null;
  showId?: boolean;
  compact?: boolean;
  className?: string;
}

function formatWcaMs(ms?: number | null): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function WcaVerifiedBadge({
  wcaId,
  wcaVerified,
  wcaStats,
  showId = false,
  compact = false,
  className,
}: WcaVerifiedBadgeProps) {
  if (!wcaVerified) return null;

  const singleStr = formatWcaMs(wcaStats?.threeByThreeSingleMs);
  const avgStr = formatWcaMs(wcaStats?.threeByThreeAvgMs);
  const parts = [
    wcaId ? `Verified WCA Competitor (${wcaId})` : 'Verified WCA Competitor',
    singleStr ? `3x3 Single: ${singleStr}` : null,
    avgStr ? `3x3 Avg: ${avgStr}` : null,
  ].filter(Boolean);

  const label = showId && wcaId ? wcaId : 'WCA';

  return (
    <span
      title={parts.join(' • ')}
      aria-label={parts.join(', ')}
      className={clsx(
        'inline-flex items-center gap-0.5 rounded-full border font-mono font-bold uppercase tracking-wider shrink-0 whitespace-nowrap select-none',
        'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        compact ? 'px-1.5 py-[1px] text-[8px]' : 'px-1.5 py-0.5 text-[9px]',
        className
      )}
    >
      <ShieldCheck className={clsx('shrink-0', compact ? 'w-2.5 h-2.5' : 'w-3 h-3')} />
      <span>{label}</span>
    </span>
  );
}
