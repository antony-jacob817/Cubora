import { useState, useMemo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  CheckCircle2,
  Info,
  LayoutGrid,
  List
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { Lesson } from '@/data/academy';
import type { AcademyPhaseModel } from './academyTypes';
import {
  AlgorithmCard,
  AlgorithmListRow,
  FeaturedSingleCaseCard,
  ProcedurePanel
} from './AcademyPrimitives';

interface AcademyPhaseStageProps {
  phase: AcademyPhaseModel;
  totalPhases: number;
  completedLessons: string[];
  onSelectLesson: (lesson: Lesson) => void;
  onPrevPhase: () => void;
  onNextPhase: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export function AcademyPhaseStage({
  phase,
  totalPhases,
  completedLessons,
  onSelectLesson,
  onPrevPhase,
  onNextPhase,
  hasPrev,
  hasNext
}: AcademyPhaseStageProps) {
  const phaseTopRef = useRef<HTMLElement>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset to page 1 when switching phase or view mode
  useEffect(() => {
    setCurrentPage(1);
  }, [phase, viewMode]);

  const isSingleCase = phase.lessons.length === 1;
  const isSmallPhase = phase.lessons.length >= 2 && phase.lessons.length <= 4;
  const showViewToggle = phase.lessons.length > 10;

  const filteredLessons = phase.lessons;

  // Same pagination size across mobile, tablet, landscape, and desktop
  const pageSize = viewMode === 'list' ? 12 : 9;

  const totalPages = Math.max(1, Math.ceil(filteredLessons.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleLessons = useMemo(() => {
    if (!showViewToggle && filteredLessons.length <= pageSize) return filteredLessons;
    const start = (safePage - 1) * pageSize;
    return filteredLessons.slice(start, start + pageSize);
  }, [filteredLessons, safePage, pageSize, showViewToggle]);

  const completedInPhase = useMemo(
    () => phase.lessons.filter(l => completedLessons.includes(l.id)).length,
    [phase.lessons, completedLessons]
  );

  const isPhaseMastered = phase.lessons.length > 0 && completedInPhase === phase.lessons.length;

  const smallGridClass =
    phase.lessons.length === 2 || phase.lessons.length === 4
      ? 'grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 gap-4'
      : 'grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 2xl:grid-cols-6 2xl:[&>*]:col-span-2 2xl:[&>*:last-child:nth-child(3n)]:col-span-2 2xl:[&>*:last-child:nth-child(3n+1)]:col-span-6 2xl:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 2xl:[&>*:last-child:nth-child(3n+2)]:col-span-3 gap-4';

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    phaseTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const paginationWindow = useMemo(() => {
    const start = Math.max(1, Math.min(safePage - 1, totalPages - 2));
    const end = Math.min(totalPages, start + 2);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return {
      pages,
      showStartDots: start > 1,
      showEndDots: end < totalPages
    };
  }, [safePage, totalPages]);

  return (
    <motion.section
      ref={phaseTopRef}
      key={phase.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5 overflow-visible scroll-mt-20 cv-auto"
    >
      {/* Active Phase Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-white/10">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="px-2.5 py-0.5 text-[11px] font-mono font-semibold theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
            >
              Phase {phase.phaseNumber} of {totalPhases}
            </Badge>
            {isPhaseMastered ? (
              <span className="inline-flex items-center gap-1 rounded-2xl px-2.5 py-0.5 text-[11px] font-medium bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3 h-3" />
                <span>Completed</span>
              </span>
            ) : (
              <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                {completedInPhase}/{phase.lessons.length} mastered
              </span>
            )}
          </div>

          <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight leading-snug">
            {phase.title}
          </h3>

          {!isSingleCase && !(isSmallPhase && phase.procedureSteps) && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400 leading-relaxed max-w-3xl">
              {phase.goal}
            </p>
          )}
        </div>

        <Badge
          variant="outline"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium theme-tint-bg theme-tint-border text-slate-800 dark:text-white self-start shrink-0"
        >
          <RotateCcw className="w-3 h-3 shrink-0" />
          <span>{phase.orientationLabel}</span>
        </Badge>
      </div>

      {/* LARGE PHASES: Count & Grid/List View Toggle (no group partitioning pills) */}
      {showViewToggle && (
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
            <span>
              Showing {visibleLessons.length} of {filteredLessons.length}{' '}
              {filteredLessons.length === 1 ? 'case' : 'cases'}
            </span>
            {totalPages > 1 && (
              <span className="ml-2">
                • Page {safePage} of {totalPages}
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Toggle layout view"
            className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Card view"
              aria-label="Card view"
              className={clsx(
                'w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Compact list view"
              aria-label="Compact list view"
              className={clsx(
                'w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Optional compact callout */}
      {!isSingleCase && !(isSmallPhase && phase.procedureSteps) && phase.calloutTitle && phase.calloutText && (
        <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
          <div>
            <strong className="font-semibold text-slate-900 dark:text-white">{phase.calloutTitle}: </strong>
            <span>{phase.calloutText}</span>
          </div>
        </div>
      )}

      {/* ADAPTIVE INSIDE LAYOUT */}
      {isSingleCase ? (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div className="sm:col-span-7">
            <ProcedurePanel
              goal={phase.goal}
              orientationLabel={phase.orientationLabel}
              steps={phase.procedureSteps}
              calloutTitle={phase.calloutTitle}
              calloutText={phase.calloutText}
            />
          </div>
          <div className="sm:col-span-5">
            <FeaturedSingleCaseCard
              lesson={phase.lessons[0]}
              isCompleted={completedLessons.includes(phase.lessons[0].id)}
              onSelect={onSelectLesson}
            />
          </div>
        </div>
      ) : isSmallPhase ? (
        <div className="space-y-4">
          {phase.procedureSteps && phase.procedureSteps.length > 0 && (
            <ProcedurePanel
              goal={phase.goal}
              orientationLabel={phase.orientationLabel}
              steps={phase.procedureSteps}
              calloutTitle={phase.calloutTitle}
              calloutText={phase.calloutText}
              compact
            />
          )}
          <div className={smallGridClass}>
            {phase.lessons.map((lesson) => (
              <AlgorithmCard
                key={lesson.id}
                lesson={lesson}
                isCompleted={completedLessons.includes(lesson.id)}
                onSelect={onSelectLesson}
                fallbackGroup={phase.shortLabel}
              />
            ))}
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="flex flex-col gap-2">
          {visibleLessons.map((lesson) => (
            <AlgorithmListRow
              key={lesson.id}
              lesson={lesson}
              isCompleted={completedLessons.includes(lesson.id)}
              onSelect={onSelectLesson}
              fallbackGroup={phase.shortLabel}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 2xl:grid-cols-6 2xl:[&>*]:col-span-2 2xl:[&>*:last-child:nth-child(3n)]:col-span-2 2xl:[&>*:last-child:nth-child(3n+1)]:col-span-6 2xl:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 2xl:[&>*:last-child:nth-child(3n+2)]:col-span-3 gap-4">
          {visibleLessons.map((lesson) => (
            <AlgorithmCard
              key={lesson.id}
              lesson={lesson}
              isCompleted={completedLessons.includes(lesson.id)}
              onSelect={onSelectLesson}
              fallbackGroup={phase.shortLabel}
            />
          ))}
        </div>
      )}

      {/* Clean Single-Row Pagination Bar (arrow-only Prev/Next with numbered pills centered between) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handlePageChange(safePage - 1)}
            disabled={safePage <= 1}
            aria-label="Previous page"
            className="!w-8 !h-8 !min-h-[32px] !p-0 rounded-xl shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>

          <div className="flex items-center gap-1.5 py-0.5">
            {paginationWindow.showStartDots && (
              <span
                aria-hidden="true"
                className="px-1 text-xs font-mono font-bold text-slate-400 dark:text-gray-500 select-none"
              >
                …
              </span>
            )}
            {paginationWindow.pages.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handlePageChange(num)}
                aria-current={num === safePage ? 'page' : undefined}
                className={clsx(
                  'w-8 h-8 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer border shrink-0',
                  num === safePage
                    ? 'bg-primary text-white border-white/20 shadow-sm'
                    : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:bg-white/90 dark:hover:bg-white/10'
                )}
              >
                {num}
              </button>
            ))}
            {paginationWindow.showEndDots && (
              <span
                aria-hidden="true"
                className="px-1 text-xs font-mono font-bold text-slate-400 dark:text-gray-500 select-none"
              >
                …
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handlePageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            aria-label="Next page"
            className="!w-8 !h-8 !min-h-[32px] !p-0 rounded-xl shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Bottom Phase Navigation Footer */}
      <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200/60 dark:border-white/10">
        <Button
          type="button"
          variant="glow"
          size="sm"
          onClick={onPrevPhase}
          disabled={!hasPrev}
          className={clsx(
            '!w-auto px-4 sm:px-5 h-10 min-h-[40px] text-xs font-bold justify-center glass-panel bg-none !shadow-none',
            hasPrev
              ? 'text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5'
              : 'text-slate-500 dark:text-white/55'
          )}
        >
          <ChevronLeft className="w-4 h-4 shrink-0" />
          <span>Previous Phase</span>
        </Button>

        <span className="hidden sm:inline text-xs font-mono text-slate-500 dark:text-gray-400">
          {phase.phaseNumber} / {totalPhases}
        </span>

        <Button
          type="button"
          variant="glow"
          size="sm"
          onClick={onNextPhase}
          disabled={!hasNext}
          className="!w-auto px-4 sm:px-5 h-10 min-h-[40px] text-xs font-bold uppercase tracking-wider justify-center"
        >
          <span>Next Phase</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </Button>
      </div>
    </motion.section>
  );
}
