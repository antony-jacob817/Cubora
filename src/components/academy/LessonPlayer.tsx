import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  CheckCircle2, 
  RotateCcw, 
  Timer, 
  Sparkles, 
  Layers, 
  Zap, 
  HandMetal,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { CubeViewer } from '@/components/3d/CubeViewer';
import { AlgPracticeTimer } from './AlgPracticeTimer';
import { useSolvePlayback } from '@/hooks/useSolvePlayback';
import { invertMoves, getOrientationBadge, type Lesson } from '@/data/academy';
import { clsx } from 'clsx';

interface LessonPlayerProps {
  lesson: Lesson;
  courseId?: string;
  isCompleted?: boolean;
  onClose: () => void;
  onToggleComplete?: () => void;
  onComplete?: () => void;
}

export function LessonPlayer({ 
  lesson, 
  courseId,
  isCompleted = false, 
  onClose, 
  onToggleComplete, 
  onComplete 
}: LessonPlayerProps) {
  const isMultiPhase = Boolean(lesson.phases && lesson.phases.length > 0);
  const showAlgTimer = !isMultiPhase && Boolean(lesson.algorithm?.trim());

  const [activePhaseIndex, setActivePhaseIndex] = useState<number>(0);
  const [resetCounter, setResetCounter] = useState<number>(0);

  const [isDesktop, setIsDesktop] = useState<boolean>(() => 
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Prevent background body scrolling when modal is active
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Multi-Phase list
  const phases = useMemo(() => {
    if (lesson.phases && lesson.phases.length > 0) {
      return lesson.phases;
    }
    return [{
      phase: lesson.title,
      explanation: lesson.explanation,
      moves: lesson.algorithm
    }];
  }, [lesson]);

  // Reset active phase if lesson changes
  useEffect(() => {
    setActivePhaseIndex(0);
    setResetCounter(0);
  }, [lesson.id]);

  const currentPhase = phases[activePhaseIndex] || phases[0];
  const currentPhaseMoves = useMemo(() => {
    return currentPhase.moves.split(' ').filter(Boolean);
  }, [currentPhase]);
  const isLongAlg = currentPhaseMoves.length > 12;

  // Compute the starting state for the active phase:
  // masterScramble + all moves from phases [0 .. activePhaseIndex - 1]
  const phaseInitialScramble = useMemo(() => {
    if (isMultiPhase) {
      const masterScrambleMoves = (lesson.initialScramble || '').split(' ').filter(Boolean);
      const priorMoves = phases
        .slice(0, activePhaseIndex)
        .flatMap(p => p.moves.split(' ').filter(Boolean));
      return [...masterScrambleMoves, ...priorMoves];
    }

    // Standalone practice lessons (non-example-solve mode)
    const baseSetup = lesson.initialScramble 
      ? lesson.initialScramble.replace(/^z2\s*/, '')
      : invertMoves(lesson.algorithm);
    const initialScramble = lesson.cubeOrientation === 'yellow-top'
      ? `z2 ${baseSetup}`.trim()
      : baseSetup;
    return initialScramble.split(' ').filter(Boolean);
  }, [isMultiPhase, lesson, phases, activePhaseIndex]);

  // Load ONLY the current phase's moves into playback
  const currentPhaseSteps = useMemo(() => [{
    phase: currentPhase.phase,
    explanation: currentPhase.explanation,
    moves: currentPhase.moves
  }], [currentPhase]);

  const { 
    isPlaying, togglePlay, speed, setSpeed, nextMove, prevMove, reset,
    currentTimelineIndex, totalMoves, action 
  } = useSolvePlayback(currentPhaseSteps);

  const isPhaseFinished = totalMoves > 0 && currentTimelineIndex >= totalMoves - 1;

  // Handlers for phase switching
  const handleJumpPhase = (idx: number) => {
    if (idx >= 0 && idx < phases.length) {
      setActivePhaseIndex(idx);
      reset();
      setResetCounter(c => c + 1);
    }
  };

  const handleContinuePhase = () => {
    if (activePhaseIndex < phases.length - 1) {
      setActivePhaseIndex(prev => prev + 1);
      reset();
      setResetCounter(c => c + 1);
    } else {
      handleActionClick();
    }
  };

  const handlePrevPhase = () => {
    if (activePhaseIndex > 0) {
      setActivePhaseIndex(prev => prev - 1);
      reset();
      setResetCounter(c => c + 1);
    }
  };

  const handleResetPhase = () => {
    reset();
    setResetCounter(c => c + 1);
  };

  const cycleSpeed = () => {
    if (speed === 0.5) setSpeed(1.0);
    else if (speed === 1.0) setSpeed(1.5);
    else setSpeed(0.5);
  };

  // Orientation Badge Text derived from cubeOrientation
  const orientationTag = useMemo(() => {
    if (isMultiPhase) {
      switch (activePhaseIndex) {
        case 0: return "White on top";
        case 1: case 2: case 3: case 4: case 5: return "Yellow on top";
        case 6: return "White on top • Yellow on bottom";
        default: return "";
      }
    }
    const isPhase7 = lesson.id.includes('phase_7') || lesson.id.includes('orient_corners');
    return getOrientationBadge(lesson.cubeOrientation, isPhase7);
  }, [isMultiPhase, activePhaseIndex, lesson]);

  // Parse instructional steps if available, or split numbered/newline steps
  const parsedSteps = useMemo(() => {
    if (!isMultiPhase && lesson.steps && lesson.steps.length > 0) {
      return lesson.steps;
    }
    const text = currentPhase.explanation || '';
    if (text.includes('\n')) {
      const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
      if (lines.length > 1) return lines;
    }
    if (/\b[1-9]\.\s/.test(text)) {
      const parts = text.split(/(?=\b[1-9]\.\s)/g).map(s => s.trim()).filter(Boolean);
      if (parts.length > 1) return parts;
    }
    return null;
  }, [isMultiPhase, lesson.steps, currentPhase.explanation]);

  // Concise Phase-Specific Tip Callout (Never hardcoded to Sexy Move on Phase 1)
  const phaseCallout = useMemo(() => {
    if (isMultiPhase) {
      switch (activePhaseIndex) {
        case 0:
          return {
            title: "Standard Insertion",
            text: "Align edge side color under its center, then turn front face 180° (F2)."
          };
        case 1:
          return {
            title: "First Layer Corners",
            text: "Use Right-Hand Trigger (R U R' U') 1, 3, or 5x until white sticker faces down."
          };
        case 2:
          return {
            title: "Second Layer Edges",
            text: "Ignore edges with yellow. Push away ➔ Trigger ➔ Rotate cube ➔ Insert pair."
          };
        case 3:
          return {
            title: "Yellow Cross Trigger",
            text: "F R U R' U' F'. State progresses Dot ➔ L-Shape (12 & 9) ➔ Line (9 & 3) ➔ Cross."
          };
        case 4:
          return {
            title: "Align Edge Colors",
            text: "Sune (R U R' U R U2 R' U). Hold two matching adjacent edges at Back & Right."
          };
        case 5:
          return {
            title: "Position Top Corners",
            text: "Niklas (U R U' L' U R' U' L). Hold 1 correct corner in Front-Right top position."
          };
        case 6:
          return {
            title: "Orient Final Corners",
            text: "Turn cube upside down. Repeat R U R' U' (finish U'!). Turn ONLY D to load next corner."
          };
        default:
          return { title: "Layer Logic", text: "Follow standard procedure carefully." };
      }
    }
    return {
      title: lesson.condition ? "Case Setup" : "Algorithm Trigger",
      text: lesson.condition || `${lesson.algorithm} execution sequence.`
    };
  }, [isMultiPhase, activePhaseIndex, lesson]);

  const handleActionClick = () => {
    if (onToggleComplete) {
      onToggleComplete();
    } else if (onComplete) {
      onComplete();
    }
  };

  const modalContent = (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 dark:bg-black/80 backdrop-blur-md p-2 sm:p-4 md:p-6 overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 15 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl h-[92vh] sm:h-[88vh] lg:h-[86vh] lg:max-h-[700px] glass-panel border-slate-200/80 dark:border-white/10 flex flex-col overflow-hidden relative shadow-2xl shadow-slate-900/15 dark:shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-2xl bg-white/95 dark:bg-[#111315]/95"
      >
        {/* Modal Top Bar */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-3 border-b border-slate-200/80 dark:border-white/10 flex justify-between items-center bg-white/90 dark:bg-white/[0.02] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight whitespace-normal break-words max-w-[220px] sm:max-w-md">
                  {lesson.title}
                </h2>
                {isCompleted && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full shrink-0">
                    <CheckCircle2 className="w-3 h-3" /> Mastered
                  </span>
                )}
                {isMultiPhase && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold font-mono text-purple-600 dark:text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-full shrink-0">
                    <Sparkles className="w-3 h-3" /> 7-Phase Solve
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-600 dark:text-gray-400 font-mono tracking-wider block">
                {courseId?.toUpperCase() || 'ACADEMY'} • {isMultiPhase ? `PHASE ${activePhaseIndex + 1} OF ${phases.length}` : 'PRACTICE MODULE'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={onClose} 
              className="p-1.5 sm:p-2 text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer border border-slate-200/60 dark:border-transparent"
              title="Close Lesson"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body: Desktop Grid (12 cols: 7 Left, 5 Right) / Mobile Flex Column */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
          
          {/* Left: 3D Stage (Theme-Aware: Cool-Gray in Light Mode, Dark Void in Dark Mode) */}
          <div className="h-[30vh] sm:h-[34vh] lg:h-full lg:col-span-7 relative bg-gradient-to-b from-slate-200/50 via-slate-100/40 to-slate-200/70 dark:from-black/40 dark:to-primary/5 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-white/10 flex items-center justify-center overflow-hidden shrink-0 touch-none">
            <CubeViewer 
              key={`${lesson.id}-${activePhaseIndex}-${resetCounter}`}
              className="w-full h-full"
              action={action}
              speed={speed}
              currentTimelineIndex={currentTimelineIndex}
              initialScramble={phaseInitialScramble}
              cameraPosition={isDesktop ? [5.6, 4.4, 7.2] : [6.0, 4.8, 7.6]}
              cameraFov={isDesktop ? 30 : 32}
            />

            {/* Subtle Bottom Helper Hint */}
            <div className="absolute bottom-2.5 left-3 text-[10px] text-slate-700 dark:text-gray-300 font-mono flex items-center gap-1.5 bg-white/85 dark:bg-black/60 border border-slate-300/80 dark:border-white/10 px-2.5 py-1 rounded-full backdrop-blur-sm pointer-events-none z-10 shadow-xs">
              <Sparkles className="w-3 h-3 text-primary" /> Drag to rotate 360°
            </div>
          </div>

          {/* Right: Info & Controls Panel (Pinned Footer, Scrollable Top Content) */}
          <div className="flex-1 lg:col-span-5 h-full flex flex-col justify-between p-3.5 sm:p-4 border-t lg:border-t-0 lg:border-l border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] overflow-hidden text-left">
            
            {/* Top / Middle Scrollable Content */}
            <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto pr-0.5">
              
              {/* Compact 7-Step Phase Stepper (Equal Width Pills Grid) */}
              {isMultiPhase && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-gray-400 flex items-center gap-1">
                      <Layers className="w-3 h-3 text-primary" /> Phase Stepper
                    </span>
                    <span className="text-[10px] font-mono text-primary font-bold">
                      Phase {activePhaseIndex + 1} of {phases.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 w-full">
                    {phases.map((_, idx) => {
                      const isActive = idx === activePhaseIndex;
                      const isPast = idx < activePhaseIndex;

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleJumpPhase(idx)}
                          className={clsx(
                            "h-7 rounded-lg text-xs font-mono font-bold border transition-all flex items-center justify-center cursor-pointer select-none",
                            isActive
                              ? "bg-primary text-white border-primary shadow-sm"
                              : isPast
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                              : "bg-slate-100 hover:bg-slate-200/70 text-slate-700 dark:bg-white/5 dark:hover:bg-white/10 dark:text-gray-300 border-slate-200/80 dark:border-white/10 hover:border-primary/40 hover:text-slate-900 dark:hover:text-white"
                          )}
                          title={`Phase ${idx + 1}: ${phases[idx].phase}`}
                        >
                          {isPast ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Phase Header & Orientation Tag */}
              <div className="space-y-1 pt-0.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-tight whitespace-normal break-words">
                    {currentPhase.phase}
                  </h3>
                  {orientationTag && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-[10px] font-mono font-medium whitespace-nowrap shrink-0">
                      <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                      <span>{orientationTag}</span>
                    </span>
                  )}
                </div>

                {/* Description or Individual Formatted Steps */}
                {parsedSteps ? (
                  <div className="space-y-0.5 text-[11.5px] leading-snug text-slate-700 dark:text-zinc-300 whitespace-normal break-words">
                    {parsedSteps.map((step, idx) => {
                      const match = step.match(/^([A-Za-z0-9'’]+(?:\s+[A-Za-z0-9'’]+)?[.:])\s*(.*)$/);
                      if (match) {
                        return (
                          <div key={idx} className="flex items-start gap-1.5 leading-snug">
                            <span className="font-mono font-bold text-primary shrink-0">{match[1]}</span>
                            <span className="flex-1">{match[2]}</span>
                          </div>
                        );
                      }
                      return (
                        <div key={idx} className="flex items-start gap-1.5 leading-snug">
                          <span className="flex-1">{step}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11.5px] leading-snug text-slate-700 dark:text-zinc-300 font-normal whitespace-normal break-words">
                    {currentPhase.explanation}
                  </p>
                )}
              </div>

              {/* Case Setup / Tip Box (Natural multi-line wrapping, no ellipsis, compact) */}
              <div className="bg-primary/5 dark:bg-primary/10 border border-primary/20 rounded-xl px-2.5 py-1.5 flex items-start gap-2 text-[11px] leading-snug text-slate-800 dark:text-zinc-200 whitespace-normal break-words">
                <HandMetal className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <div className="whitespace-normal break-words flex-1">
                  <strong className="text-primary font-bold">{phaseCallout.title}: </strong>
                  <span className="text-slate-700 dark:text-zinc-300">{phaseCallout.text}</span>
                </div>
              </div>

              {/* Active Phase Moves Box */}
              <div className="bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-2.5 py-2">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-gray-400 flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-primary" />
                    {isMultiPhase ? `Phase ${activePhaseIndex + 1} Moves` : 'Algorithm Moves'}
                  </span>
                  <span className="text-[10px] font-mono text-primary font-bold">
                    {currentPhaseMoves.length} Moves
                  </span>
                </div>

                <div className={clsx("flex flex-wrap", isLongAlg ? "gap-1" : "gap-1.5")}>
                  {currentPhaseMoves.map((move, idx) => {
                    const isCurrent = idx === currentTimelineIndex;
                    const isPast = idx < currentTimelineIndex;

                    return (
                      <span
                        key={idx}
                        className={clsx(
                          "font-mono font-bold rounded-md border transition-all duration-200 text-center inline-flex items-center justify-center",
                          isLongAlg
                            ? "px-1.5 py-0.5 text-[11px] min-w-[22px] leading-tight"
                            : "px-2 py-1 text-xs min-w-[26px]",
                          isCurrent
                            ? "bg-primary text-white border-primary scale-105 shadow-sm"
                            : isPast
                            ? "bg-slate-200/60 dark:bg-white/10 text-slate-400 dark:text-gray-500 border-transparent line-through"
                            : "bg-white dark:bg-black/30 text-slate-800 dark:text-gray-200 border-slate-200/80 dark:border-white/10 shadow-xs"
                        )}
                      >
                        {move}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Compact Inline Algorithm Speed-Drill Timer (Standalone practice lessons with an algorithm) */}
              {showAlgTimer && (
                <AlgPracticeTimer 
                  lessonId={lesson.id} 
                  className="mt-0.5"
                />
              )}

            </div>

            {/* Pinned Bottom Footer */}
            <div className="shrink-0 pt-2 border-t border-slate-200/80 dark:border-white/10 flex flex-col gap-2">
              
              {/* Slim Progress Bar */}
              <div className="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{
                    width: `${totalMoves > 0 ? ((currentTimelineIndex + 1) / totalMoves) * 100 : 0}%`
                  }}
                />
              </div>

              {/* Compact Control Row */}
              <div className="flex items-center justify-between">
                {/* Speed Toggle */}
                <button
                  type="button"
                  onClick={cycleSpeed}
                  className="h-8 px-2.5 rounded-lg text-xs font-mono font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                  title="Toggle Playback Speed (0.5x / 1x / 1.5x)"
                >
                  <Timer className="w-3.5 h-3.5 text-primary" />
                  <span>{speed}x</span>
                </button>

                {/* Center Media Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetPhase}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                    title="Reset Phase"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={prevMove}
                    disabled={currentTimelineIndex < 0}
                    className={clsx(
                      "w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                      currentTimelineIndex < 0
                        ? "text-slate-300 dark:text-gray-600 cursor-not-allowed"
                        : "text-slate-700 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                    )}
                    title="Previous Move"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center shadow-sm hover:opacity-95 cursor-pointer transition-all active:scale-95"
                    title={isPlaying ? "Pause" : "Play Phase"}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={nextMove}
                    disabled={currentTimelineIndex >= totalMoves - 1}
                    className={clsx(
                      "w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                      currentTimelineIndex >= totalMoves - 1
                        ? "text-slate-300 dark:text-gray-600 cursor-not-allowed"
                        : "text-slate-700 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                    )}
                    title="Next Move"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                {/* Move Counter */}
                <span className="text-[11px] font-mono text-slate-600 dark:text-gray-400">
                  {Math.max(0, currentTimelineIndex + 1)} / {totalMoves}
                </span>
              </div>

              {/* Primary Action Row: Prev Phase Button + Continue / Completed */}
              <div className="flex items-center gap-2 pt-0.5">
                {isMultiPhase && activePhaseIndex > 0 && (
                  <button
                    type="button"
                    onClick={handlePrevPhase}
                    className="h-10 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    title={`Back to Phase ${activePhaseIndex}`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">Phase {activePhaseIndex}</span>
                  </button>
                )}

                {isMultiPhase && activePhaseIndex < phases.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleContinuePhase}
                    className={clsx(
                      "h-10 px-5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none cursor-pointer flex-1",
                      isPhaseFinished
                        ? "bg-gradient-to-r from-primary to-secondary text-white btn-glow shadow-md border border-white/20 animate-pulse"
                        : "bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white"
                    )}
                  >
                    <span>Continue to Phase {activePhaseIndex + 2}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleActionClick}
                    className={clsx(
                      "h-10 px-5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none cursor-pointer flex-1",
                      isCompleted
                        ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-500 group/btn"
                        : "bg-gradient-to-r from-primary to-secondary text-white btn-glow border border-white/20 hover:opacity-95 shadow-sm"
                    )}
                  >
                    {isCompleted ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover/btn:hidden shrink-0" />
                        <RotateCcw className="w-4 h-4 text-rose-500 hidden group-hover/btn:inline-block shrink-0" />
                        <span className="group-hover/btn:hidden">Completed</span>
                        <span className="hidden group-hover/btn:inline">Undo Completion</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Mark as Completed</span>
                      </>
                    )}
                  </button>
                )}
              </div>

            </div>

          </div>

        </div>
      </motion.div>
    </motion.div>
  );

  return createPortal(modalContent, document.body);
}
