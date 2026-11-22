import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { clsx } from 'clsx';

interface AlgPracticeTimerProps {
  lessonId: string;
  className?: string;
}

interface AlgDrillData {
  bestTime: number | null;
  recentTimes: number[];
  reps: number;
}

const STORAGE_KEY = 'cubora_alg_drills';

function getStoredStats(lessonId: string): AlgDrillData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTime: null, recentTimes: [], reps: 0 };
    const parsed = JSON.parse(raw);
    const item = parsed[lessonId];
    if (item && Array.isArray(item.recentTimes)) {
      return {
        bestTime: typeof item.bestTime === 'number' ? item.bestTime : null,
        recentTimes: item.recentTimes,
        reps: typeof item.reps === 'number' ? item.reps : item.recentTimes.length
      };
    }
  } catch (err) {
    console.error('Failed to load alg drill stats:', err);
  }
  return { bestTime: null, recentTimes: [], reps: 0 };
}

function saveStoredStats(lessonId: string, data: AlgDrillData) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[lessonId] = data;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.error('Failed to save alg drill stats:', err);
  }
}

function formatTime(ms: number): string {
  if (ms <= 0) return '0.00s';
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(2)}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const remSeconds = (totalSeconds % 60).toFixed(2).padStart(5, '0');
  return `${minutes}:${remSeconds}`;
}

export function AlgPracticeTimer({ lessonId, className }: AlgPracticeTimerProps) {
  const [timerState, setTimerState] = useState<'idle' | 'holding' | 'ready' | 'running' | 'stopped'>('idle');
  const [time, setTime] = useState<number>(0);
  const [stats, setStats] = useState<AlgDrillData>(() => getStoredStats(lessonId));

  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerStateRef = useRef(timerState);
  timerStateRef.current = timerState;

  // Reload stats & reset live timer display cleanly whenever lessonId switches
  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    setTimerState('idle');
    setTime(0);
    setStats(getStoredStats(lessonId));
  }, [lessonId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    };
  }, []);

  const recordTime = useCallback((finalMs: number) => {
    setStats(prev => {
      const nextRecent = [finalMs, ...prev.recentTimes].slice(0, 10);
      const nextBest = prev.bestTime === null ? finalMs : Math.min(prev.bestTime, finalMs);
      const nextData: AlgDrillData = {
        bestTime: nextBest,
        recentTimes: nextRecent,
        reps: prev.reps + 1
      };
      saveStoredStats(lessonId, nextData);
      return nextData;
    });
  }, [lessonId]);

  const startTimer = useCallback(() => {
    setTimerState('running');
    const start = performance.now();
    startTimeRef.current = start;
    setTime(0);

    const update = () => {
      setTime(performance.now() - start);
      rafRef.current = requestAnimationFrame(update);
    };
    rafRef.current = requestAnimationFrame(update);
  }, []);

  const stopTimer = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const finalMs = Math.max(0, performance.now() - startTimeRef.current);
    setTime(finalMs);
    setTimerState('stopped');
    recordTime(finalMs);
  }, [recordTime]);

  const handleStartHold = useCallback(() => {
    if (timerStateRef.current === 'running') {
      stopTimer();
      return;
    }

    if (timerStateRef.current === 'idle' || timerStateRef.current === 'stopped') {
      setTimerState('holding');
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = setTimeout(() => {
        setTimerState('ready');
      }, 200);
    }
  }, [stopTimer]);

  const handleReleaseHold = useCallback(() => {
    if (timerStateRef.current === 'holding') {
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      setTimerState('idle');
    } else if (timerStateRef.current === 'ready') {
      startTimer();
    }
  }, [startTimer]);

  // Keyboard Guardrails: Spacebar hold-to-ready, any-key stop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target instanceof HTMLInputElement || 
        target instanceof HTMLTextAreaElement || 
        target?.isContentEditable
      ) {
        return;
      }

      if (timerStateRef.current === 'running') {
        e.preventDefault();
        e.stopPropagation();
        stopTimer();
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        handleStartHold();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target instanceof HTMLInputElement || 
        target instanceof HTMLTextAreaElement || 
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        handleReleaseHold();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
    };
  }, [handleStartHold, handleReleaseHold, stopTimer]);

  // Touch / Pointer handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    handleStartHold();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    handleReleaseHold();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (timerStateRef.current === 'holding') {
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      setTimerState('idle');
    }
  };

  const handleResetStats = (e: React.MouseEvent) => {
    e.stopPropagation();
    const emptyData: AlgDrillData = { bestTime: null, recentTimes: [], reps: 0 };
    saveStoredStats(lessonId, emptyData);
    setStats(emptyData);
    if (timerState !== 'running') {
      setTime(0);
      setTimerState('idle');
    }
  };

  // Ao5 (or Session Mean when < 5 reps)
  const ao5 = useMemo(() => {
    if (stats.recentTimes.length < 5) return null;
    const last5 = stats.recentTimes.slice(0, 5);
    const sorted = [...last5].sort((a, b) => a - b);
    return (sorted[1] + sorted[2] + sorted[3]) / 3;
  }, [stats.recentTimes]);

  const sessionMean = useMemo(() => {
    if (stats.recentTimes.length === 0) return null;
    const sum = stats.recentTimes.reduce((acc, t) => acc + t, 0);
    return sum / stats.recentTimes.length;
  }, [stats.recentTimes]);

  const averageDisplay = useMemo(() => {
    if (ao5 !== null) return formatTime(ao5);
    if (sessionMean !== null) return formatTime(sessionMean);
    return '--';
  }, [ao5, sessionMean]);

  // Status Hint Text
  const statusHint = useMemo(() => {
    switch (timerState) {
      case 'idle':
        return 'Hold Space or Tap & Hold';
      case 'holding':
        return 'Hold for ready...';
      case 'ready':
        return 'READY! Release to Start';
      case 'running':
        return 'STOP: Tap or press Space';
      case 'stopped':
        return 'Tap & Hold to Drill Again';
    }
  }, [timerState]);

  return (
    <div className={clsx("w-full h-[52px] sm:h-[56px] px-2.5 py-1.5 rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 select-none", className)}>
      
      {/* Left Zone: Interactive Timer Pad */}
      <div
        role="button"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={clsx(
          "flex-1 h-full rounded-lg px-2.5 py-1 flex flex-col justify-center cursor-pointer transition-all duration-150 select-none touch-none text-left outline-none border",
          timerState === 'idle' && "bg-white/70 hover:bg-white dark:bg-black/20 dark:hover:bg-black/40 border-slate-200/60 dark:border-white/5 text-slate-800 dark:text-white",
          timerState === 'holding' && "bg-amber-500/15 border-amber-500/40 text-amber-500 scale-[0.99]",
          timerState === 'ready' && "bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400 scale-[1.01] shadow-[0_0_12px_rgba(16,185,129,0.25)]",
          timerState === 'running' && "bg-primary/10 border-primary text-primary shadow-[0_0_12px_var(--btn-glow-shadow)]",
          timerState === 'stopped' && "bg-white/70 hover:bg-white dark:bg-black/20 dark:hover:bg-black/40 border-slate-200/60 dark:border-white/5 text-slate-900 dark:text-white"
        )}
      >
        <div className="flex flex-col gap-0.5 justify-center">
          <div className={clsx(
            "font-mono tabular-nums text-lg font-bold tracking-tight leading-none",
            timerState === 'ready' && "text-emerald-600 dark:text-emerald-400",
            timerState === 'holding' && "text-amber-500",
            timerState === 'running' && "text-primary",
            (timerState === 'idle' || timerState === 'stopped') && "text-slate-900 dark:text-white"
          )}>
            {formatTime(time)}
          </div>
          <span className={clsx(
            "text-[10px] font-semibold leading-none truncate",
            timerState === 'ready' && "text-emerald-600 dark:text-emerald-400 font-bold",
            timerState === 'holding' && "text-amber-500 font-bold",
            timerState === 'running' && "text-primary font-bold animate-pulse",
            (timerState === 'idle' || timerState === 'stopped') && "text-slate-500 dark:text-gray-400"
          )}>
            {statusHint}
          </span>
        </div>
      </div>

      {/* Right Zone: Micro Stats + Reset Button */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 pr-1">
        {/* Best (PB) */}
        <div className="flex flex-col items-end leading-none">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 flex items-center gap-0.5">
            <Trophy className="w-2.5 h-2.5 text-yellow-500 shrink-0" />
            <span>Best</span>
          </span>
          <span className="font-mono text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white mt-0.5">
            {stats.bestTime !== null ? formatTime(stats.bestTime) : '--'}
          </span>
        </div>

        {/* Divider */}
        <div className="h-5 w-px bg-slate-200 dark:bg-white/10" />

        {/* Ao5 / Avg */}
        <div className="flex flex-col items-end leading-none">
          <span className="text-[9px] font-mono font-bold text-slate-500 dark:text-gray-400">
            {stats.recentTimes.length >= 5 ? 'Ao5' : 'Avg'}
          </span>
          <span className="font-mono text-[11px] sm:text-xs font-bold text-slate-700 dark:text-gray-300 mt-0.5">
            {averageDisplay}
          </span>
        </div>

        {/* Divider */}
        <div className="h-5 w-px bg-slate-200 dark:bg-white/10" />

        {/* Reps */}
        <div className="flex flex-col items-end leading-none font-mono">
          <span className="text-[9px] font-bold text-slate-500 dark:text-gray-400">
            Reps
          </span>
          <span className="text-[11px] sm:text-xs font-bold text-primary mt-0.5">
            {stats.reps}
          </span>
        </div>

        {/* Reset Button */}
        <button
          type="button"
          onClick={handleResetStats}
          title="Reset drill stats for this algorithm"
          className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-500 dark:text-gray-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0 ml-0.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
}
