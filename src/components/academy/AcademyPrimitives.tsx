import { useState, useRef, useEffect, useCallback, memo, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Info,
  PlayCircle
} from 'lucide-react';
import { clsx } from 'clsx';
import type { Lesson } from '@/data/academy';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

// ---------------------------------------------------------------------------
// DRAGGABLE HORIZONTAL STRIP WITH DYNAMIC EDGE FADES & < > SCROLL BUTTONS
// ---------------------------------------------------------------------------
interface DraggableStripProps {
  children: ReactNode;
  className?: string;
  scrollStep?: number;
  showArrows?: boolean;
}

export function DraggableStrip({
  children,
  className,
  scrollStep = 240,
  showArrows = true
}: DraggableStripProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const dragRef = useRef({
    active: false,
    hasDragged: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0
  });

  const updateScrollBounds = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollBounds);
    ro.observe(el);
    window.addEventListener('resize', updateScrollBounds);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollBounds);
    };
  }, [updateScrollBounds, children]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0 || !ref.current) return;
    dragRef.current = {
      active: true,
      hasDragged: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: ref.current.scrollLeft
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    const el = ref.current;
    if (!state.active || !el || e.pointerId !== state.pointerId) return;

    const dx = e.clientX - state.startX;
    if (!state.hasDragged && Math.abs(dx) > 5) {
      state.hasDragged = true;
      setIsDragging(true);
      window.getSelection()?.removeAllRanges();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
    }

    if (state.hasDragged) {
      el.scrollLeft = state.startScrollLeft - dx;
      updateScrollBounds();
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    const el = ref.current;
    if (!state.active || e.pointerId !== state.pointerId) return;

    state.active = false;
    setIsDragging(false);
    try {
      if (el && el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (state.hasDragged) {
      window.setTimeout(() => {
        dragRef.current.hasDragged = false;
      }, 0);
    }
  };

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.hasDragged) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.hasDragged = false;
    }
  };

  const scrollByAmount = (delta: number) => {
    ref.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const fadeClass = canScrollRight ? 'scroll-fade-right' : '';

  return (
    <div className="relative flex items-center gap-1.5 min-w-0">
      {showArrows && canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-scrollStep)}
          aria-label="Scroll left"
          className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center shrink-0 bg-white/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-gray-300 transition-all duration-200 cursor-pointer relative z-10"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      )}

      <div
        ref={ref}
        onScroll={updateScrollBounds}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className={clsx(
          'flex-1 min-w-0 flex flex-row flex-nowrap items-center overflow-x-auto hide-scrollbar snap-x scroll-pl-3.5 select-none px-4 py-4 -my-4',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
          fadeClass,
          className
        )}
      >
        {children}
      </div>

      {showArrows && canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(scrollStep)}
          aria-label="Scroll right"
          className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center shrink-0 bg-white/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-gray-300 transition-all duration-200 cursor-pointer relative z-10"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// COLLAPSIBLE REFERENCE DRAWER (Native glass-panel)
// ---------------------------------------------------------------------------
interface CollapsibleDrawerProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  badgeText?: string;
}

export function CollapsibleDrawer({
  title,
  subtitle,
  icon,
  defaultOpen = false,
  badgeText,
  children
}: CollapsibleDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="glass-panel rounded-2xl overflow-hidden transition-all duration-200">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/40 dark:hover:bg-white/[0.03] transition-colors cursor-pointer min-h-[52px]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl theme-tint-bg border theme-tint-border text-slate-800 dark:text-white flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-tight">
                {title}
              </span>
              {badgeText && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-mono font-semibold px-2 py-0.5 theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-200"
                >
                  {badgeText}
                </Badge>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 whitespace-normal leading-snug mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        <span
          className={clsx(
            'w-7 h-7 rounded-full bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0 text-slate-600 dark:text-gray-300 transition-transform duration-200 ease-out',
            open && 'rotate-180'
          )}
        >
          <ChevronDown className="w-4 h-4" />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-slate-200/60 dark:border-white/10">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ALGORITHM / DRILL CARD (Native shared Card, Badge & Button)
// ---------------------------------------------------------------------------
interface AlgorithmCardProps {
  lesson: Lesson;
  isCompleted: boolean;
  onSelect: (lesson: Lesson) => void;
  fallbackGroup?: string;
}

export const AlgorithmCard = memo(function AlgorithmCard({
  lesson,
  isCompleted,
  onSelect,
  fallbackGroup = 'Drill'
}: AlgorithmCardProps) {
  const moveCount = lesson.algorithm.trim().split(/\s+/).filter(Boolean).length;
  const groupTag = lesson.setup || lesson.group || fallbackGroup;
  const hintText = lesson.condition || lesson.explanation;

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => onSelect(lesson)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(lesson);
        }
      }}
      className={clsx(
        'p-4 sm:p-5 h-full min-w-0 overflow-hidden flex flex-col justify-between cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-primary',
        isCompleted && 'border-emerald-500/35 dark:border-emerald-500/30 bg-emerald-500/[0.04]'
      )}
    >
      <div className="flex flex-col justify-between gap-3.5 h-full min-w-0">
        <div className="space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <Badge
              variant="outline"
              className="min-w-0 px-2.5 py-0.5 text-[11px] font-medium theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-200 truncate max-w-[65%]"
            >
              {groupTag}
            </Badge>
            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400 shrink-0 whitespace-nowrap">
              {moveCount} {moveCount === 1 ? 'Move' : 'Moves'}
            </span>
          </div>

          <div className="space-y-1 min-w-0">
            <h5 className="font-display text-[15px] font-semibold text-slate-900 dark:text-white leading-snug break-words">
              {lesson.title}
            </h5>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-gray-400 whitespace-normal">
              {hintText}
            </p>
          </div>

          <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-2 font-mono text-xs tracking-wide leading-relaxed text-slate-800 dark:text-gray-100 break-words whitespace-normal">
            {lesson.algorithm}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-auto">
          {isCompleted ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Mastered</span>
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
              Not started
            </span>
          )}

          <Button
            type="button"
            variant={isCompleted ? 'secondary' : 'glow'}
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(lesson);
            }}
            className="!w-auto px-3 py-1.5 text-xs shrink-0 whitespace-nowrap"
          >
            <span>{isCompleted ? 'Review' : 'Practice 3D'}</span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </Button>
        </div>
      </div>
    </Card>
  );
});

// ---------------------------------------------------------------------------
// COMPACT ALGORITHM LIST ROW (~56px single-row tappable card for fast scanning)
// ---------------------------------------------------------------------------
export const AlgorithmListRow = memo(function AlgorithmListRow({
  lesson,
  isCompleted,
  onSelect,
  fallbackGroup = 'Drill'
}: AlgorithmCardProps) {
  const moveCount = lesson.algorithm.trim().split(/\s+/).filter(Boolean).length;
  const groupTag = lesson.setup || lesson.group || fallbackGroup;

  return (
    <button
      type="button"
      onClick={() => onSelect(lesson)}
      className={clsx(
        'w-full min-h-[56px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-[transform,background-color,border-color,color] duration-200 cursor-pointer text-left group',
        isCompleted
          ? 'bg-emerald-500/[0.06] border-emerald-500/30 hover:bg-emerald-500/10'
          : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 hover:bg-white/90 dark:hover:bg-white/10'
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">
            {lesson.title}
          </span>
          <Badge
            variant="outline"
            className="px-2 py-0 text-[10px] font-medium theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-300 shrink-0"
          >
            {groupTag}
          </Badge>
          <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 shrink-0">
            {moveCount}m
          </span>
        </div>
        <div className="font-mono text-[11px] text-slate-600 dark:text-gray-300 truncate">
          {lesson.algorithm}
        </div>
      </div>

      <span
        className={clsx(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shrink-0 transition-colors',
          isCompleted
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
            : 'theme-tint-bg theme-tint-border border text-slate-800 dark:text-white group-hover:bg-primary group-hover:text-white'
        )}
      >
        {isCompleted ? (
          <CheckCircle2 className="w-3.5 h-3.5" />
        ) : (
          <>
            <span>3D</span>
            <ArrowRight className="w-3 h-3" />
          </>
        )}
      </span>
    </button>
  );
});

// ---------------------------------------------------------------------------
// FEATURED SINGLE-CASE CARD (Right Column for Single-Case Phases)
// ---------------------------------------------------------------------------
interface FeaturedSingleCaseCardProps {
  lesson: Lesson;
  isCompleted: boolean;
  onSelect: (lesson: Lesson) => void;
}

export function FeaturedSingleCaseCard({
  lesson,
  isCompleted,
  onSelect
}: FeaturedSingleCaseCardProps) {
  const moveCount = lesson.algorithm.trim().split(/\s+/).filter(Boolean).length;

  return (
    <Card
      className={clsx(
        'h-full flex flex-col justify-between p-5',
        isCompleted && 'border-emerald-500/35 dark:border-emerald-500/30'
      )}
    >
      <div className="flex flex-col justify-between gap-4 h-full">
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
            >
              <PlayCircle className="w-3 h-3" />
              <span>Featured Drill</span>
            </Badge>
            <span className="rounded-xl px-2.5 py-0.5 text-[11px] font-mono bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-gray-300">
              {moveCount} {moveCount === 1 ? 'Move' : 'Moves'}
            </span>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {lesson.title}
            </h4>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-gray-300 leading-relaxed">
              {lesson.condition || lesson.explanation}
            </p>
          </div>

          {lesson.steps && lesson.steps.length > 0 && (
            <div className="space-y-2 pt-0.5">
              {lesson.steps.map((st, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-gray-300 leading-relaxed"
                >
                  <span className="w-5 h-5 rounded-full theme-tint-bg border theme-tint-border font-mono text-[10px] font-bold text-slate-900 dark:text-white flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{st.replace(/^\d+\.\s*/, '')}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 pt-2">
          <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-4 py-3 font-mono text-xs sm:text-[13px] font-semibold tracking-wide text-slate-900 dark:text-white leading-relaxed break-words whitespace-normal">
            {lesson.algorithm}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {isCompleted ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Mastered</span>
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-gray-400">
                Ready to practice
              </span>
            )}

            <Button
              type="button"
              variant="glow"
              size="sm"
              onClick={() => onSelect(lesson)}
              className="!w-auto px-5"
            >
              <span>Practice in 3D</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// STANDARD PROCEDURE PANEL (Left Column or Compact Top Strip)
// ---------------------------------------------------------------------------
interface ProcedurePanelProps {
  goal: string;
  orientationLabel: string;
  steps?: string[];
  calloutTitle?: string;
  calloutText?: string;
  compact?: boolean;
}

export function ProcedurePanel({
  goal,
  orientationLabel,
  steps,
  calloutTitle,
  calloutText,
  compact = false
}: ProcedurePanelProps) {
  return (
    <Card className="h-full p-5">
      <div className="flex flex-col justify-between gap-4 h-full">
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
              <BookOpen className="w-3.5 h-3.5 text-primary" />
              <span>{compact ? 'Phase Goal' : 'Standard Procedure'}</span>
            </span>

            <Badge
              variant="outline"
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>{orientationLabel}</span>
            </Badge>
          </div>

          <p className="text-sm text-slate-800 dark:text-gray-200 leading-relaxed font-medium">
            {goal}
          </p>

          {steps && steps.length > 0 && (
            <div className={clsx('gap-2.5', compact ? 'grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2' : 'flex flex-col')}>
              {steps.map((stepText, sIdx) => (
                <div
                  key={sIdx}
                  className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-700 dark:text-gray-300 leading-relaxed"
                >
                  <span className="w-6 h-6 rounded-full theme-tint-bg border theme-tint-border font-mono text-[11px] font-bold text-slate-900 dark:text-white flex items-center justify-center shrink-0 mt-0.5">
                    {sIdx + 1}
                  </span>
                  <span className="pt-0.5">{stepText.replace(/^\d+\.\s*/, '')}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {calloutTitle && calloutText && (
          <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
            <div>
              <strong className="font-semibold text-slate-900 dark:text-white">{calloutTitle}: </strong>
              <span>{calloutText}</span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}