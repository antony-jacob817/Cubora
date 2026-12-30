import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Flag, Volume2, VolumeX, CheckCircle2,
  ArrowRight, Clock, WifiOff, Bot, HelpCircle, X
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { WcaVerifiedBadge } from '@/components/ui/WcaVerifiedBadge';
import { useDeviceProfile } from '@/hooks/useDeviceProfile';
import { openHowToUseGuide } from '@/data/howToUseGuide';
import { formatTime } from '@/utils/cubing';
import { clsx } from 'clsx';
import {
  formatFormatLabel,
  normalizeId,
  type LivePlayerStatus,
  type PenaltyCode,
  type RoomState
} from '@/services/multiplayerSocket';

interface LiveRaceArenaProps {
  room: RoomState;
  currentUserId: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  reconnectingSec: number | null;
  onScrambleReady: (roundNumber: number) => void;
  onEmitStatus: (status: LivePlayerStatus) => void;
  onFocusLoss?: () => void;
  onSubmitRound: (roundNumber: number, timeMs: number, penalty: PenaltyCode) => void;
  onNextRoundReady: (roundNumber: number) => void;
  onForfeit: () => void;
}

type LocalTimerPhase = 'IDLE' | 'HOLDING' | 'READY' | 'RUNNING' | 'STOPPED';

type DisplayPlayerStatus = LivePlayerStatus | 'ready';

const STATUS_META: Record<DisplayPlayerStatus, { label: string; className: string; liveDot?: boolean }> = {
  scrambling: {
    label: 'Scrambling',
    className: 'bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-gray-300 border-slate-300/70 dark:border-white/15'
  },
  ready: {
    label: 'Ready',
    className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
  },
  inspecting: {
    label: 'Inspecting',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
  },
  solving: {
    label: 'Solving...',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
    liveDot: true
  },
  finished: {
    label: 'Finished',
    className: 'theme-tint-bg theme-tint-border text-slate-900 dark:text-white'
  }
};

// Matches PracticeSession / useTimer.ts hold-to-arm delay (300ms)
const HOLD_TO_ARM_MS = 300;

function formatRoundTime(timeMs: number, penalty: PenaltyCode): string {
  if (penalty === 'DNF') return 'DNF';
  const eff = penalty === '+2' ? timeMs + 2000 : timeMs;
  return `${formatTime(eff)}${penalty === '+2' ? '+' : ''}`;
}

export function LiveRaceArena({
  room,
  currentUserId,
  soundEnabled,
  onToggleSound,
  reconnectingSec,
  onScrambleReady,
  onEmitStatus,
  onSubmitRound,
  onNextRoundReady,
  onForfeit
}: LiveRaceArenaProps) {
  const myId = normalizeId(currentUserId);
  const me = room.players.find((p) => normalizeId(p.userId) === myId) || room.players[0];
  const opp = room.players.find((p) => normalizeId(p.playerId) !== normalizeId(me?.playerId)) || null;

  const device = useDeviceProfile();
  const isTouchDevice = device.hasTouch;
  const [hintDismissed, setHintDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cubora_hint_dismissed_multiplayer') === 'true';
    } catch {
      return false;
    }
  });

  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [localPhase, setLocalPhase] = useState<LocalTimerPhase>('IDLE');
  const [myStatus, setMyStatus] = useState<LivePlayerStatus>('scrambling');
  const [isRunning, setIsRunning] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submittedTimeMs, setSubmittedTimeMs] = useState<number | null>(null);
  const [pendingPenalty, setPendingPenalty] = useState<PenaltyCode>('NONE');
  const [inspectionPenalty, setInspectionPenalty] = useState<PenaltyCode>('NONE');

  // Direct DOM refs for locked 60 FPS zero-re-render digits
  const timerDisplayRef = useRef<HTMLDivElement>(null);
  const scrambleCountdownRef = useRef<HTMLSpanElement>(null);

  const localPhaseRef = useRef<LocalTimerPhase>('IDLE');
  const submittedRoundRef = useRef<number>(0);
  const roundNumberRef = useRef<number>(room.currentRound);
  const roomPhaseRef = useRef(room.phase);
  const inspectionPenaltyRef = useRef<PenaltyCode>('NONE');
  const solveStartPerfRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoldingRef = useRef<boolean>(false);

  // Forced WCA 15s inspection refs
  const inspectionStartedAtRef = useRef<number | null>(null);
  const eightSecPlayedRef = useRef<boolean>(false);
  const twelveSecPlayedRef = useRef<boolean>(false);
  const audio8Ref = useRef<HTMLAudioElement | null>(null);
  const audio12Ref = useRef<HTMLAudioElement | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  roomPhaseRef.current = room.phase;
  roundNumberRef.current = room.currentRound;

  const setPhaseSync = useCallback((next: LocalTimerPhase) => {
    localPhaseRef.current = next;
    setLocalPhase(next);
  }, []);

  const setInspectionPenaltySync = useCallback((next: PenaltyCode) => {
    if (inspectionPenaltyRef.current !== next) {
      inspectionPenaltyRef.current = next;
      setInspectionPenalty(next);
    }
  }, []);

  useEffect(() => {
    const a8 = new Audio('/8s.m4a');
    a8.preload = 'auto';
    audio8Ref.current = a8;
    const a12 = new Audio('/12s.m4a');
    a12.preload = 'auto';
    audio12Ref.current = a12;
  }, []);

  const stopLoops = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
  }, []);

  // Reset round state cleanly ONLY when entering a fresh round's scrambling phase
  useEffect(() => {
    if (room.phase === 'scrambling') {
      stopLoops();
      isHoldingRef.current = false;
      eightSecPlayedRef.current = false;
      twelveSecPlayedRef.current = false;
      inspectionStartedAtRef.current = null;
      setPhaseSync('IDLE');
      setMyStatus('scrambling');
      setIsRunning(false);
      setHasSubmitted(false);
      setSubmittedTimeMs(null);
      setPendingPenalty('NONE');
      setInspectionPenaltySync('NONE');
      setConfirmForfeit(false);
      if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent = '0.00';
      }
    }
  }, [room.phase, room.currentRound, stopLoops, setPhaseSync, setInspectionPenaltySync]);

  // Clear stuck hold if window loses focus before solve starts
  useEffect(() => {
    const handleBlur = () => {
      isHoldingRef.current = false;
      if (localPhaseRef.current === 'HOLDING' || localPhaseRef.current === 'READY') {
        if (holdTimeoutRef.current) {
          clearTimeout(holdTimeoutRef.current);
          holdTimeoutRef.current = null;
        }
        setPhaseSync('IDLE');
      }
    };
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [setPhaseSync]);

  // Submit helper strictly guarded per roundNumber
  const commitSubmission = useCallback(
    (roundNum: number, rawMs: number, penalty: PenaltyCode) => {
      if (submittedRoundRef.current === roundNum) return;
      submittedRoundRef.current = roundNum;
      const safeMs = penalty === 'DNF' ? 0 : Math.max(0, Math.round(rawMs));
      setHasSubmitted(true);
      setIsRunning(false);
      setMyStatus('finished');
      setSubmittedTimeMs(safeMs);
      setPendingPenalty(penalty);
      setPhaseSync('STOPPED');
      if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent = formatRoundTime(safeMs, penalty);
      }
      onSubmitRound(roundNum, safeMs, penalty);
    },
    [onSubmitRound, setPhaseSync]
  );

  // Common server-timed scramble countdown (direct DOM ref)
  useEffect(() => {
    if (room.phase !== 'scrambling' || !room.scrambleEndsAt) return;
    const endAt = room.scrambleEndsAt;
    const updateScrambleClock = () => {
      const remSec = Math.max(0, (endAt - Date.now()) / 1000);
      if (scrambleCountdownRef.current) {
        scrambleCountdownRef.current.textContent = `${remSec.toFixed(1)}s`;
      }
      if (remSec > 0 && roomPhaseRef.current === 'scrambling') {
        rafRef.current = requestAnimationFrame(updateScrambleClock);
      }
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(updateScrambleClock);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [room.phase, room.scrambleEndsAt, room.currentRound]);

  // Forced synchronized WCA 15s inspection countdown (direct DOM ref + voice cues)
  useEffect(() => {
    const activeInspection =
      (room.phase === 'inspection' || room.phase === 'racing') &&
      room.inspectionStartedAt &&
      localPhaseRef.current !== 'RUNNING' &&
      submittedRoundRef.current !== room.currentRound;

    if (!activeInspection || !room.inspectionStartedAt) return;

    inspectionStartedAtRef.current = room.inspectionStartedAt;
    const startAt = room.inspectionStartedAt;
    const roundNum = room.currentRound;

    const tickInspection = () => {
      if (localPhaseRef.current === 'RUNNING' || submittedRoundRef.current === roundNum) return;
      const elapsedSec = Math.max(0, (Date.now() - startAt) / 1000);

      if (soundEnabledRef.current) {
        if (elapsedSec >= 8 && !eightSecPlayedRef.current) {
          eightSecPlayedRef.current = true;
          audio8Ref.current?.play().catch(() => {});
        }
        if (elapsedSec >= 12 && !twelveSecPlayedRef.current) {
          twelveSecPlayedRef.current = true;
          audio12Ref.current?.play().catch(() => {});
        }
      }

      if (elapsedSec >= 17) {
        setInspectionPenaltySync('DNF');
        commitSubmission(roundNum, 0, 'DNF');
        return;
      }

      if (elapsedSec >= 15) {
        setInspectionPenaltySync('+2');
        if (timerDisplayRef.current) timerDisplayRef.current.textContent = '+2';
      } else {
        setInspectionPenaltySync('NONE');
        if (timerDisplayRef.current) {
          timerDisplayRef.current.textContent = String(Math.ceil(15 - elapsedSec));
        }
      }

      rafRef.current = requestAnimationFrame(tickInspection);
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tickInspection);

    return () => {
      if (localPhaseRef.current !== 'RUNNING' && rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [room.phase, room.inspectionStartedAt, room.currentRound, commitSubmission, setInspectionPenaltySync]);

  // 60 FPS solve timer loop (direct DOM ref mutation)
  const startSolveLoop = useCallback(() => {
    solveStartPerfRef.current = performance.now();
    const tick = () => {
      const elapsedMs = performance.now() - solveStartPerfRef.current;
      if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent = formatTime(elapsedMs);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const canArmNow = useCallback(() => {
    const p = roomPhaseRef.current;
    return (p === 'inspection' || p === 'racing') && submittedRoundRef.current !== roundNumberRef.current;
  }, []);

  const triggerPressStart = useCallback(() => {
    if (isHoldingRef.current) return;
    const phase = localPhaseRef.current;

    if (phase === 'RUNNING') {
      isHoldingRef.current = true;
      const elapsedMs = performance.now() - solveStartPerfRef.current;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      commitSubmission(roundNumberRef.current, elapsedMs, inspectionPenaltyRef.current);
      return;
    }

    if (!canArmNow() || phase !== 'IDLE') return;
    isHoldingRef.current = true;
    setPhaseSync('HOLDING');
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = setTimeout(() => {
      if (isHoldingRef.current && localPhaseRef.current === 'HOLDING') {
        setPhaseSync('READY');
      }
    }, HOLD_TO_ARM_MS);
  }, [canArmNow, commitSubmission, setPhaseSync]);

  const triggerPressEnd = useCallback(() => {
    const wasHolding = isHoldingRef.current;
    isHoldingRef.current = false;
    if (!wasHolding) return;

    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }

    if (localPhaseRef.current === 'HOLDING') {
      setPhaseSync('IDLE');
    } else if (localPhaseRef.current === 'READY') {
      if (inspectionStartedAtRef.current) {
        const inspElapsed = Date.now() - inspectionStartedAtRef.current;
        if (inspElapsed >= 17000) {
          setInspectionPenaltySync('DNF');
          commitSubmission(roundNumberRef.current, 0, 'DNF');
          return;
        }
        setInspectionPenaltySync(inspElapsed >= 15000 ? '+2' : 'NONE');
      }
      setPhaseSync('RUNNING');
      setIsRunning(true);
      setMyStatus('solving');
      onEmitStatus('solving');
      startSolveLoop();
    }
  }, [commitSubmission, onEmitStatus, setInspectionPenaltySync, setPhaseSync, startSolveLoop]);

  // Practice-style Spacebar listener (desktop & external keyboard on tablet)
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (document.body.dataset.guideOpen === 'true') return;
      if (isEditable(e.target)) return;

      // Always block page scroll & default button click BEFORE any early returns
      e.preventDefault();

      if (e.repeat) return;
      if (document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }

      triggerPressStart();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (document.body.dataset.guideOpen === 'true') return;
      if (isEditable(e.target)) return;
      e.preventDefault();

      triggerPressEnd();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerPressStart, triggerPressEnd]);

  // Cleanup RAF & timeouts on unmount
  useEffect(() => {
    return () => stopLoops();
  }, [stopLoops]);

  // Auto-hide mobile radial menu FAB while inspecting or actively solving
  useEffect(() => {
    const active = Boolean(
      isRunning ||
        room.phase === 'inspection' ||
        (room.phase === 'racing' && !hasSubmitted)
    );
    window.dispatchEvent(new CustomEvent('cubora_timer_active', { detail: { active } }));
    return () => {
      window.dispatchEvent(new CustomEvent('cubora_timer_active', { detail: { active: false } }));
    };
  }, [isRunning, room.phase, hasSubmitted]);

  // Touch-only single spacious timer pad handlers (mouse clicks completely blocked on desktop)
  const handleTouchPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouchDevice || e.pointerType !== 'touch') return;
    if (document.body.dataset.guideOpen === 'true') return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    triggerPressStart();
  };

  const handleTouchPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouchDevice || e.pointerType !== 'touch') return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    triggerPressEnd();
  };

  const isScrambling = room.phase === 'scrambling';
  const isRoundComplete = room.phase === 'round_complete';
  const latestRound = room.roundHistory[room.roundHistory.length - 1] || null;
  const latestMyResult = latestRound?.results.find((r) => normalizeId(r.playerId) === normalizeId(me?.playerId)) || null;
  const latestOppResult = opp ? latestRound?.results.find((r) => normalizeId(r.playerId) === normalizeId(opp.playerId)) || null : null;

  // Explicit priority order for local "You" badge so shared phase never masks an active solve
  const resolvedMyStatus: DisplayPlayerStatus =
    hasSubmitted || isRoundComplete
      ? 'finished'
      : isRunning
        ? 'solving'
        : room.phase === 'inspection'
          ? 'inspecting'
          : room.phase === 'scrambling'
            ? me?.scrambleReady
              ? 'ready'
              : 'scrambling'
            : room.phase === 'racing'
              ? 'inspecting'
              : myStatus;

  const myStatusMeta = STATUS_META[resolvedMyStatus];
  const oppStatusMeta = STATUS_META[opp?.status || 'scrambling'];

  const stageHintText = hasSubmitted
    ? opp?.status === 'finished'
      ? 'Finalizing round result...'
      : `Solve submitted — waiting for ${opp?.username || 'opponent'}...`
    : localPhase === 'RUNNING'
      ? isTouchDevice
        ? 'Tap anywhere to stop'
        : 'Press Spacebar to stop'
      : localPhase === 'READY'
        ? 'Release to start'
        : localPhase === 'HOLDING'
          ? 'Keep holding...'
          : isTouchDevice
            ? 'Touch & hold to start'
            : 'Hold Spacebar to start';

  return (
    <div className="w-full max-w-6xl mx-auto h-[calc(100dvh-3.5rem)] mobile-landscape:h-[calc(100dvh-2.75rem)] lg:h-[calc(100dvh-5.5rem)] flex flex-col gap-2.5 sm:gap-3 overflow-hidden">
      {/* Reconnect Banner */}
      {reconnectingSec !== null && (
        <div className="shrink-0 rounded-2xl px-3.5 py-2 bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-mono font-bold flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Opponent disconnected — waiting up to {reconnectingSec}s to reconnect...</span>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col mobile-landscape:grid mobile-landscape:grid-cols-12 gap-2.5 sm:gap-3">
        {/* LEFT / PRIMARY ARENA */}
        <div className="mobile-landscape:col-span-8 flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-3">
          {/* Top Match Strip (mandatory WCA 15s inspection, no toggle) */}
          <div className="shrink-0 glass-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 mobile-landscape:hidden">
            <div className="flex items-center gap-2 min-w-0">
              <Badge
                variant="outline"
                className="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase theme-tint-bg theme-tint-border text-slate-800 dark:text-white shrink-0"
              >
                R{room.currentRound} • {formatFormatLabel(room.format)}
              </Badge>
              <div className="hidden sm:flex items-center gap-2 font-mono font-black text-sm text-slate-900 dark:text-white">
                <span>YOU</span>
                <span className="text-primary tabular-nums">{me?.roundsWon ?? 0}</span>
                <span className="text-slate-400">—</span>
                <span className="text-red-500 tabular-nums">{opp?.roundsWon ?? 0}</span>
                <span className="truncate max-w-[140px]">{opp?.username || 'Opponent'}</span>
              </div>
              <div className="sm:hidden font-mono font-black text-sm text-slate-900 dark:text-white tabular-nums">
                <span className="text-primary">{me?.roundsWon ?? 0}</span>
                <span className="text-slate-400 mx-1">—</span>
                <span className="text-red-500">{opp?.roundsWon ?? 0}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Badge
                variant="outline"
                className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-mono uppercase bg-amber-500/12 border-amber-500/25 text-amber-700 dark:text-amber-300"
              >
                WCA 15s Forced
              </Badge>
              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Mute voice cues' : 'Enable voice cues'}
                className="w-8 h-8 rounded-xl border bg-slate-100/80 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 flex items-center justify-center cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              {confirmForfeit ? (
                <div className="flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onForfeit}
                    className="!w-auto h-8 px-2.5 text-[10px] font-bold bg-red-500/15 border-red-500/30 text-red-600 dark:text-red-400 rounded-xl"
                  >
                    Confirm
                  </Button>
                  <button
                    type="button"
                    onClick={() => setConfirmForfeit(false)}
                    className="h-8 px-2 text-[10px] font-mono text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmForfeit(true)}
                  className="h-8 px-2.5 rounded-xl border bg-slate-100/80 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 hover:text-red-500 hover:border-red-500/30 flex items-center gap-1 text-[10px] font-mono font-bold cursor-pointer"
                >
                  <Flag className="w-3 h-3" />
                  <span className="hidden sm:inline">Forfeit</span>
                </button>
              )}
            </div>
          </div>

          {/* Shared Scramble Bar */}
          <div className="shrink-0 glass-panel rounded-2xl px-4 py-2.5 sm:py-3 text-center">
            <div className="text-[9px] font-mono font-bold uppercase tracking-widest text-slate-500 dark:text-gray-400 mb-1">
              Shared Scramble • Round {room.currentRound}
            </div>
            <p className="font-mono font-bold text-sm sm:text-lg lg:text-xl text-slate-900 dark:text-white tracking-wide break-words select-all leading-snug">
              {room.scramble}
            </p>
          </div>

          {/* Dual Competitor Status Strip */}
          <div className="shrink-0 grid grid-cols-2 gap-2.5 mobile-landscape:hidden">
            <div className="glass-panel rounded-2xl px-3 py-2 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  src={me?.avatar}
                  name={me?.username || 'You'}
                  alt="You"
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/15 shrink-0"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1 min-w-0">
                  <span className="truncate">You</span>
                  <WcaVerifiedBadge wcaId={me?.wcaId} wcaVerified={me?.wcaVerified} wcaStats={me?.wcaStats} compact />
                </span>
              </div>
              <span className={clsx('inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border shrink-0', myStatusMeta.className)}>
                {myStatusMeta.liveDot && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                )}
                {myStatusMeta.label}
              </span>
            </div>

            <div className="glass-panel rounded-2xl px-3 py-2 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  src={opp?.avatar}
                  name={opp?.username || 'Opponent'}
                  alt={opp?.username || 'Opponent'}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/15 shrink-0"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1 min-w-0">
                  {opp?.isBot && <Bot className="w-3 h-3 text-primary shrink-0" />}
                  <span className="truncate">{opp?.username || 'Opponent'}</span>
                  <WcaVerifiedBadge wcaId={opp?.wcaId} wcaVerified={opp?.wcaVerified} wcaStats={opp?.wcaStats} compact />
                </span>
              </div>
              <span className={clsx('inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border shrink-0', oppStatusMeta.className)}>
                {oppStatusMeta.liveDot && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                )}
                {oppStatusMeta.label}
              </span>
            </div>
          </div>

          {/* Interactive Stage: Locked Scramble Countdown / Forced 15s Inspection / Practice-Style 60 FPS Timer */}
          <div
            onPointerDown={handleTouchPointerDown}
            onPointerUp={handleTouchPointerUp}
            onPointerCancel={handleTouchPointerUp}
            className={clsx(
              'flex-1 min-h-[220px] mobile-landscape:min-h-0 glass-panel rounded-3xl relative flex flex-col items-center justify-center p-4 sm:p-6 touch-none select-none transition-[border-color,background-color] duration-150',
              localPhase === 'HOLDING' && 'border-amber-500/60',
              localPhase === 'READY' && 'border-emerald-500/70 bg-emerald-500/[0.04]',
              localPhase === 'RUNNING' && 'theme-tint-border',
              hasSubmitted && !isRoundComplete && 'border-emerald-500/40'
            )}
          >
            {isScrambling ? (
              <div className="flex flex-col items-center text-center gap-3.5 max-w-sm">
                <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-primary">
                  Synchronized Scramble Phase
                </div>
                <div className="font-display font-black text-5xl sm:text-6xl mobile-landscape:text-4xl font-mono text-slate-900 dark:text-white tabular-nums leading-none">
                  <span ref={scrambleCountdownRef}>15.0s</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-gray-400 leading-relaxed">
                  Scramble your cube now. WCA 15s inspection starts automatically when both players click Ready or the countdown finishes.
                </p>
                <Button
                  variant={me?.scrambleReady ? 'secondary' : 'glow'}
                  onClick={() => onScrambleReady(room.currentRound)}
                  disabled={me?.scrambleReady}
                  className="!w-full sm:!w-auto h-10 px-6 text-xs font-bold uppercase tracking-wider rounded-xl gap-2 justify-center"
                >
                  {me?.scrambleReady ? (
                    <>
                      <Clock className="w-4 h-4" />
                      <span>Waiting for Opponent...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Scramble Ready</span>
                    </>
                  )}
                </Button>
                {!hintDismissed && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-gray-400"
                  >
                    <span>
                      {device.inputMode === 'touch' ? 'Touch & hold pad to arm' : 'Hold Spacebar to arm'}
                    </span>
                    <span className="opacity-50">•</span>
                    <button
                      type="button"
                      onClick={() => openHowToUseGuide({ tab: 'multiplayer', mode: 'guide' })}
                      className="inline-flex items-center gap-1 text-primary font-semibold hover:opacity-80 cursor-pointer"
                    >
                      <HelpCircle className="w-3 h-3" />
                      <span>Guide</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Dismiss hint"
                      onClick={() => {
                        setHintDismissed(true);
                        try {
                          localStorage.setItem('cubora_hint_dismissed_multiplayer', 'true');
                        } catch {
                          // ignore
                        }
                      }}
                      className="ml-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {!isRoundComplete && (
                  <div className="flex flex-col items-center gap-1 mb-3 text-center">
                    {!hasSubmitted && localPhase === 'IDLE' && (
                      <span
                        className={clsx(
                          'text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border',
                          inspectionPenalty === '+2'
                            ? 'bg-red-500/15 border-red-500/30 text-red-600 dark:text-red-400'
                            : 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-300'
                        )}
                      >
                        WCA Inspection{inspectionPenalty === '+2' ? ' (+2)' : ''}
                      </span>
                    )}
                    <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
                      {stageHintText}
                    </div>
                  </div>
                )}

                <div
                  ref={timerDisplayRef}
                  className={clsx(
                    'font-display font-black tabular-nums tracking-tight leading-none text-[4.5rem] sm:text-[6.5rem] lg:text-[8rem] mobile-landscape:text-[4rem] transition-colors duration-100',
                    localPhase === 'HOLDING' && 'text-amber-500',
                    localPhase === 'READY' && 'text-emerald-500',
                    localPhase === 'RUNNING' && 'text-slate-900 dark:text-white',
                    localPhase === 'STOPPED' && 'text-primary',
                    localPhase === 'IDLE' && (inspectionPenalty === '+2' ? 'text-red-500' : 'text-amber-500')
                  )}
                >
                  0.00
                </div>

                {hasSubmitted && !isRoundComplete && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-gray-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      Locked: {submittedTimeMs !== null ? formatRoundTime(submittedTimeMs, pendingPenalty) : '--'}
                    </span>
                  </div>
                )}

                {isRoundComplete && latestRound && (
                  <div className="mt-4 w-full max-w-md rounded-2xl p-3.5 sm:p-4 bg-slate-50/95 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 flex flex-col items-center gap-2.5 text-center z-10">
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
                        Round {latestRound.roundNumber} Complete
                      </div>
                      <div
                        className={clsx(
                          'font-display font-bold text-base sm:text-lg',
                          normalizeId(latestRound.winnerPlayerId) === normalizeId(me?.playerId)
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : !latestRound.winnerPlayerId
                              ? 'text-slate-700 dark:text-gray-200'
                              : 'text-red-500 dark:text-red-400'
                        )}
                      >
                        {normalizeId(latestRound.winnerPlayerId) === normalizeId(me?.playerId)
                          ? `You won Round ${latestRound.roundNumber}`
                          : !latestRound.winnerPlayerId
                            ? `Round ${latestRound.roundNumber} Tied`
                            : `${opp?.username || 'Opponent'} won Round ${latestRound.roundNumber}`}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-gray-300 tabular-nums">
                        {latestMyResult ? formatRoundTime(latestMyResult.timeMs, latestMyResult.penalty) : '--'}
                        {' vs '}
                        {latestOppResult ? formatRoundTime(latestOppResult.timeMs, latestOppResult.penalty) : '--'}
                      </div>
                    </div>

                    <Button
                      variant="glow"
                      size="sm"
                      onClick={() => onNextRoundReady(room.currentRound)}
                      disabled={me?.nextRoundReady}
                      className="!w-full sm:!w-auto h-9 px-5 text-xs font-bold uppercase tracking-wider rounded-xl gap-1.5 justify-center"
                    >
                      {me?.nextRoundReady ? (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Waiting for Opponent...</span>
                        </>
                      ) : (
                        <>
                          <span>Ready for Next Round</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* MOBILE LANDSCAPE RIGHT RAIL */}
        <aside className="hidden mobile-landscape:flex mobile-landscape:col-span-4 flex-col gap-2.5 min-h-0">
          <div className="glass-panel rounded-2xl p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
              <span>R{room.currentRound} • {room.format.toUpperCase()}</span>
              <button
                type="button"
                onClick={onToggleSound}
                className="p-1 rounded-lg text-slate-500 cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex items-center justify-center gap-3 font-mono font-black text-2xl">
              <span className="text-primary tabular-nums">{me?.roundsWon ?? 0}</span>
              <span className="text-slate-400 text-base">—</span>
              <span className="text-red-500 tabular-nums">{opp?.roundsWon ?? 0}</span>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-bold text-slate-900 dark:text-white truncate">You</span>
                <span className={clsx('px-2 py-0.5 rounded-full text-[9px] font-mono uppercase border', myStatusMeta.className)}>
                  {myStatusMeta.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-bold text-slate-900 dark:text-white truncate">{opp?.username || 'Opponent'}</span>
                <span className={clsx('px-2 py-0.5 rounded-full text-[9px] font-mono uppercase border', oppStatusMeta.className)}>
                  {oppStatusMeta.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 glass-panel rounded-2xl p-3 flex flex-col gap-2 overflow-y-auto">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
              Round Log
            </span>
            {room.roundHistory.length === 0 ? (
              <span className="text-[11px] text-slate-500 dark:text-gray-400">No rounds completed yet.</span>
            ) : (
              room.roundHistory.map((r) => {
                const mr = r.results.find((x) => normalizeId(x.playerId) === normalizeId(me?.playerId));
                const or = opp ? r.results.find((x) => normalizeId(x.playerId) === normalizeId(opp.playerId)) : undefined;
                return (
                  <div key={r.roundNumber} className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-500">R{r.roundNumber}</span>
                    <span className="tabular-nums text-slate-900 dark:text-white">
                      {mr ? formatRoundTime(mr.timeMs, mr.penalty) : '--'} / {or ? formatRoundTime(or.timeMs, or.penalty) : '--'}
                    </span>
                    {normalizeId(r.winnerPlayerId) === normalizeId(me?.playerId) && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                  </div>
                );
              })
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => (confirmForfeit ? onForfeit() : setConfirmForfeit(true))}
            className="w-full h-9 text-[11px] font-bold rounded-xl justify-center text-red-500"
          >
            {confirmForfeit ? 'Tap Again to Forfeit' : 'Forfeit Match'}
          </Button>
        </aside>
      </div>
    </div>
  );
}
