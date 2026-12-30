import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GraduationCap,
  PlayCircle,
  Trophy,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { clsx } from 'clsx';
import { PageTransition } from '@/components/animations/PageTransition';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  ACADEMY_COURSES,
  type Course,
  type Lesson
} from '@/data/academy';
import { LessonPlayer } from '@/components/academy/LessonPlayer';
import { useLearningProgress } from '@/hooks/useLearningProgress';
import { buildCoursePhases, getCourseMeta } from './academyTypes';
import { DraggableStrip } from './AcademyPrimitives';
import { AcademyReferences } from './AcademyReferences';
import { AcademyPhaseStage } from './AcademyPhaseStage';

const desktopLineVariants = {
  enter: (dir: number) => ({
    clipPath: dir > 0 ? 'inset(0% 0% 100% 0%)' : 'inset(100% 0% 0% 0%)',
    opacity: 0.7
  }),
  center: {
    clipPath: 'inset(0% 0% 0% 0%)',
    opacity: 1,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const }
  },
  exit: (dir: number) => ({
    clipPath: dir > 0 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)',
    opacity: 0.4,
    transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] as const }
  })
};

const mobileLineVariants = {
  enter: (dir: number) => ({
    clipPath: dir > 0 ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)',
    opacity: 0.7
  }),
  center: {
    clipPath: 'inset(0% 0% 0% 0%)',
    opacity: 1,
    transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const }
  },
  exit: (dir: number) => ({
    clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)',
    opacity: 0.4,
    transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] as const }
  })
};

export default function Academy() {
  // Default to Beginner Method on load
  const [searchParams] = useSearchParams();
  const [activeCourseId, setActiveCourseId] = useState<string>('beginner');
  const [slideDir, setSlideDir] = useState<number>(1);
  const [activePhaseIndex, setActivePhaseIndex] = useState<number>(0);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const stageTopRef = useRef<HTMLDivElement>(null);
  const desktopAsideRef = useRef<HTMLElement>(null);
  const lastDeepLinkRef = useRef<string>('');
  const [stickyTop, setStickyTop] = useState<number>(24);

  // Honor deep-links from Neural Coach / Dashboard / Analytics (?method=&phase=&lesson=)
  useEffect(() => {
    const queryKey = searchParams.toString();
    if (!queryKey || queryKey === lastDeepLinkRef.current) return;

    const methodParam = searchParams.get('method')?.trim().toLowerCase();
    const phaseParam = searchParams.get('phase')?.trim().toLowerCase();
    const lessonParam = searchParams.get('lesson')?.trim();
    if (!methodParam && !phaseParam && !lessonParam) return;

    lastDeepLinkRef.current = queryKey;

    const targetCourse =
      (methodParam &&
        ACADEMY_COURSES.find(
          (c) =>
            c.id.toLowerCase() === methodParam ||
            c.title.toLowerCase() === methodParam ||
            (methodParam === 'full-cfop' && c.id === 'cfop')
        )) ||
      ACADEMY_COURSES.find((c) => c.id === activeCourseId) ||
      ACADEMY_COURSES[0];

    const prevIdx = ACADEMY_COURSES.findIndex((c) => c.id === activeCourseId);
    const nextIdx = ACADEMY_COURSES.findIndex((c) => c.id === targetCourse.id);
    if (targetCourse.id !== activeCourseId) {
      setSlideDir(nextIdx >= prevIdx ? 1 : -1);
      setActiveCourseId(targetCourse.id);
    }

    const coursePhases = buildCoursePhases(targetCourse);
    let resolvedPhaseIdx = 0;

    if (phaseParam) {
      const idxByIdOrLabel = coursePhases.findIndex(
        (p) =>
          p.id.toLowerCase() === phaseParam ||
          String(p.phaseNumber) === phaseParam ||
          p.shortLabel.toLowerCase() === phaseParam
      );
      if (idxByIdOrLabel >= 0) {
        resolvedPhaseIdx = idxByIdOrLabel;
      }
    }

    if (lessonParam) {
      const phaseIdxWithLesson = coursePhases.findIndex((p) =>
        p.lessons.some((l) => l.id === lessonParam)
      );
      if (phaseIdxWithLesson >= 0 && !phaseParam) {
        resolvedPhaseIdx = phaseIdxWithLesson;
      }

      const foundLesson =
        coursePhases[resolvedPhaseIdx]?.lessons.find((l) => l.id === lessonParam) ||
        targetCourse.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonParam) ||
        null;

      if (foundLesson) {
        setActiveLesson(foundLesson);
      }
    }

    setActivePhaseIndex(resolvedPhaseIdx);
  }, [searchParams, activeCourseId]);

  const measureStickyOffset = useCallback(() => {
    const asideEl = desktopAsideRef.current;
    if (asideEl && asideEl.offsetHeight > 0) {
      const scrollParent = asideEl.closest('main');
      const viewH = scrollParent ? scrollParent.clientHeight : window.innerHeight;
      setStickyTop(Math.min(24, viewH - asideEl.offsetHeight - 24));
    }
  }, []);

  useEffect(() => {
    measureStickyOffset();
    const ro = new ResizeObserver(measureStickyOffset);
    if (desktopAsideRef.current) ro.observe(desktopAsideRef.current);
    window.addEventListener('resize', measureStickyOffset);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureStickyOffset);
    };
  }, [measureStickyOffset]);

  const { completedLessons, toggleLessonComplete, toggleAlgMastered } = useLearningProgress();

  const activeCourse = (ACADEMY_COURSES.find(c => c.id === activeCourseId) || ACADEMY_COURSES[0]) as Course;

  // Overall mastery metrics across all 5 methods
  const allLessons = useMemo(
    () => ACADEMY_COURSES.flatMap(c => c.modules.flatMap(m => m.lessons)),
    []
  );
  const totalAlgsCount = allLessons.length;
  const masteredAlgsCount = useMemo(
    () => allLessons.filter(l => completedLessons.includes(l.id)).length,
    [allLessons, completedLessons]
  );
  const overallProgress = totalAlgsCount > 0
    ? Math.round((masteredAlgsCount / totalAlgsCount) * 100)
    : 0;

  // Active course dynamic progress calculation
  const activeCourseLessons = useMemo(
    () => activeCourse.modules.flatMap(m => m.lessons),
    [activeCourse]
  );
  const activeCourseCompletedCount = useMemo(
    () => activeCourseLessons.filter(l => completedLessons.includes(l.id)).length,
    [activeCourseLessons, completedLessons]
  );
  const activeCourseProgress = activeCourseLessons.length > 0
    ? Math.round((activeCourseCompletedCount / activeCourseLessons.length) * 100)
    : 0;

  const meta = useMemo(() => getCourseMeta(activeCourse), [activeCourse]);
  const phases = useMemo(() => buildCoursePhases(activeCourse), [activeCourse]);
  const safePhaseIndex = Math.min(activePhaseIndex, Math.max(0, phases.length - 1));
  const activePhase = phases[safePhaseIndex];

  const masterSolveLesson = useMemo(() => {
    return activeCourse.modules[0]?.lessons[0] || null;
  }, [activeCourse]);
  const isMasterSolveCompleted = masterSolveLesson
    ? completedLessons.includes(masterSolveLesson.id)
    : false;

  const handleSelectCourse = (courseId: string) => {
    if (courseId === activeCourseId) return;
    const prevIdx = ACADEMY_COURSES.findIndex(c => c.id === activeCourseId);
    const nextIdx = ACADEMY_COURSES.findIndex(c => c.id === courseId);
    setSlideDir(nextIdx >= prevIdx ? 1 : -1);
    setActiveCourseId(courseId);
    setActivePhaseIndex(0);
  };

  const handleChangePhase = (nextIndex: number, scrollToStage = false) => {
    const bounded = Math.max(0, Math.min(phases.length - 1, nextIndex));
    setActivePhaseIndex(bounded);
    if (scrollToStage && stageTopRef.current) {
      stageTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleLessonComplete = async (lessonId: string) => {
    const isCurrentlyCompleted = completedLessons.includes(lessonId);
    await toggleLessonComplete(lessonId);
    await toggleAlgMastered(lessonId, activeCourse.id, !isCurrentlyCompleted);
  };

  return (
    <PageTransition className="w-full max-w-[1400px] mx-auto px-1 sm:px-0 pt-2 sm:pt-4 pb-16 sm:pb-20 space-y-5 sm:space-y-6 mobile-landscape:px-safe">
      {/* Top Page Header (matches Advanced Analytics heading & icon style) */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
            <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-primary shrink-0" /> Cube Academy
          </h1>
          <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm mt-1.5 leading-relaxed">
            Interactive 3D mastery paths from first solve to sub-10 speedcubing.
          </p>
        </div>

        {/* Overall Mastery: sleek full-width bar on mobile/tablet, compact pill on desktop */}
        <div className="glass-panel rounded-2xl px-4 py-3 flex flex-col gap-2 w-full sm:w-auto lg:py-2.5 lg:flex-row lg:items-center lg:gap-3.5 shrink-0">
          <div className="flex items-center justify-between gap-3 w-full lg:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full theme-tint-bg border theme-tint-border text-slate-900 dark:text-white flex items-center justify-center shrink-0">
                <Trophy className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-medium text-slate-700 dark:text-gray-200">Overall Mastery</span>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white shrink-0">
              {masteredAlgsCount} / {totalAlgsCount}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden lg:hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${overallProgress}%` }}
            />
          </div>

          <div className="hidden lg:flex w-8 h-8 rounded-full theme-tint-bg border theme-tint-border text-slate-900 dark:text-white items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div className="hidden lg:block min-w-[138px] space-y-1">
            <div className="flex items-center justify-between gap-3 text-[11px] font-mono">
              <span className="text-slate-500 dark:text-gray-400">Overall Mastery</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {masteredAlgsCount}/{totalAlgsCount}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Mobile, Mobile Landscape & Tablet Horizontal Method Switcher (scrolls naturally, no sticky overlap) */}
      <div className="lg:hidden">
        <DraggableStrip scrollStep={220}>
          <div className="shrink-0 flex flex-row flex-nowrap items-center gap-2 pr-2">
            {ACADEMY_COURSES.map((course) => {
              const isSelected = course.id === activeCourseId;
              const lessons = course.modules.flatMap(m => m.lessons);
              const done = lessons.filter(l => completedLessons.includes(l.id)).length;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => handleSelectCourse(course.id)}
                  className={clsx(
                    'relative overflow-hidden shrink-0 snap-start rounded-2xl px-4 py-2 text-left transition-all duration-300 flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[40px] border',
                    isSelected
                      ? 'theme-tint-bg shadow-sm ring-1 ring-inset ring-slate-400/20 dark:ring-white/15 text-slate-900 dark:text-white'
                      : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:bg-white/90 dark:hover:bg-white/10'
                  )}
                  style={isSelected ? { borderColor: 'var(--accent-glow-intense)' } : undefined}
                >
                  <AnimatePresence initial={false} custom={slideDir}>
                    {isSelected && (
                      <motion.span
                        key="mobile-active-line"
                        aria-hidden="true"
                        custom={slideDir}
                        variants={mobileLineVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-5 rounded-b-2xl"
                        style={{ boxShadow: 'inset 0 -3.5px 0 0 var(--primary)' }}
                      />
                    )}
                  </AnimatePresence>
                  <span className="relative z-10 font-display font-semibold text-xs sm:text-sm">
                    {course.title}
                  </span>
                  <span
                    className={clsx(
                      'relative z-10 text-[10px] font-mono px-2 py-0.5 rounded-full',
                      isSelected
                        ? 'theme-tint-bg border theme-tint-border text-slate-900 dark:text-white'
                        : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-gray-400'
                    )}
                  >
                    {done}/{lessons.length}
                  </span>
                </button>
              );
            })}
          </div>
        </DraggableStrip>
      </div>

      {/* Main Desktop Split: Sticky Method Sidebar + Right Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Sticky Method Sidebar (scrolls down until bottom card fits, then stays fixed) */}
        <aside
          ref={desktopAsideRef}
          className="hidden lg:flex lg:col-span-3 flex-col gap-2 lg:sticky"
          style={{ top: `${stickyTop}px` }}
        >
          <div className="px-1.5 pb-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
            Methods
          </div>

          <div className="flex flex-col gap-2">
            {ACADEMY_COURSES.map((course) => {
              const isSelected = course.id === activeCourseId;
              const lessons = course.modules.flatMap(m => m.lessons);
              const done = lessons.filter(l => completedLessons.includes(l.id)).length;
              const pct = lessons.length > 0 ? Math.round((done / lessons.length) * 100) : 0;
              const isComplete = lessons.length > 0 && done === lessons.length;

              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => handleSelectCourse(course.id)}
                  className={clsx(
                    'relative overflow-hidden w-full text-left rounded-2xl p-3.5 flex flex-col gap-2 transition-all duration-300 cursor-pointer border',
                    isSelected
                      ? 'theme-tint-bg shadow-md'
                      : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 hover:bg-white/90 dark:hover:bg-white/10'
                  )}
                  style={isSelected ? { borderColor: 'var(--accent-glow-intense)' } : undefined}
                >
                  {/* Curved loading-line indicator wipes smoothly within each card's rounded bounds */}
                  <AnimatePresence initial={false} custom={slideDir}>
                    {isSelected && (
                      <motion.span
                        key="desktop-active-line"
                        aria-hidden="true"
                        custom={slideDir}
                        variants={desktopLineVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="pointer-events-none absolute inset-y-0 left-0 w-6 rounded-l-2xl"
                        style={{ boxShadow: 'inset 4px 0 0 0 var(--primary)' }}
                      />
                    )}
                  </AnimatePresence>

                  <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                    <span className="text-[10px] font-bold font-mono tracking-widest uppercase text-slate-600 dark:text-gray-400">
                      {course.badge}
                    </span>

                    {isComplete ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-gray-400 shrink-0">
                        {done}/{lessons.length}
                      </span>
                    )}
                  </div>

                  <div
                    className={clsx(
                      'relative z-10 font-display font-bold text-base leading-snug',
                      isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-800 dark:text-gray-300'
                    )}
                  >
                    {course.title}
                  </div>

                  <div className="relative z-10 flex items-center gap-2 w-full">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className={clsx(
                          'h-full rounded-full transition-all duration-500 ease-out',
                          isComplete ? 'bg-emerald-500' : 'bg-primary'
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 w-7 text-right shrink-0">
                      {pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Primary Content Column */}
        <motion.div
          key={activeCourse.id}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="lg:col-span-9 min-w-0 space-y-5"
        >
          {/* Method Hero Banner */}
          <section className="glass-panel rounded-2xl p-5 sm:p-6 md:p-7 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full"
              style={{
                background: 'radial-gradient(circle, var(--accent-glow-intense) 0%, transparent 68%)'
              }}
            />

            <div className="relative z-10 space-y-3 sm:space-y-4">
              {/* Mobile compact inline metadata row */}
              <div className="sm:hidden text-xs font-mono font-medium text-slate-600 dark:text-gray-300">
                {meta.pills.join(' • ')}
              </div>

              {/* Desktop / Tablet metadata pills + top-right completion pill */}
              <div className="hidden sm:flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {meta.pills.map((pill) => (
                    <Badge
                      key={pill}
                      variant="outline"
                      className="px-3 py-1 text-[11px] font-medium theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
                    >
                      {pill}
                    </Badge>
                  ))}
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-2xl px-3 py-1 text-[11px] font-mono font-semibold bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-gray-200 shrink-0">
                  {activeCourseProgress === 100 && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  )}
                  <span>
                    {activeCourseProgress}% Completed ({activeCourseCompletedCount}/{activeCourseLessons.length})
                  </span>
                </span>
              </div>

              <div className="space-y-1.5 max-w-3xl">
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight leading-tight">
                  {activeCourse.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
                  {activeCourse.description}
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex sm:hidden items-center justify-between text-[11px] font-mono font-semibold text-slate-600 dark:text-gray-300">
                  <span className="inline-flex items-center gap-1">
                    {activeCourseProgress === 100 && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    )}
                    <span>{activeCourseProgress}% Completed</span>
                  </span>
                  <span>
                    ({activeCourseCompletedCount}/{activeCourseLessons.length})
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${activeCourseProgress}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className={clsx(
                      'h-full rounded-full',
                      activeCourseProgress === 100 ? 'bg-emerald-500' : 'bg-primary'
                    )}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Master Example Solve Spotlight */}
          {masterSolveLesson && (
            <section
              className="glass-panel rounded-2xl p-4 sm:p-5 overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4"
              style={{
                backgroundImage: 'linear-gradient(90deg, var(--accent-glow) 0%, transparent 65%)'
              }}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-mono font-semibold theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
                  >
                    <PlayCircle className="w-3 h-3" />
                    <span>Verified</span>
                  </Badge>
                  {meta.exampleMovesLabel && (
                    <span className="rounded-full px-2.5 py-0.5 text-[10px] font-mono font-medium bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-gray-300">
                      {meta.exampleMovesLabel}
                    </span>
                  )}
                  {isMasterSolveCompleted && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Mastered</span>
                    </span>
                  )}
                </div>

                <h3 className="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                  Master Example Solve
                </h3>

                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar whitespace-nowrap pr-6 sm:pr-0 py-1 text-[11px] scroll-fade-right sm:[mask-image:none] sm:[-webkit-mask-image:none]">
                  {meta.flowChips.map((chip, idx) => (
                    <span key={chip} className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-full px-2.5 py-0.5 font-medium text-slate-700 dark:text-gray-300">
                        {chip}
                      </span>
                      {idx < meta.flowChips.length - 1 && (
                        <span className="text-slate-400 dark:text-gray-500 font-mono" aria-hidden="true">→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              <Button
                type="button"
                variant="glow"
                size="sm"
                onClick={() => setActiveLesson(masterSolveLesson)}
                className="md:!w-auto px-5 h-10 min-h-[42px] text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap"
              >
                <span>Launch 3D Walkthrough</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </section>
          )}

          {/* Collapsible Reference Drawers */}
          <AcademyReferences
            courseId={activeCourse.id}
            onSelectLesson={setActiveLesson}
          />

          {/* Curriculum Header & Phase Switcher Bar */}
          <div ref={stageTopRef} className="scroll-mt-24 space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2 px-1">
              <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
                Curriculum
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                {phases.length} {phases.length === 1 ? 'Phase' : 'Phases'}
              </span>
            </div>

            <div className="glass-panel rounded-2xl p-1.5 sm:p-2">
              <DraggableStrip className="gap-1.5" scrollStep={240}>
                {phases.map((phase, idx) => {
                  const isActive = idx === safePhaseIndex;
                  const done = phase.lessons.filter(l => completedLessons.includes(l.id)).length;
                  const isMastered = phase.lessons.length > 0 && done === phase.lessons.length;

                  return (
                    <Button
                      key={phase.id}
                      type="button"
                      variant={isActive ? 'glow' : 'ghost'}
                      size="sm"
                      onClick={() => handleChangePhase(idx)}
                      className={clsx(
                        '!w-auto shrink-0 snap-start rounded-xl px-3.5 py-2 text-xs whitespace-nowrap btn-glow-compact',
                        isActive ? 'shadow-sm ring-1 ring-inset ring-white/20' : 'text-slate-600 dark:text-gray-300'
                      )}
                    >
                      <span>
                        {phase.phaseNumber}. {phase.shortLabel}
                      </span>
                      {isMastered ? (
                        <CheckCircle2
                          className={clsx(
                            'w-3.5 h-3.5 shrink-0',
                            isActive ? 'text-white' : 'text-emerald-500 dark:text-emerald-400'
                          )}
                        />
                      ) : (
                        <span
                          className={clsx(
                            'text-[10px] font-mono px-1.5 py-0.5 rounded-full',
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-200/70 dark:bg-white/10 text-slate-500 dark:text-gray-400'
                          )}
                        >
                          {done}/{phase.lessons.length}
                        </span>
                      )}
                    </Button>
                  );
                })}
              </DraggableStrip>
            </div>
          </div>

          {/* Active Phase Stage */}
          {activePhase && (
            <AcademyPhaseStage
              phase={activePhase}
              totalPhases={phases.length}
              completedLessons={completedLessons}
              onSelectLesson={setActiveLesson}
              onPrevPhase={() => handleChangePhase(safePhaseIndex - 1, true)}
              onNextPhase={() => handleChangePhase(safePhaseIndex + 1, true)}
              hasPrev={safePhaseIndex > 0}
              hasNext={safePhaseIndex < phases.length - 1}
            />
          )}
        </motion.div>
      </div>

      {/* Interactive 3D Lesson Player Modal */}
      <AnimatePresence>
        {activeLesson && (
          <LessonPlayer
            lesson={activeLesson}
            courseId={activeCourse.id}
            isCompleted={completedLessons.includes(activeLesson.id)}
            onClose={() => setActiveLesson(null)}
            onToggleComplete={() => handleToggleLessonComplete(activeLesson.id)}
            onComplete={() => handleToggleLessonComplete(activeLesson.id)}
          />
        )}
      </AnimatePresence>
    </PageTransition>
  );
}