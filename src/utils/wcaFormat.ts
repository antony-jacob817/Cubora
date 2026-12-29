import type { WcaEventStat, WcaStats } from '@/context/AuthContext';

export function formatWcaMs(ms?: number | null): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  const totalCentis = Math.round(ms / 10);
  const minutes = Math.floor(totalCentis / 6000);
  const seconds = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  if (minutes > 0) {
    return `${minutes}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
  }
  return `${seconds}.${String(centis).padStart(2, '0')}s`;
}

export function formatWcaEventResult(
  event: WcaEventStat,
  kind: 'single' | 'avg'
): string {
  if (event.eventId === '333fm') {
    const val = kind === 'single' ? event.singleMoves : event.avgMoves;
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '—';
    return kind === 'single' ? `${val}` : val.toFixed(2);
  }
  return formatWcaMs(kind === 'single' ? event.singleMs : event.avgMs);
}

export function getDisplayWcaEvents(wcaStats?: WcaStats | null): WcaEventStat[] {
  if (Array.isArray(wcaStats?.events) && wcaStats.events.length > 0) {
    return wcaStats.events;
  }
  if (wcaStats?.threeByThreeSingleMs || wcaStats?.threeByThreeAvgMs) {
    return [
      {
        eventId: '333',
        label: '3×3',
        singleMs: wcaStats.threeByThreeSingleMs ?? null,
        avgMs: wcaStats.threeByThreeAvgMs ?? null,
        worldRankSingle: wcaStats.worldRankSingle ?? null,
        worldRankAvg: wcaStats.worldRankAvg ?? null,
        nationalRankSingle: wcaStats.nationalRankSingle ?? null,
        nationalRankAvg: wcaStats.nationalRankAvg ?? null
      }
    ];
  }
  return [];
}
