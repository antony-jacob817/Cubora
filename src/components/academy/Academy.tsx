import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  GraduationCap, 
  PlayCircle, 
  Trophy, 
  Target, 
  CheckCircle2, 
  Sparkles, 
  RotateCcw, 
  Layers, 
  AlertTriangle, 
  BookOpen, 
  HandMetal, 
  ShieldAlert, 
  Compass
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageTransition } from '@/components/animations/PageTransition';
import { 
  ACADEMY_COURSES, 
  BEGINNER_PIECE_ANATOMY, 
  BEGINNER_CORE_TRIGGERS, 
  BEGINNER_7_PHASES, 
  BEGINNER_PARITY_CHECKLIST,
  triggerToLesson,
  subCaseToLesson,
  getOrientationBadge,
  type Course, 
  type Lesson
} from '@/data/academy';
import { LessonPlayer } from '@/components/academy/LessonPlayer';
import { useLearningProgress } from '@/hooks/useLearningProgress';
import { clsx } from 'clsx';

export default function Academy() {
  // Default to Beginner Method on load
  const [activeCourseId, setActiveCourseId] = useState<string>('beginner');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  const { completedLessons, toggleLessonComplete, toggleAlgMastered } = useLearningProgress();

  const activeCourse = (ACADEMY_COURSES.find(c => c.id === activeCourseId) || ACADEMY_COURSES[0]) as Course;

  // Calculate dynamic overall progress metrics
  const allLessons = useMemo(() => ACADEMY_COURSES.flatMap(c => c.modules.flatMap(m => m.lessons)), []);
  const totalAlgsCount = allLessons.length;
  const masteredAlgsCount = allLessons.filter(l => completedLessons.includes(l.id)).length;

  // Active course dynamic progress calculation
  const activeCourseLessons = useMemo(() => activeCourse.modules.flatMap(m => m.lessons), [activeCourse]);
  const activeCourseCompletedCount = useMemo(
    () => activeCourseLessons.filter(l => completedLessons.includes(l.id)).length,
    [activeCourseLessons, completedLessons]
  );
  const activeCourseProgress = activeCourseLessons.length > 0
    ? Math.round((activeCourseCompletedCount / activeCourseLessons.length) * 100)
    : 0;

  const handleToggleLessonComplete = async (lessonId: string) => {
    const isCurrentlyCompleted = completedLessons.includes(lessonId);
    await toggleLessonComplete(lessonId);
    // Also sync algorithm mastery in learning state
    await toggleAlgMastered(lessonId, activeCourse.id, !isCurrentlyCompleted);
  };

  // Find the full 7-phase example solve lesson
  const masterSolveLesson = useMemo(() => {
    return activeCourse.modules[0]?.lessons[0] || null;
  }, [activeCourse]);

  return (
    <PageTransition className="w-full flex flex-col gap-5 sm:gap-6 pb-12 min-h-screen px-1 sm:px-0">
      {/* Header Context */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-2 sm:mb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
            <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-primary" /> Cube Academy
          </h1>
          <p className="text-slate-600 dark:text-gray-400 text-xs sm:text-sm mt-1.5 max-w-xl leading-relaxed">
            Interactive algorithms and methodologies powered by the 3D tracking engine. Master every layer.
          </p>
        </div>

        {/* Top Mini Stats Dashboard Frame */}
        <div className="flex items-center gap-3.5 bg-white/60 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 px-4 py-2.5 rounded-2xl shadow-sm self-start md:self-auto min-h-[44px]">
          <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500 flex-shrink-0" />
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-600 dark:text-gray-400 font-bold uppercase tracking-wider leading-none mb-1">
              Overall Mastery
            </span>
            <span className="text-sm sm:text-base text-slate-900 dark:text-white font-mono font-bold leading-none">
              {masteredAlgsCount} / {totalAlgsCount} Algs
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-4 gap-6 sm:gap-8 items-start">
        {/* Left Column: Course Selection Menu (Sticky on Desktop, Horizontal Scroll on Mobile/Tablet) */}
        <div className="w-full lg:col-span-1 lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100vh-3rem)] flex flex-row overflow-x-auto hide-scrollbar gap-3 pb-2 lg:pb-0 lg:flex-col snap-x scroll-smooth whitespace-nowrap lg:whitespace-normal lg:overflow-y-auto">
          {ACADEMY_COURSES.map((course) => {
            const isActive = activeCourseId === course.id;
            const courseLessons = course.modules.flatMap(m => m.lessons);
            const courseCompleted = courseLessons.filter(l => completedLessons.includes(l.id)).length;
            const courseProgressPercent = courseLessons.length > 0
              ? Math.round((courseCompleted / courseLessons.length) * 100)
              : 0;

            return (
              <button
                key={course.id}
                type="button"
                onClick={() => setActiveCourseId(course.id)}
                className={clsx(
                  "flex-shrink-0 w-[260px] sm:w-[280px] lg:w-full text-left p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden group snap-center min-h-[44px] cursor-pointer",
                  isActive
                    ? "bg-primary/10 border-primary/30 shadow-md"
                    : "bg-white/60 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-white/90 dark:hover:bg-white/10"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeCourseBg"
                    className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent border-b-2 lg:border-b-0 lg:border-l-4 border-primary"
                  />
                )}

                <div className="relative z-10 w-full">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-bold font-mono tracking-widest text-primary">
                      {course.badge}
                    </span>
                    <Target className="w-3.5 h-3.5 text-slate-500 dark:text-gray-400" />
                  </div>
                  <h3
                    className={clsx(
                      "font-display font-bold text-base sm:text-lg mb-3 truncate lg:whitespace-normal",
                      isActive ? "text-slate-900 dark:text-white" : "text-slate-800 dark:text-gray-300"
                    )}
                  >
                    {course.title}
                  </h3>

                  {/* Mini Tracking Progress Component */}
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${courseProgressPercent}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Column: Active Course Track Sheets */}
        <div className="w-full lg:col-span-3">
          <motion.div
            key={activeCourse.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-6"
          >
            {/* Course Header Hero Card */}
            <div className="glass-panel p-5 sm:p-6 md:p-8 relative overflow-hidden w-full text-left">
              <div className="absolute top-0 right-0 w-32 h-32 sm:w-64 sm:h-64 bg-primary/10 sm:bg-primary/20 blur-[60px] sm:blur-[100px] rounded-full pointer-events-none" />

              <div className="relative z-10 max-w-2xl">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
                    {activeCourse.badge}
                  </span>
                  {activeCourse.id === 'beginner' && (
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                      7-Phase Tutorial
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-3 tracking-tight">
                  {activeCourse.title}
                </h2>
                <p className="text-slate-700 dark:text-gray-300 text-sm sm:text-base leading-relaxed mb-5">
                  {activeCourse.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  {masterSolveLesson && (
                    <Button
                      variant="glow"
                      className="min-h-[44px] px-5 text-xs sm:text-sm font-bold tracking-wide flex items-center gap-2"
                      onClick={() => setActiveLesson(masterSolveLesson)}
                    >
                      <PlayCircle className="w-4 h-4" /> Start 3D Full Example Solve
                    </Button>
                  )}
                  <span className="text-slate-600 dark:text-gray-400 font-mono text-xs sm:text-sm">
                    {activeCourseProgress}% Completed ({activeCourseCompletedCount}/{activeCourseLessons.length})
                  </span>
                </div>
              </div>
            </div>

            {/* ========================================================================= */}
            {/* BEGINNER METHOD DEDICATED COMPLETE 7-PHASE TUTORIAL STRUCTURE              */}
            {/* ========================================================================= */}
            {activeCourse.id === 'beginner' && (
              <div className="space-y-8 text-left">
                
                {/* --------------------------------------------------------------------- */}
                {/* SECTION A: MECHANICAL FUNDAMENTALS & THE CORE TRIGGERS                 */}
                {/* --------------------------------------------------------------------- */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
                    <Compass className="w-5 h-5 text-primary shrink-0" />
                    <div>
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight">
                        Section A: Mechanical Fundamentals & The Core Triggers
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400">
                        Understanding piece anatomy and locking the 4-move triggers into muscle memory.
                      </p>
                    </div>
                  </div>

                  {/* Piece Anatomy Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {BEGINNER_PIECE_ANATOMY.map((piece, pIdx) => (
                      <div 
                        key={pIdx}
                        className="bg-white/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between shadow-sm"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
                              Piece Type
                            </span>
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          </div>
                          <h4 className="font-display font-bold text-base text-slate-900 dark:text-white mb-1.5">
                            {piece.type}
                          </h4>
                          <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                            {piece.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* The 4-Move Triggers Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {BEGINNER_CORE_TRIGGERS.map((trigger) => {
                      const triggerLesson = triggerToLesson(trigger);
                      const isCompleted = completedLessons.includes(triggerLesson.id);

                      return (
                        <div
                          key={trigger.id}
                          className="glass-panel p-5 sm:p-6 border-slate-200/80 dark:border-white/10 flex flex-col justify-between rounded-2xl relative overflow-hidden"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <HandMetal className="w-5 h-5 text-primary shrink-0" />
                                <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                                  {trigger.name}
                                </h4>
                              </div>
                              <span className="font-mono font-bold text-xs sm:text-sm px-2.5 py-1 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                                {trigger.algorithm}
                              </span>
                            </div>

                            {/* Finger Mechanics List */}
                            <div className="space-y-1.5 bg-slate-100/70 dark:bg-white/[0.02] p-3.5 rounded-xl border border-slate-200/80 dark:border-white/5">
                              {trigger.finger_mechanics.map((stepText, sIdx) => (
                                <div key={sIdx} className="text-xs text-slate-700 dark:text-gray-300 flex items-start gap-2 leading-relaxed">
                                  <span className="font-mono font-bold text-primary shrink-0">{sIdx + 1}.</span>
                                  <span>{stepText.replace(/^\d+\.\s*/, '')}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Practice in 3D Button */}
                          <button
                            type="button"
                            onClick={() => setActiveLesson(triggerLesson)}
                            className={clsx(
                              "mt-4 h-10 px-5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none cursor-pointer w-full",
                              isCompleted
                                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-primary/20 hover:border-primary/40 hover:text-primary"
                                : "bg-gradient-to-r from-primary to-secondary text-white btn-glow border border-white/20 hover:opacity-95 shadow-sm"
                            )}
                          >
                            <PlayCircle className="w-4 h-4 shrink-0" />
                            <span>Practice in 3D</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* --------------------------------------------------------------------- */}
                {/* SECTION B: THE 7 PHASES (WITH ALL SUB-CASES)                           */}
                {/* --------------------------------------------------------------------- */}
                <div className="space-y-6">
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
                    <Layers className="w-5 h-5 text-primary shrink-0" />
                    <div>
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight">
                        Section B: The 7 Phases (with All Sub-Cases)
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400">
                        Follow the exact layer-by-layer sequence with orientation shifts and standard insertions.
                      </p>
                    </div>
                  </div>

                  {/* 100% Mathematically Verified Masterclass Banner Card */}
                  {masterSolveLesson && (
                    <div className="glass-panel p-5 sm:p-6 border-primary/30 bg-gradient-to-br from-primary/10 via-secondary/5 to-transparent rounded-2xl relative overflow-hidden">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1.5 max-w-xl">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/30 flex items-center gap-1">
                              <Sparkles className="w-3 h-3" /> 100% Mathematically Verified
                            </span>
                            <span className="text-[10px] font-mono text-slate-600 dark:text-gray-400">
                              7 Consecutive Phases
                            </span>
                          </div>
                          <h4 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                            Full 7-Phase Example Solve Breakdown (Scramble to Solved)
                          </h4>
                          <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                            Watch all 7 phases execute seamlessly on the exact master scramble: from White Cross, to First Layer Corners, Middle Edges, Top Yellow Cross, Edge Alignment, Corner Positioning, and final Corner Twists to reach 100% solved.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveLesson(masterSolveLesson)}
                          className="h-11 px-6 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-primary to-secondary text-white btn-glow border border-white/20 hover:opacity-95 shadow-md flex items-center justify-center gap-2 shrink-0 cursor-pointer min-h-[44px]"
                        >
                          <PlayCircle className="w-4 h-4 shrink-0" />
                          <span>Launch 3D Walkthrough</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 7 Phase Cards */}
                  <div className="space-y-6">
                    {BEGINNER_7_PHASES.map((phase) => (
                      <div
                        key={phase.id}
                        className="glass-panel p-5 sm:p-6 border-slate-200/80 dark:border-white/10 rounded-2xl space-y-4"
                      >
                        {/* Phase Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200/60 dark:border-white/5 pb-3.5">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                                Phase {phase.step_number} of 7
                              </span>
                              {phase.filter_rule && (
                                <span className="text-xs font-mono font-bold text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/30">
                                  {phase.filter_rule}
                                </span>
                              )}
                            </div>
                            <h4 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                              {phase.name}
                            </h4>
                          </div>

                          {/* Orientation Badge */}
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-medium self-start sm:self-auto">
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            <span>{getOrientationBadge(phase.cubeOrientation, phase.step_number === 7)}</span>
                          </div>
                        </div>

                        {/* Phase Goal & Standard Procedure */}
                        <div className="space-y-2">
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-300 font-medium leading-relaxed">
                            <strong className="text-slate-900 dark:text-white">Goal: </strong>{phase.goal}
                          </p>

                          {/* Standard Procedure Numbered List */}
                          <div className="bg-slate-100/70 dark:bg-white/[0.02] p-3.5 rounded-xl border border-slate-200/80 dark:border-white/5 space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 flex items-center gap-1 mb-1">
                              <BookOpen className="w-3 h-3 text-primary" /> Standard Procedure
                            </span>
                            {phase.standard_procedure.map((stepText, sIdx) => (
                              <div key={sIdx} className="text-xs text-slate-700 dark:text-gray-300 flex items-start gap-2 leading-relaxed">
                                <span className="font-mono font-bold text-primary shrink-0">{sIdx + 1}.</span>
                                <span>{stepText.replace(/^\d+\.\s*/, '')}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Sub-Cases Carousel / Responsive Grid */}
                        <div className="pt-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400 block mb-2.5">
                            Sub-Cases & Algorithms ({phase.sub_cases.length})
                          </span>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {phase.sub_cases.map((subCase) => {
                              const lesson = subCaseToLesson(subCase, phase);
                              const isCompleted = completedLessons.includes(lesson.id);

                              return (
                                <div
                                  key={subCase.case_id}
                                  className="bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between shadow-sm group hover:border-primary/30 transition-all min-h-[220px]"
                                >
                                  <div className="space-y-2">
                                    <div className="flex justify-between items-start gap-2">
                                      <h5 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-primary transition-colors leading-snug">
                                        {subCase.name}
                                      </h5>
                                      {isCompleted && (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                      )}
                                    </div>

                                    <p className="text-xs text-slate-600 dark:text-gray-400 leading-relaxed">
                                      {subCase.condition}
                                    </p>

                                    {/* Steps Preview */}
                                    <div className="space-y-1 pt-1">
                                      {subCase.steps.map((st, idx) => (
                                        <div key={idx} className="text-[11px] text-slate-700 dark:text-gray-300 flex items-start gap-1.5 leading-snug">
                                          <span className="text-primary font-bold shrink-0">•</span>
                                          <span className="leading-snug">{st.replace(/^\d+\.\s*/, '')}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>

                                  {/* Bottom Algorithm Chip & Practice Button */}
                                  <div className="flex flex-col gap-2 pt-3 mt-auto">
                                    <span
                                      className="px-2.5 py-1.5 w-full truncate bg-slate-100 dark:bg-black/30 rounded-xl text-[11px] font-mono font-bold text-slate-800 dark:text-gray-200 border border-slate-200/80 dark:border-white/10 select-all text-center"
                                      title={subCase.algorithm}
                                    >
                                      {subCase.algorithm}
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => setActiveLesson(lesson)}
                                      className={clsx(
                                        "h-9 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 select-none cursor-pointer w-full min-h-[38px]",
                                        isCompleted
                                          ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-primary/20 hover:border-primary/40 hover:text-primary"
                                          : "bg-gradient-to-r from-primary to-secondary text-white btn-glow border border-white/20 hover:opacity-95 shadow-sm"
                                      )}
                                    >
                                      <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span>{isCompleted ? "Practice Again" : "Practice in 3D"}</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* --------------------------------------------------------------------- */}
                {/* SECTION C: UNSOLVABLE HARDWARE STATES (PARITY CHECKLIST)               */}
                {/* --------------------------------------------------------------------- */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
                    <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0" />
                    <div>
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight">
                        Section C: Unsolvable Hardware States (Parity Checklist)
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400">
                        If your physical cube displays one of these conditions, it cannot be solved with algorithms alone.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {BEGINNER_PARITY_CHECKLIST.map((parity, pIdx) => (
                      <div
                        key={pIdx}
                        className="bg-rose-500/5 dark:bg-rose-500/10 border border-rose-500/20 rounded-2xl p-5 text-left flex flex-col justify-between shadow-sm relative overflow-hidden"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2 text-rose-500 font-bold text-xs uppercase tracking-wider">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{parity.phase}</span>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-gray-400 block mb-0.5">
                              Symptom
                            </span>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white leading-relaxed">
                              {parity.symptom}
                            </p>
                          </div>

                          <div className="bg-white/80 dark:bg-black/30 p-3 rounded-xl border border-rose-500/15 text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                            <strong className="text-rose-500 font-semibold block mb-0.5">Cause & Fix: </strong>
                            {parity.cause_and_fix}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* ========================================================================= */}
            {/* OTHER COURSES (SIMPLIFIED CFOP, CFOP MASTERY, ROUX, ZZ)                   */}
            {/* ========================================================================= */}
            {activeCourse.id !== 'beginner' && (
              <div className="space-y-5 sm:space-y-6">
                {activeCourse.modules.map((module, mIdx) => (
                  <div
                    key={module.id}
                    className="glass-panel p-4 sm:p-6 border-slate-200/80 dark:border-white/5 text-left w-full overflow-hidden"
                  >
                    <div className="mb-4 sm:mb-5">
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight">
                        Module {mIdx + 1}: {module.title}
                      </h3>
                      <p className="text-slate-600 dark:text-gray-400 text-xs sm:text-sm mt-1 leading-relaxed">
                        {module.description}
                      </p>
                    </div>

                    {/* Horizontal Side-Scrollable Carousel for Module Cases */}
                    <div className="flex flex-row flex-nowrap gap-3.5 overflow-x-auto pb-3 pt-1 snap-x scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-white/10 scrollbar-track-transparent">
                      {module.lessons.map((lesson) => {
                        const isCompleted = completedLessons.includes(lesson.id);

                        return (
                          <div
                            key={lesson.id}
                            className="w-[280px] sm:w-[320px] shrink-0 snap-start bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between group hover:border-primary/30 transition-all shadow-sm min-h-[190px]"
                          >
                            <div>
                              <div className="flex justify-between items-start gap-2 mb-1.5">
                                <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-primary transition-colors leading-snug truncate">
                                  {lesson.title}
                                </h4>
                                {isCompleted && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                )}
                              </div>
                              <p className="text-xs text-slate-600 dark:text-gray-400 line-clamp-2 mb-4 leading-relaxed">
                                {lesson.explanation}
                              </p>
                            </div>

                            {/* Control Box Area with Standardized Fixed Dimensions */}
                            <div className="flex flex-col gap-2.5 mt-auto pt-2 w-full">
                              <span
                                className="px-2.5 py-1.5 w-full truncate bg-slate-100 dark:bg-black/30 rounded-xl text-[11px] font-mono font-bold text-slate-800 dark:text-gray-200 border border-slate-200/80 dark:border-white/10 select-all text-center"
                                title={lesson.algorithm}
                              >
                                {lesson.algorithm}
                              </span>

                              {/* Standardized Action Button */}
                              <button
                                type="button"
                                onClick={() => setActiveLesson(lesson)}
                                className={clsx(
                                  "h-10 px-5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none group/btn cursor-pointer w-full min-h-[44px]",
                                  isCompleted
                                    ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-primary/20 hover:border-primary/40 hover:text-primary"
                                    : "bg-gradient-to-r from-primary to-secondary text-white btn-glow border border-white/20 hover:opacity-95 shadow-sm"
                                )}
                              >
                                {isCompleted ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover/btn:hidden shrink-0" />
                                    <PlayCircle className="w-3.5 h-3.5 text-primary hidden group-hover/btn:inline-block shrink-0" />
                                    <span className="group-hover/btn:hidden">Completed</span>
                                    <span className="hidden group-hover/btn:inline">Practice Again</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Practice</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

          </motion.div>
        </div>
      </div>

      {/* Interactive Modal Tracking Player */}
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
