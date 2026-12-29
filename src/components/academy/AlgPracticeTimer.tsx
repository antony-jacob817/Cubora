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
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches : false
  );

  const startTimeRef = useRef<number>(0);
  const timeDisplayRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerStateRef = useRef(timerState);
  timerStateRef.current = timerState;

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => setIsTouchDevice(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    setTimerState('idle');
    setTime(0);
    setStats(getStoredStats(lessonId));
  }, [lessonId]);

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
    if (timeDisplayRef.current) {
      timeDisplayRef.current.textContent = '0.00s';
    }

    const update = () => {
      if (timeDisplayRef.current) {
        // Zero-re-render 60Hz update directly on DOM ref
        timeDisplayRef.current.textContent = formatTime(performance.now() - start);
      }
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

  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;

      const isSpace = e.code === 'Space' || e.key === ' ';
      if (isSpace) {
        // Always block page scroll & default button click BEFORE any early returns
        e.preventDefault();
        e.stopPropagation();

        if (e.repeat) return;
        if (document.activeElement instanceof HTMLButtonElement) {
          document.activeElement.blur();
        }
      }

      if (timerStateRef.current === 'running') {
        e.preventDefault();
        e.stopPropagation();
        stopTimer();
        return;
      }

      if (isSpace) {
        handleStartHold();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (isEditable(e.target)) return;
      e.preventDefault();
      e.stopPropagation();

      handleReleaseHold();
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true, passive: false });
    window.addEventListener('keyup', handleKeyUp, { capture: true, passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
    };
  }, [handleStartHold, handleReleaseHold, stopTimer]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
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

  const statusHint = useMemo(() => {
    switch (timerState) {
      case 'idle':
        return isTouchDevice ? 'Tap & Hold to Time' : 'Hold Space to Time';
      case 'holding':
        return 'Hold...';
      case 'ready':
        return 'Ready — Release';
      case 'running':
        return isTouchDevice ? 'Tap to Stop' : 'Press Any Key';
      case 'stopped':
        return isTouchDevice ? 'Tap & Hold Again' : 'Hold Space Again';
    }
  }, [timerState, isTouchDevice]);

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      className={clsx(
        'w-full min-h-[54px] px-3.5 py-2 rounded-2xl border flex items-center justify-between gap-3 shrink-0 cursor-pointer select-none touch-none transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary',
        (timerState === 'idle' || timerState === 'stopped') &&
          'bg-slate-100/80 dark:bg-white/5 border-slate-200/80 dark:border-white/10 hover:bg-slate-200/60 dark:hover:bg-white/[0.08]',
        timerState === 'holding' &&
          'bg-amber-500/15 border-amber-500/45',
        timerState === 'ready' &&
          'bg-emerald-500/15 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.28),inset_0_0_14px_rgba(16,185,129,0.16)]',
        timerState === 'running' &&
          'theme-tint-bg border-primary shadow-[0_0_8px_var(--btn-glow-shadow),inset_0_0_14px_var(--accent-glow-intense)]',
        className
      )}
    >
      {/* Left Zone: Readout + Dynamic Hint (no nested box) */}
      <div className="flex flex-col gap-0.5 min-w-0">
        <div
          ref={timeDisplayRef}
          className={clsx(
            'font-mono tabular-nums text-lg sm:text-xl font-bold tracking-tight leading-none',
            timerState === 'ready' && 'text-emerald-600 dark:text-emerald-400',
            timerState === 'holding' && 'text-amber-600 dark:text-amber-400',
            timerState === 'running' && 'text-primary',
            (timerState === 'idle' || timerState === 'stopped') && 'text-slate-900 dark:text-white'
          )}
        >
          {formatTime(time)}
        </div>
        <span
          className={clsx(
            'text-[10px] font-medium leading-none truncate',
            timerState === 'ready' && 'text-emerald-600 dark:text-emerald-400 font-semibold',
            timerState === 'holding' && 'text-amber-600 dark:text-amber-400 font-semibold',
            timerState === 'running' && 'text-primary font-semibold animate-pulse',
            (timerState === 'idle' || timerState === 'stopped') && 'text-slate-500 dark:text-gray-400'
          )}
        >
          {statusHint}
        </span>
      </div>

      {/* Right Zone: Micro Stats + Reset */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex flex-col items-end leading-none">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 flex items-center gap-0.5">
            <Trophy className="w-2.5 h-2.5 shrink-0" />
            <span>Best</span>
          </span>
          <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-white mt-0.5">
            {stats.bestTime !== null ? formatTime(stats.bestTime) : '--'}
          </span>
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-white/10" />

        <div className="flex flex-col items-end leading-none">
          <span className="text-[9px] font-mono font-semibold text-slate-500 dark:text-gray-400">
            {stats.recentTimes.length >= 5 ? 'Ao5' : 'Avg'}
          </span>
          <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-gray-300 mt-0.5">
            {averageDisplay}
          </span>
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-white/10" />

        <div className="flex flex-col items-end leading-none font-mono">
          <span className="text-[9px] font-semibold text-slate-500 dark:text-gray-400">
            Reps
          </span>
          <span className="text-[11px] font-bold text-slate-900 dark:text-white mt-0.5">
            {stats.reps}
          </span>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={handleResetStats}
          title="Reset drill stats for this algorithm"
          className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-500 dark:text-gray-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
