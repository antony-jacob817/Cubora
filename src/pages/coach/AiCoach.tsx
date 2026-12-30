import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BrainCircuit, Target, Zap, Activity, ShieldAlert,
    CheckCircle2, Circle, ArrowRight, MessageSquareText,
    Map, BarChart3, Clock, RotateCcw, TrendingUp, Minus,
    TrendingDown, Layers, Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageTransition } from '@/components/animations/PageTransition';
import { DraggableStrip } from '@/components/academy/AcademyPrimitives';
import { API_BASE_URL } from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import { useLearningProgress } from '@/hooks/useLearningProgress';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
    analyzeCubingProfile,
    answerCoachPrompt,
    getRankedMethods,
    COACH_PROMPT_PRESETS,
    formatSec,
    type CoachingMethod,
    type CoachPromptId,
    type CoachingDirective,
    type Severity,
    type SolveInput
} from '@/services/coachingEngine';

const CHECKLIST_STORAGE_KEY = 'cubora_coach_drill_checks_v1';

const SEVERITY_META: Record<Severity, { label: string; badgeClass: string; borderClass: string }> = {
    critical: {
        label: 'Critical',
        badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30',
        borderClass: 'border-l-red-500'
    },
    high: {
        label: 'High',
        badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30',
        borderClass: 'border-l-amber-500'
    },
    medium: {
        label: 'Medium',
        badgeClass: 'theme-tint-bg theme-tint-border text-slate-800 dark:text-white border',
        borderClass: 'border-l-primary'
    },
    low: {
        label: 'Optimal',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
        borderClass: 'border-l-emerald-500'
    }
};

function getDirectiveIcon(analyzer: CoachingDirective['analyzer']) {
    switch (analyzer) {
        case 'phase_splits': return Layers;
        case 'volatility': return Activity;
        case 'penalties': return ShieldAlert;
        case 'curriculum': return Map;
        case 'plateau':
        default: return Target;
    }
}

function getTodayKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function loadCheckedDrills(): Record<string, boolean> {
    try {
        const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed?.date !== getTodayKey()) return {};
        return parsed.checked && typeof parsed.checked === 'object' ? parsed.checked : {};
    } catch {
        return {};
    }
}

export default function AiCoach() {
    const { getAuthHeaders, token } = useAuth();
    const { completedLessons } = useLearningProgress();
    const navigate = useNavigate();

    const [isLoading, setIsLoading] = useState(true);
    const [solves, setSolves] = useState<SolveInput[]>([]);
    const [selectedMethod, setSelectedMethod] = useState<CoachingMethod>('Beginner');
    const hasAutoSelectedRef = useRef(false);
    const [mobileTab, setMobileTab] = useState<'directives' | 'qa'>('directives');
    const [activePrompt, setActivePrompt] = useState<CoachPromptId>('biggest_weakness');
    const [checkedDrills, setCheckedDrills] = useState<Record<string, boolean>>(loadCheckedDrills);

    useEffect(() => {
        let isMounted = true;
        const fetchSolves = async () => {
            setIsLoading(true);
            try {
                const headers = getAuthHeaders();
                const res = await fetch(`${API_BASE_URL}/solves?sessionId=all`, { headers });
                const data = await res.json();
                if (!isMounted) return;
                if (data?.success && Array.isArray(data.data)) {
                    const active = data.data.filter((s: SolveInput) => !s.isDeleted);
                    setSolves(active);
                    if (!hasAutoSelectedRef.current) {
                        hasAutoSelectedRef.current = true;
                        const ranked = getRankedMethods(active);
                        setSelectedMethod(ranked[0] && ranked[0].validCount > 0 ? ranked[0].method : 'Beginner');
                    }
                }
            } catch (err) {
                console.error('Failed to load solves for Neural Coach:', err);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };
        fetchSolves();
        return () => {
            isMounted = false;
        };
    }, [token, getAuthHeaders]);

    const report = useMemo(
        () => analyzeCubingProfile({ solves, completedLessonIds: completedLessons, methodFilter: selectedMethod }),
        [solves, completedLessons, selectedMethod]
    );

    const activeAnswer = useMemo(
        () => answerCoachPrompt(activePrompt, report),
        [activePrompt, report]
    );

    const handleSelectMethod = useCallback((next: CoachingMethod) => {
        hasAutoSelectedRef.current = true;
        setSelectedMethod(next);
        setActivePrompt('biggest_weakness');
    }, []);

    const activePhaseGroup = report.phaseBenchmarkGroups[0] || null;

    const persistChecks = useCallback((next: Record<string, boolean>) => {
        setCheckedDrills(next);
        try {
            localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify({ date: getTodayKey(), checked: next }));
        } catch {
            // Ignore storage quota issues
        }
    }, []);

    const toggleDrill = useCallback((id: string) => {
        setCheckedDrills((prev) => {
            const next = { ...prev, [id]: !prev[id] };
            try {
                localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify({ date: getTodayKey(), checked: next }));
            } catch {
                // Ignore storage quota issues
            }
            return next;
        });
    }, []);

    const completedDrillCount = report.drills.filter((d) => checkedDrills[d.id]).length;
    const totalDrillMinutes = report.drills.reduce((sum, d) => sum + d.durationMinutes, 0);

    const MomentumIcon =
        report.momentum === 'accelerating' ? TrendingUp
            : report.momentum === 'plateaued' ? TrendingDown
                : Minus;

    return (
        <PageTransition className="w-full max-w-[1400px] mx-auto px-1 sm:px-0 pt-2 sm:pt-4 pb-16 sm:pb-20 space-y-5 sm:space-y-6 mobile-landscape:px-safe">
            {/* Header Strip */}
            <header className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
                            <BrainCircuit className="w-6 h-6 sm:w-7 sm:h-7 text-primary shrink-0" />
                            Neural Coach
                        </h1>
                        <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm mt-1 leading-relaxed">
                            {isLoading
                                ? 'Loading your solve telemetry and Academy progress...'
                                : report.validSolves === 0
                                    ? `No ${selectedMethod} solves recorded yet • ${report.curriculumStats.completedCount}/${report.curriculumStats.totalCount} ${report.curriculumStats.courseLabel} lessons complete.`
                                    : `Deterministic diagnostics across ${report.validSolves} valid ${selectedMethod} solve${report.validSolves === 1 ? '' : 's'} and ${report.curriculumStats.completedCount}/${report.curriculumStats.totalCount} ${report.curriculumStats.courseLabel} lessons.`}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                        <span className="inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-[10px] font-mono font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-gray-200">
                            <span className={clsx(
                                'h-2 w-2 rounded-full',
                                isLoading ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                            )} />
                            {isLoading ? 'Syncing Solves' : 'Local Engine Ready'}
                        </span>
                    </div>
                </div>

                {/* Method Scope Pill Bar (matches Cube Academy phase switcher 1:1) */}
                {!isLoading && (
                    <div className="glass-panel rounded-2xl p-1.5 sm:p-2">
                        <DraggableStrip className="gap-1.5" scrollStep={240}>
                            {report.methodCounts.map((info) => {
                                const method = info.method;
                                const count = info.validCount;
                                const isActive = selectedMethod === method;
                                const isEmpty = count === 0;
                                return (
                                    <Button
                                        key={method}
                                        type="button"
                                        variant={isActive ? 'glow' : 'ghost'}
                                        size="sm"
                                        onClick={() => handleSelectMethod(method)}
                                        className={clsx(
                                            '!w-auto shrink-0 snap-start rounded-xl px-3.5 py-2 text-xs whitespace-nowrap btn-glow-compact',
                                            isActive
                                                ? 'shadow-sm ring-1 ring-inset ring-white/20'
                                                : isEmpty
                                                    ? 'text-slate-400 dark:text-gray-500 opacity-75 hover:opacity-100'
                                                    : 'text-slate-600 dark:text-gray-300'
                                        )}
                                    >
                                        <span>{method}</span>
                                        <span
                                            className={clsx(
                                                'text-[10px] font-mono px-1.5 py-0.5 rounded-full',
                                                isActive
                                                    ? 'bg-white/20 text-white'
                                                    : 'bg-slate-200/70 dark:bg-white/10 text-slate-500 dark:text-gray-400'
                                            )}
                                        >
                                            {count}
                                        </span>
                                    </Button>
                                );
                            })}
                        </DraggableStrip>
                    </div>
                )}

                {/* Compact KPI Strip */}
                {!isLoading && report.validSolves > 0 && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                        <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-1 border-t-2 border-t-primary">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                                Active Method
                            </span>
                            <span className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                                {selectedMethod}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                {report.validSolves} solve{report.validSolves === 1 ? '' : 's'} • {report.primaryMethodSplitCount} split
                            </span>
                        </div>

                        <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-1 border-t-2 border-t-primary">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                                Avg / PB
                            </span>
                            <span className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white font-mono">
                                {formatSec(report.globalAvgMs, 3)}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                PB {formatSec(report.pbMs, 3)} • Cur Ao5 {formatSec(report.recentAo5Ms, 3)}
                            </span>
                        </div>

                        <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-1 border-t-2 border-t-primary">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                                Consistency
                            </span>
                            <div className="flex items-baseline gap-2">
                                <span className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                                    Grade {report.consistencyGrade}
                                </span>
                                {report.validSolves >= 3 && (
                                    <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                        {report.cvPercent.toFixed(1)}% CV
                                    </span>
                                )}
                            </div>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                {report.spikeCount} spike{report.spikeCount === 1 ? '' : 's'} (last {report.recentWindowSize})
                            </span>
                        </div>

                        <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-1 border-t-2 border-t-primary">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                                Next Barrier
                            </span>
                            <div className="flex items-center gap-1.5">
                                <span className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                                    {report.nextBarrierLabel}
                                </span>
                                <MomentumIcon className={clsx(
                                    'w-4 h-4 shrink-0',
                                    report.momentum === 'accelerating' ? 'text-emerald-500'
                                        : report.momentum === 'plateaued' || report.momentumDeltaPct < -0.5 ? 'text-amber-500'
                                            : 'text-slate-400'
                                )} />
                            </div>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                {report.momentumLabel}
                            </span>
                        </div>
                    </div>
                )}
            </header>

            <AnimatePresence mode="wait">
                {isLoading ? (
                    <motion.div
                        key="loading"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="glass-panel rounded-2xl p-8 flex flex-col items-center justify-center min-h-[300px] text-center gap-3"
                    >
                        <BrainCircuit className="w-10 h-10 text-primary animate-pulse" />
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                            Computing Coaching Profile
                        </h2>
                        <p className="text-xs font-mono text-slate-500 dark:text-gray-400">
                            Reading solve history and Academy progress...
                        </p>
                    </motion.div>
                ) : report.validSolves === 0 ? (
                    <motion.div
                        key={`empty-${selectedMethod}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="glass-panel rounded-2xl p-6 sm:p-10 flex flex-col items-center text-center gap-4"
                    >
                        <div className="w-14 h-14 rounded-2xl theme-tint-bg border theme-tint-border flex items-center justify-center">
                            <Target className="w-7 h-7 text-primary" />
                        </div>
                        <div className="space-y-1.5 max-w-md">
                            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                                No {selectedMethod} Solves Yet
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed">
                                Switch the Practice Timer to {selectedMethod} and log solves to unlock phase benchmarks, variance scoring, and tailored Q&amp;A. You already have {report.curriculumStats.completedCount}/{report.curriculumStats.totalCount} {report.curriculumStats.courseLabel} lessons done.
                            </p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto pt-1">
                            <Button
                                variant="glow"
                                className="w-full sm:w-auto h-10 px-6 text-xs font-bold uppercase tracking-wider justify-center gap-1.5"
                                onClick={() => navigate('/practice')}
                            >
                                <span>Start {selectedMethod} Session</span>
                                <ArrowRight className="w-4 h-4" />
                            </Button>
                            <Button
                                variant="secondary"
                                className="w-full sm:w-auto h-10 px-5 text-xs font-bold justify-center gap-1.5"
                                onClick={() => navigate(`/learn?method=${report.methodCourseId}`)}
                            >
                                <span>Open {selectedMethod} in Academy</span>
                            </Button>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key={`ready-${selectedMethod}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-4 sm:space-y-5"
                    >
                        {report.isSmallSample && (
                            <div className="rounded-2xl px-4 py-2.5 theme-tint-bg border theme-tint-border flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-800 dark:text-white">
                                    Small sample: {report.validSolves} {selectedMethod} solve{report.validSolves === 1 ? '' : 's'} — log 5+ for full variance &amp; momentum grading.
                                </span>
                                <button
                                    type="button"
                                    onClick={() => navigate('/practice')}
                                    className="font-mono font-bold text-primary hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                    Log more <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        )}
                        {/* Mobile Segmented Tabs */}
                        <div className="lg:hidden glass-panel rounded-2xl p-1.5 grid grid-cols-2 gap-1.5">
                            <button
                                type="button"
                                onClick={() => setMobileTab('directives')}
                                className={clsx(
                                    'rounded-xl py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-[background-color,color,border-color] duration-200 cursor-pointer',
                                    mobileTab === 'directives'
                                        ? 'theme-tint-bg border theme-tint-border text-slate-900 dark:text-white'
                                        : 'text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                                )}
                            >
                                <Target className="w-3.5 h-3.5 shrink-0" />
                                <span>Directives &amp; Drills</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setMobileTab('qa')}
                                className={clsx(
                                    'rounded-xl py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-[background-color,color,border-color] duration-200 cursor-pointer',
                                    mobileTab === 'qa'
                                        ? 'theme-tint-bg border theme-tint-border text-slate-900 dark:text-white'
                                        : 'text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                                )}
                            >
                                <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
                                <span>Coach Q&amp;A</span>
                            </button>
                        </div>

                        {/* Main Desktop 2-Column Split */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                            {/* LEFT COLUMN (7 cols): Directives + Phase Bars + Curriculum Progress */}
                            <div className={clsx(
                                'lg:col-span-7 flex flex-col gap-5',
                                mobileTab === 'qa' && 'hidden lg:flex'
                            )}>
                                {/* Ranked Directives */}
                                <section className="space-y-3">
                                    <div className="flex items-center justify-between gap-2 px-0.5">
                                        <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                                            <Target className="w-4 h-4 text-primary" />
                                            Priority Directives
                                        </h2>
                                        <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                            {report.directives.length} ranked
                                        </span>
                                    </div>

                                    {report.readiness === 'calibrating' && (
                                        <div className="glass-panel rounded-2xl p-4 space-y-2">
                                            <div className="flex items-center justify-between text-xs font-mono">
                                                <span className="font-semibold text-slate-700 dark:text-gray-200">
                                                    Baseline Calibration Progress
                                                </span>
                                                <span className="text-slate-500 dark:text-gray-400">
                                                    {report.validSolves} / 5
                                                </span>
                                            </div>
                                            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                                                    style={{ width: `${Math.min(100, (report.validSolves / 5) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-3">
                                        {report.directives.map((dir) => {
                                            const meta = SEVERITY_META[dir.severity];
                                            const Icon = getDirectiveIcon(dir.analyzer);
                                            return (
                                                <div
                                                    key={dir.id}
                                                    className={clsx(
                                                        'glass-panel rounded-2xl p-4 sm:p-5 border-l-4 flex flex-col gap-3',
                                                        meta.borderClass
                                                    )}
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <div className="w-8 h-8 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                                                                <Icon className="w-4 h-4 text-primary" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                                                                    {dir.title}
                                                                </h3>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <span className={clsx('px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider', meta.badgeClass)}>
                                                                {meta.label}
                                                            </span>
                                                            <Badge
                                                                variant="outline"
                                                                className="px-2 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-gray-200"
                                                            >
                                                                {dir.metricBadge}
                                                            </Badge>
                                                        </div>
                                                    </div>

                                                    <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed whitespace-normal">
                                                        {dir.summary}
                                                    </p>

                                                    <div className="flex items-center justify-end pt-0.5">
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => navigate(dir.targetRoute)}
                                                            className="!w-auto h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl"
                                                        >
                                                            <span>{dir.ctaLabel}</span>
                                                            <ArrowRight className="w-3.5 h-3.5" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>

                                {/* Phase Efficiency Bars */}
                                <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                        <div className="min-w-0">
                                            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                                                <BarChart3 className="w-4 h-4 text-primary shrink-0" />
                                                <span className="truncate">
                                                    Phase Efficiency vs Target ({selectedMethod})
                                                </span>
                                            </h2>
                                            <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400 mt-0.5">
                                                {activePhaseGroup
                                                    ? `${activePhaseGroup.splitCount} ${selectedMethod} split solve${activePhaseGroup.splitCount === 1 ? '' : 's'}`
                                                    : `0 ${selectedMethod} split solves`}
                                            </p>
                                        </div>
                                    </div>

                                    {activePhaseGroup && activePhaseGroup.benchmarks.length > 0 ? (
                                        <div className="space-y-3.5">
                                            {activePhaseGroup.benchmarks.map((b) => {
                                                const isBottleneck = activePhaseGroup.weakestPhase?.phase === b.phase && b.deltaPct > 0;
                                                const barColor =
                                                    b.status === 'critical' ? 'bg-red-500'
                                                        : b.status === 'high' ? 'bg-amber-500'
                                                            : b.status === 'watch' ? 'bg-primary'
                                                                : 'bg-emerald-500';
                                                const widthPct = Math.min(100, Math.max(4, b.actualSharePct));
                                                const targetPosPct = Math.min(98, Math.max(2, b.targetSharePct));
                                                return (
                                                    <div key={b.phase} className="space-y-1.5">
                                                        <div className="flex items-center justify-between gap-2 text-xs">
                                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                                                <span className="font-semibold text-slate-900 dark:text-white">
                                                                    {b.phase}
                                                                </span>
                                                                {isBottleneck && (
                                                                    <span className={clsx(
                                                                        'px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider border',
                                                                        b.status === 'critical'
                                                                            ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                                                                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                                                    )}>
                                                                        Bottleneck
                                                                    </span>
                                                                )}
                                                                <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                                                    {formatSec(b.actualMs, 3)} / {formatSec(b.targetMs, 3)} target
                                                                </span>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(b.academyRoute)}
                                                                className="text-[11px] font-mono font-semibold text-primary hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                                                            >
                                                                {b.deltaPct >= 0 ? `+${b.deltaPct.toFixed(1)}%` : `${b.deltaPct.toFixed(1)}%`}
                                                                <ArrowRight className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                        <div className="relative w-full h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-visible">
                                                            <div
                                                                className={clsx('h-full rounded-full transition-[width] duration-300', barColor)}
                                                                style={{ width: `${widthPct}%` }}
                                                            />
                                                            <div
                                                                title={`Target share: ${b.targetSharePct}%`}
                                                                className="absolute top-[-2px] bottom-[-2px] w-0.5 bg-slate-900/70 dark:bg-white/80 rounded-full"
                                                                style={{ left: `${targetPosPct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="rounded-xl p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="space-y-0.5">
                                                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-gray-200">
                                                    Split timestamps not recorded yet
                                                </p>
                                                <p className="text-xs text-slate-500 dark:text-gray-400">
                                                    Toggle Phase Tracking inside the Practice Timer to compare Cross/F2L/OLL/PLL shares against pro targets.
                                                </p>
                                            </div>
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => navigate('/practice')}
                                                className="!w-auto shrink-0 h-9 px-3.5 text-xs font-bold gap-1.5"
                                            >
                                                <span>Open Practice Timer</span>
                                                <ArrowRight className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    )}
                                </section>

                                {/* Academy Curriculum Focus */}
                                <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                                            <Map className="w-4 h-4 text-primary" />
                                            Recommended Track: {report.curriculumStats.courseLabel}
                                        </h2>
                                        <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                                            {report.curriculumStats.completedCount}/{report.curriculumStats.totalCount} ({report.curriculumStats.pct}%)
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 gap-2.5">
                                        {report.curriculumStats.phases.map((p) => {
                                            const pct = p.totalCount > 0 ? Math.round((p.completedCount / p.totalCount) * 100) : 0;
                                            const done = p.completedCount >= p.totalCount && p.totalCount > 0;
                                            const isNext = p.phaseId === report.curriculumStats.nextPhaseId && !done;
                                            return (
                                                <button
                                                    key={p.phaseId}
                                                    type="button"
                                                    onClick={() => navigate(`/learn?method=${report.curriculumStats.courseId}&phase=${p.phaseId}&lesson=${p.sampleLessonId}`)}
                                                    className={clsx(
                                                        'rounded-xl p-3 text-left border transition-[background-color,border-color] duration-200 flex flex-col gap-2 cursor-pointer',
                                                        isNext
                                                            ? 'theme-tint-bg theme-tint-border'
                                                            : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                                                    )}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                            {p.title}
                                                        </span>
                                                        <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 shrink-0">
                                                            {p.completedCount}/{p.totalCount}
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                                                        <div
                                                            className={clsx('h-full rounded-full', done ? 'bg-emerald-500' : 'bg-primary')}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </section>
                            </div>

                            {/* RIGHT COLUMN (5 cols): 15-Min Drill Checklist + Instant Q&A */}
                            <div className="lg:col-span-5 flex flex-col gap-5">
                                {/* 15-Minute Drill Checklist */}
                                <section className={clsx(
                                    'glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5',
                                    mobileTab === 'qa' && 'hidden lg:block'
                                )}>
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                                                <Clock className="w-4 h-4 text-primary shrink-0" />
                                                {totalDrillMinutes}-Min Drill Checklist
                                            </h2>
                                            <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400 mt-0.5">
                                                {completedDrillCount}/{report.drills.length} completed today
                                            </p>
                                        </div>
                                        {completedDrillCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => persistChecks({})}
                                                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                                title="Reset today's checklist"
                                                aria-label="Reset today's checklist"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    <div className="space-y-2.5">
                                        {report.drills.map((drill) => {
                                            const checked = Boolean(checkedDrills[drill.id]);
                                            return (
                                                <div
                                                    key={drill.id}
                                                    className={clsx(
                                                        'rounded-xl p-3 border transition-[background-color,border-color,opacity] duration-200 flex items-start gap-2.5',
                                                        checked
                                                            ? 'bg-emerald-500/5 border-emerald-500/25 opacity-80'
                                                            : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10'
                                                    )}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleDrill(drill.id)}
                                                        className="mt-0.5 shrink-0 text-slate-400 hover:text-primary cursor-pointer"
                                                        aria-label={`Mark ${drill.title} as ${checked ? 'incomplete' : 'complete'}`}
                                                    >
                                                        {checked ? (
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                        ) : (
                                                            <Circle className="w-4 h-4" />
                                                        )}
                                                    </button>

                                                    <div className="flex-1 min-w-0 space-y-1">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <span className={clsx(
                                                                'text-xs sm:text-sm font-bold leading-snug',
                                                                checked ? 'line-through text-slate-500 dark:text-gray-400' : 'text-slate-900 dark:text-white'
                                                            )}>
                                                                {drill.title}
                                                            </span>
                                                            <span className="text-[10px] font-mono text-slate-500 dark:text-gray-400 shrink-0">
                                                                {drill.durationLabel}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 dark:text-gray-400 leading-snug">
                                                            {drill.why}
                                                        </p>
                                                        <div className="flex items-center justify-between gap-2 pt-1">
                                                            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-200">
                                                                {drill.impactLabel}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(drill.targetRoute)}
                                                                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                                                            >
                                                                Launch <ArrowRight className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>

                                {/* Instant Coach Q&A Panel */}
                                <section className={clsx(
                                    'glass-panel rounded-2xl p-4 sm:p-5 space-y-4',
                                    mobileTab === 'directives' && 'hidden lg:block'
                                )}>
                                    <div className="flex items-center justify-between gap-2">
                                        <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                                            <MessageSquareText className="w-4 h-4 text-primary shrink-0" />
                                            Instant Coach Q&amp;A
                                        </h2>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
                                            <Sparkles className="w-3 h-3 text-primary" /> Local
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                        {COACH_PROMPT_PRESETS.map((preset) => {
                                            const active = preset.id === activePrompt;
                                            return (
                                                <button
                                                    key={preset.id}
                                                    type="button"
                                                    onClick={() => setActivePrompt(preset.id)}
                                                    className={clsx(
                                                        'px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-[background-color,border-color,color] duration-150 cursor-pointer',
                                                        active
                                                            ? 'theme-tint-bg theme-tint-border text-slate-900 dark:text-white'
                                                            : 'bg-slate-100/80 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                                                    )}
                                                >
                                                    {preset.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="rounded-xl p-4 bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-primary">
                                                <Zap className="w-3 h-3" />
                                                Diagnostic Answer
                                            </div>
                                            <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                                                {activeAnswer.headline}
                                            </h3>
                                            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-gray-300 leading-relaxed whitespace-normal">
                                                {activeAnswer.body}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            {activeAnswer.metricsUsed.map((m) => (
                                                <span
                                                    key={m}
                                                    className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-white dark:bg-black/30 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300"
                                                >
                                                    {m}
                                                </span>
                                            ))}
                                        </div>

                                        {(activeAnswer.actionLabel || activeAnswer.secondaryLabel) && (
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                {activeAnswer.actionLabel && activeAnswer.actionRoute && (
                                                    <Button
                                                        variant="glow"
                                                        size="sm"
                                                        onClick={() => navigate(activeAnswer.actionRoute!)}
                                                        className="!w-auto h-9 px-3.5 text-xs font-bold gap-1.5"
                                                    >
                                                        <span>{activeAnswer.actionLabel}</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                    </Button>
                                                )}
                                                {activeAnswer.secondaryLabel && activeAnswer.secondaryRoute && (
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => navigate(activeAnswer.secondaryRoute!)}
                                                        className="!w-auto h-9 px-3.5 text-xs font-bold"
                                                    >
                                                        {activeAnswer.secondaryLabel}
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </section>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </PageTransition>
    );
}
