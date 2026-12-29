import { useEffect, useState } from 'react';
import {
  Trophy, ShieldAlert, Handshake, ArrowRight, RotateCcw,
  ArrowUpRight, ArrowDownRight, AlertTriangle, X, Check, Flag
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatTime } from '@/utils/cubing';
import { clsx } from 'clsx';
import {
  formatFormatLabel,
  getTierBadgeStyle,
  normalizeId,
  type MatchSummary,
  type PenaltyCode,
  type RankTier,
  type RematchOfferPayload
} from '@/services/multiplayerSocket';

interface MatchSummaryModalProps {
  isOpen: boolean;
  summary: MatchSummary | null;
  currentUserId: string;
  soundEnabled: boolean;
  opponentLeft: boolean;
  waitingRematchSec: number | null;
  incomingRematch: RematchOfferPayload | null;
  incomingRematchSec: number;
  onOfferRematch: () => void;
  onCancelRematch: () => void;
  onAcceptRematch: () => void;
  onDeclineRematch: () => void;
  onReturnToHub: () => void;
  onReportMatch: (matchId: string, reason: string) => Promise<{ ok: boolean; error?: string }>;
}

const REPORT_REASONS = [
  'Suspiciously fast time',
  'Early timer start',
  'Unusual solve pace'
];

function getTierFromElo(elo: number): RankTier {
  if (elo < 1100) return 'Bronze';
  if (elo < 1300) return 'Silver';
  if (elo < 1500) return 'Gold';
  if (elo < 1700) return 'Platinum';
  if (elo < 1900) return 'Diamond';
  return 'Grandmaster';
}

function formatResultText(timeMs: number | undefined, penalty: PenaltyCode | undefined): string {
  if (penalty === 'DNF') return 'DNF';
  if (typeof timeMs !== 'number' || timeMs <= 0) return '--';
  const effective = penalty === '+2' ? timeMs + 2000 : timeMs;
  return `${formatTime(effective)}${penalty === '+2' ? '+' : ''}`;
}

export function MatchSummaryModal({
  isOpen,
  summary,
  currentUserId,
  soundEnabled,
  opponentLeft,
  waitingRematchSec,
  incomingRematch,
  incomingRematchSec,
  onOfferRematch,
  onCancelRematch,
  onAcceptRematch,
  onDeclineRematch,
  onReturnToHub,
  onReportMatch
}: MatchSummaryModalProps) {
  const myUid = normalizeId(currentUserId);
  const me = summary?.players.find((p) => normalizeId(p.userId) === myUid) || null;
  const opp = summary?.players.find((p) => normalizeId(p.playerKey) !== normalizeId(me?.playerKey)) || null;
  const [displayedElo, setDisplayedElo] = useState(me?.eloBefore || 1200);

  // Lightweight post-match report state
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportedMatchId, setReportedMatchId] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  const isVictory = Boolean(summary && me && normalizeId(summary.winnerId) === normalizeId(me.playerKey));
  const isDraw = Boolean(summary && !summary.winnerId);
  const isFlagged = Boolean(summary?.flagged || summary?.status === 'flagged');
  const flagReasonText = summary?.flagReason || 'Anti-cheat check triggered on this match.';
  const isThisMatchRematchOffer = Boolean(
    summary && incomingRematch && incomingRematch.roomCode === summary.roomCode
  );
  const alreadyReported = Boolean(summary?.matchId && reportedMatchId === summary.matchId);

  useEffect(() => {
    setReportOpen(false);
    setReportError(null);
    setSelectedReason(REPORT_REASONS[0]);
  }, [summary?.matchId]);

  useEffect(() => {
    if (!isOpen || !summary || !me) return;

    if (isVictory && !isFlagged && soundEnabled) {
      try {
        const audio = new Audio('/cheer.mp3');
        audio.volume = 0.55;
        audio.play().catch(() => {});
      } catch {
        // ignore autoplay errors
      }
    }

    const start = me.eloBefore;
    const end = me.eloAfter;
    setDisplayedElo(start);
    if (start === end) return;

    const startTime = performance.now();
    const duration = 700;
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedElo(Math.round(start + (end - start) * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isOpen, summary, me, isVictory, isFlagged, soundEnabled]);

  if (!summary || !me) return null;

  const isRankedLike = summary.mode === 'ranked' || summary.mode === 'ghost';
  const nextTier = getTierFromElo(me.eloAfter);

  const handleSubmitReport = async () => {
    if (!summary.matchId || reportSubmitting || alreadyReported) return;
    setReportSubmitting(true);
    setReportError(null);
    const res = await onReportMatch(summary.matchId, selectedReason);
    setReportSubmitting(false);
    if (res.ok) {
      setReportedMatchId(summary.matchId);
      setReportOpen(false);
    } else {
      setReportError(res.error || 'Could not submit report.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onReturnToHub} className="max-w-xl w-full p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:gap-5 text-left">
        {/* Outcome Banner */}
        <div className="flex flex-col items-center text-center gap-2 pt-1">
          <div
            className={clsx(
              'w-14 h-14 rounded-2xl flex items-center justify-center border',
              isFlagged
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                : isVictory
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500'
                  : isDraw
                    ? 'theme-tint-bg theme-tint-border text-primary'
                    : 'bg-red-500/15 border-red-500/30 text-red-500'
            )}
          >
            {isFlagged ? (
              <AlertTriangle className="w-7 h-7" />
            ) : isVictory ? (
              <Trophy className="w-7 h-7" />
            ) : isDraw ? (
              <Handshake className="w-7 h-7" />
            ) : (
              <ShieldAlert className="w-7 h-7" />
            )}
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-none">
            {isFlagged ? 'MATCH FLAGGED' : isVictory ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT'}
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
            <Badge
              variant="outline"
              className="px-2.5 py-0.5 text-[10px] uppercase bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300"
            >
              {summary.mode} • {formatFormatLabel(summary.format)}
            </Badge>
            <span className="font-bold text-slate-900 dark:text-white">
              {me.roundsWon} - {opp?.roundsWon ?? 0}
            </span>
            {summary.status === 'forfeited' && (
              <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-bold">
                Forfeit
              </span>
            )}
            {isFlagged && (
              <span
                title={`Elo voided: ${flagReasonText}`}
                className="inline-flex items-center gap-1 text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-bold cursor-help"
              >
                <AlertTriangle className="w-3 h-3" />
                Flagged
              </span>
            )}
          </div>
        </div>

        {/* Elo Voided Notice Card (when match is symmetrically flagged) */}
        {isFlagged && isRankedLike && (
          <div className="rounded-2xl p-3.5 bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Elo Voided — No Rating Changed
              </div>
              <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                {flagReasonText}. Neither player&apos;s rating, win/loss record, or streak was modified.
              </p>
            </div>
          </div>
        )}

        {/* Elo Transition Strip */}
        <div className="rounded-2xl p-4 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
              {isRankedLike ? (isFlagged ? 'Rating Update (Voided)' : 'Rating Update') : 'Match Rating'}
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {isRankedLike ? (
                <>
                  <span className="font-mono text-sm text-slate-500 dark:text-gray-400 line-through">
                    {me.eloBefore}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-display font-black text-2xl font-mono text-slate-900 dark:text-white tabular-nums">
                    {displayedElo}
                  </span>
                  {isFlagged ? (
                    <span
                      title={`Elo voided: ${flagReasonText}`}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 cursor-help"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      Flagged
                    </span>
                  ) : (
                    <span
                      className={clsx(
                        'inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-mono font-bold border',
                        me.eloDelta > 0
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : me.eloDelta < 0
                            ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                            : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-gray-300 border-transparent'
                      )}
                    >
                      {me.eloDelta > 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : me.eloDelta < 0 ? (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      ) : null}
                      {me.eloDelta > 0 ? `+${me.eloDelta}` : me.eloDelta}
                    </span>
                  )}
                </>
              ) : (
                <span className="font-display font-bold text-base text-slate-700 dark:text-gray-200">
                  Unranked Private Match
                </span>
              )}
            </div>
          </div>

          <span
            className={clsx(
              'self-start sm:self-auto px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border shrink-0',
              getTierBadgeStyle(nextTier)
            )}
          >
            {nextTier}
          </span>
        </div>

        {/* Round-by-Round Table */}
        {summary.rounds.length > 0 && (
          <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.07] overflow-hidden">
            <div className="grid grid-cols-12 px-3.5 py-2 bg-slate-100/80 dark:bg-white/[0.04] text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
              <div className="col-span-2">Rd</div>
              <div className="col-span-3 text-center">You</div>
              <div className="col-span-4 text-center truncate">{opp?.username || 'Opponent'}</div>
              <div className="col-span-3 text-right">Winner</div>
            </div>
            <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06] max-h-[190px] overflow-y-auto">
              {summary.rounds.map((round) => {
                const myRes = round.results.find((r) => normalizeId(r.playerId) === normalizeId(me.playerKey));
                const oppRes = opp ? round.results.find((r) => normalizeId(r.playerId) === normalizeId(opp.playerKey)) : undefined;
                const wonRound = normalizeId(round.winnerPlayerId) === normalizeId(me.playerKey);
                const lostRound = Boolean(opp && normalizeId(round.winnerPlayerId) === normalizeId(opp.playerKey));
                const winnerLabel = wonRound ? 'YOU' : lostRound ? opp?.username || 'OPP' : 'TIE';

                return (
                  <div key={round.roundNumber} className="grid grid-cols-12 px-3.5 py-2.5 text-xs font-mono items-center">
                    <div className="col-span-2 font-bold text-slate-700 dark:text-gray-300">
                      R{round.roundNumber}
                    </div>
                    <div className={clsx('col-span-3 text-center tabular-nums', wonRound ? 'font-bold text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-gray-300')}>
                      {formatResultText(myRes?.timeMs, myRes?.penalty)}
                    </div>
                    <div className={clsx('col-span-4 text-center tabular-nums', lostRound ? 'font-bold text-red-500 dark:text-red-400' : 'text-slate-600 dark:text-gray-400')}>
                      {formatResultText(oppRes?.timeMs, oppRes?.penalty)}
                    </div>
                    <div
                      className={clsx(
                        'col-span-3 text-right font-bold truncate',
                        wonRound ? 'text-emerald-600 dark:text-emerald-400' : lostRound ? 'text-red-500 dark:text-red-400' : 'text-slate-500'
                      )}
                    >
                      {winnerLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Bar: Same-Modal Rematch Offer | Waiting | Opponent Left | Default Actions */}
        {!opponentLeft && isThisMatchRematchOffer && incomingRematch ? (
          <div className="rounded-2xl p-3.5 theme-tint-bg border theme-tint-border flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={
                    incomingRematch.fromAvatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(incomingRematch.fromUsername)}`
                  }
                  alt={incomingRematch.fromUsername}
                  className="w-8 h-8 rounded-xl object-cover border border-slate-200 dark:border-white/15 shrink-0"
                />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  {incomingRematch.fromUsername} offered a rematch
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold tabular-nums bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-gray-200 shrink-0">
                {incomingRematchSec}s
              </span>
            </div>
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onDeclineRematch}
                className="!w-full sm:!w-auto h-9 px-4 text-xs font-bold rounded-xl border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 justify-center"
              >
                Decline
              </Button>
              <Button
                variant="glow"
                size="sm"
                onClick={onAcceptRematch}
                className="flex-1 h-9 px-4 text-xs font-bold uppercase tracking-wider rounded-xl gap-1.5 justify-center"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accept Rematch</span>
              </Button>
            </div>
          </div>
        ) : !opponentLeft && waitingRematchSec !== null ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <div className="flex-1 rounded-xl px-4 py-2.5 theme-tint-bg border theme-tint-border text-xs font-mono font-bold text-slate-800 dark:text-white flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span>Waiting for {opp?.username || 'opponent'}... ({waitingRematchSec}s)</span>
            </div>
            <Button
              variant="secondary"
              onClick={onCancelRematch}
              className="!w-full sm:!w-auto h-10 px-4 text-xs font-bold rounded-xl gap-1.5 justify-center"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </Button>
          </div>
        ) : opponentLeft ? (
          <div className="flex flex-col gap-2 pt-1">
            <p className="text-[11px] font-mono text-center text-slate-500 dark:text-gray-400">
              Opponent returned to the hub.
            </p>
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
              <Button
                variant="secondary"
                disabled
                className="!w-full sm:!w-auto h-10 px-5 text-xs font-bold rounded-xl justify-center gap-1.5 opacity-60"
              >
                <span>Opponent left</span>
              </Button>
              <Button
                variant="glow"
                onClick={onReturnToHub}
                className="flex-1 h-10 px-5 text-xs font-bold uppercase tracking-wider rounded-xl justify-center"
              >
                Return to Hub
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <Button
              variant="secondary"
              onClick={onReturnToHub}
              className="!w-full sm:!w-auto h-10 px-5 text-xs font-bold rounded-xl justify-center"
            >
              Return to Hub
            </Button>
            <Button
              variant="glow"
              onClick={onOfferRematch}
              className="flex-1 h-10 px-5 text-xs font-bold uppercase tracking-wider rounded-xl justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rematch</span>
            </Button>
          </div>
        )}

        {/* Lightweight Post-Match Report Footer (Ranked Only) */}
        {summary.mode === 'ranked' && summary.matchId && (
          <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.06] flex flex-col gap-2">
            {alreadyReported ? (
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>Match reported for review</span>
              </div>
            ) : reportOpen ? (
              <div className="rounded-xl p-3 bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.08] flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {REPORT_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedReason(reason)}
                      className={clsx(
                        'px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-colors cursor-pointer',
                        selectedReason === reason
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                          : 'bg-white/60 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300'
                      )}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                {reportError && (
                  <p className="text-[11px] font-mono text-red-500">{reportError}</p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen(false);
                      setReportError(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-mono text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={reportSubmitting}
                    onClick={handleSubmitReport}
                    className="px-3 py-1 rounded-lg text-[11px] font-mono font-bold bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                  >
                    {reportSubmitting ? 'Sending...' : 'Submit Report'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
                >
                  <Flag className="w-3 h-3" />
                  <span>Report Suspicious Solve</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
