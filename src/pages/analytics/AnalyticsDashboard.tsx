import { useState, useEffect, useRef, useMemo } from 'react';
import { API_BASE_URL } from '@/utils/api';
import { 
  Activity, Target, Brain, ChevronDown, ArrowRight,
  AlertTriangle, Zap, BarChart3, Trophy, Award, Crown,
  Gauge, Timer, Crosshair, Layers, GitCompare, Check
} from 'lucide-react';
import { 
  Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, CartesianGrid, ComposedChart, Rectangle,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import { PageTransition } from '@/components/animations/PageTransition';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useDeviceProfile } from '@/hooks/useDeviceProfile';
import { useAnchoredChartTooltip, AnchoredChartTooltip } from '@/components/charts/AnchoredChartTooltip';
import { useLearningProgress } from '@/hooks/useLearningProgress';
import { analyzeCubingProfile, calcConsistencyGrade, formatSec } from '@/services/coachingEngine';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { motion } from 'framer-motion';

const CustomTooltip = ({ active, payload, label, activeColor }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="w-[196px] px-3 py-2.5 rounded-xl bg-white/95 dark:bg-[#141519]/95 border border-primary/30 shadow-[0_10px_28px_rgba(0,0,0,0.3)] relative overflow-hidden flex flex-col outline-none z-50">
        <div className={`absolute left-0 top-0 bottom-0 w-1 shadow-[0_0_10px_currentColor] text-primary ${!activeColor || activeColor === 'var(--color-primary)' ? 'bg-primary' : ''}`} style={activeColor && activeColor !== 'var(--color-primary)' ? { backgroundColor: activeColor } : {}} />
          <div className="flex justify-between items-center mb-1.5 border-b border-slate-200/50 dark:border-white/5 pb-1 gap-2">
            <span className="text-[9px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest pl-1.5 truncate">
                {label}
            </span>
            {payload[0]?.payload?.method && (
                <span className="text-[9px] font-mono font-bold text-slate-400 dark:text-gray-500 bg-slate-100 dark:bg-white/[0.05] px-1.5 py-0.5 rounded uppercase leading-none shrink-0">
                    {payload[0].payload.method}
                </span>
            )}
         </div>
        {[...payload].sort((a, b) => a.name === 'Target Time' ? -1 : b.name === 'Target Time' ? 1 : 0).map((entry: any, index: number) => {
          let color = entry.color;
          if (entry.name === 'Solve Time' && activeColor) {
              color = activeColor;
          } else if (entry.name === 'Your Avg Time') {
              color = entry.payload.time > entry.payload.target ? '#EF4444' : '#10B981';
          }
          
          const isAccent = entry.name === 'Target Time' || (entry.name === 'Solve Time' && (!activeColor || activeColor === 'var(--color-primary)'));
            
          return (
            <div key={index} className="flex items-center gap-2 mb-1.5 last:mb-0 pl-1.5 min-w-0">
                <div 
                    className={`w-1.5 h-1.5 rounded-full shadow-sm shrink-0 ${isAccent ? 'bg-primary text-primary' : ''}`} 
                    style={isAccent ? { boxShadow: '0 0 6px currentColor' } : { backgroundColor: color, boxShadow: `0 0 6px ${color}` }} 
                />
                <span className="text-slate-900 dark:text-white font-mono font-bold text-xs sm:text-sm leading-none whitespace-nowrap shrink-0">
                    {typeof entry.value === 'number' ? entry.value : entry.value}
                    {entry.name.includes('Efficiency') ? '%' : 's'}
                </span>
                <span className="text-slate-500 dark:text-gray-500 text-[10px] font-bold uppercase tracking-wider leading-none truncate">{entry.name}</span>
            </div>
          )
        })}
      </div>
    );
  }
  return null;
};

const CustomRadarTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="w-[196px] px-3 py-2.5 rounded-xl bg-white/95 dark:bg-[#141519]/95 border border-primary/30 shadow-[0_10px_28px_rgba(0,0,0,0.3)] relative overflow-hidden flex flex-col outline-none z-50">
        <div className="absolute left-0 top-0 bottom-0 w-1 shadow-[0_0_10px_currentColor] text-primary bg-primary" />
        <div className="flex justify-between items-center mb-1.5 border-b border-slate-200/50 dark:border-white/5 pb-1 gap-2">
            <span className="text-[9px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest pl-1.5 truncate">
                {label}
            </span>
        </div>
        <div className="flex flex-col gap-2 min-w-0">
            {payload.map((entry: any, index: number) => {
              const mName = entry.dataKey;
              if (mName === 'Target') {
                return (
                  <div key={index} className="flex items-center justify-between gap-2 pl-1.5 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                       <div className="w-1.5 h-1.5 rounded-full shadow-sm bg-primary text-primary shrink-0" style={{ boxShadow: '0 0 6px currentColor' }} />
                       <span className="text-[10px] font-bold text-slate-500 uppercase leading-none truncate">Target Ideal</span>
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white leading-none shrink-0">100%</span>
                  </div>
                );
              }
              const specificPhase = entry.payload[`${mName}Name`] || label;
              const realTime = entry.payload[`${mName}Time`];
              return (
                <div key={index} className="flex items-center justify-between gap-2 pl-1.5 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-1.5 h-1.5 rounded-full shadow-sm shrink-0" style={{ backgroundColor: entry.color, boxShadow: `0 0 6px ${entry.color}` }} />
                        <div className="flex flex-col min-w-0">
                            <span className="text-[10px] font-bold text-slate-700 dark:text-gray-300 uppercase leading-none truncate">{mName}</span>
                            <span className="text-[9px] text-slate-400 dark:text-gray-500 font-medium leading-none mt-0.5 truncate">{specificPhase}</span>
                        </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                        <span className="text-xs font-bold text-slate-900 dark:text-white leading-none">{entry.value}%</span>
                        {realTime && <span className="text-[9px] text-slate-400 font-mono mt-0.5">{realTime}s</span>}
                    </div>
                </div>
              )
            })}
        </div>
      </div>
    );
  }
  return null;
};

const Skeleton = ({ className }: { className: string }) => (
  <div className={`animate-pulse bg-slate-200 dark:bg-white/5 rounded-2xl ${className}`} />
);

interface SolveRecord {
  _id: string;
  timeMs: number;
  scramble: string;
  method: string;
  penalty: string;
  date: string;
  sessionId?: string;
  phaseSplits?: Record<string, number>;
}

export default function AnalyticsDashboard() {
  const { getAuthHeaders } = useAuth();
  const { isDarkMode } = useTheme();
  const { isTouchPrimary } = useDeviceProfile();
  const { completedLessons } = useLearningProgress();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  
  const [activeTab, setActiveTab] = useState<'trajectory' | 'phases' | 'comparison'>('trajectory');

  const [timeframe, setTimeframe] = useState('7D');
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);
  const timeDropdownRef = useRef<HTMLDivElement>(null);

  const [chartSession, setChartSession] = useState('');
  const [isChartSessionDropdownOpen, setIsChartSessionDropdownOpen] = useState(false);
  const chartSessionDropdownRef = useRef<HTMLDivElement>(null);

  const [phaseMethod, setPhaseMethod] = useState('CFOP');
  const [isPhaseMethodDropdownOpen, setIsPhaseMethodDropdownOpen] = useState(false);
  const phaseMethodDropdownRef = useRef<HTMLDivElement>(null);

  const chartScrollRef = useRef<HTMLDivElement>(null);
  const timelineOuterRef = useRef<HTMLDivElement>(null);
  const phaseOuterRef = useRef<HTMLDivElement>(null);
  const radarOuterRef = useRef<HTMLDivElement>(null);
  const [isDraggingChart, setIsDraggingChart] = useState(false);
  const chartDraggingRef = useRef(false);
  const chartPointerDownRef = useRef(false);
  const chartLastScrollLeftRef = useRef(0);
  const [chartStartX, setChartStartX] = useState(0);
  const [chartScrollLeftValue, setChartScrollLeftValue] = useState(0);
  const [isChartScrolling, setIsChartScrolling] = useState(false);
  const chartScrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const timelineTooltip = useAnchoredChartTooltip({
    containerRef: timelineOuterRef,
    isTouchPrimary,
    isDraggingRef: chartDraggingRef
  });
  const phaseTooltip = useAnchoredChartTooltip({
    containerRef: phaseOuterRef,
    isTouchPrimary
  });
  const radarTooltip = useAnchoredChartTooltip({
    containerRef: radarOuterRef,
    isTouchPrimary
  });

  const [isMobile, setIsMobile] = useState(false);
  const [hiddenMethods, setHiddenMethods] = useState<string[]>([]);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (timeDropdownRef.current && !timeDropdownRef.current.contains(event.target as Node)) setIsTimeDropdownOpen(false);
            if (chartSessionDropdownRef.current && !chartSessionDropdownRef.current.contains(event.target as Node)) setIsChartSessionDropdownOpen(false);
            if (phaseMethodDropdownRef.current && !phaseMethodDropdownRef.current.contains(event.target as Node)) setIsPhaseMethodDropdownOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
  }, []);

  const handleChartScroll = () => {
    const currentLeft = chartScrollRef.current?.scrollLeft ?? 0;
    if (Math.abs(currentLeft - chartLastScrollLeftRef.current) <= 1) return;
    chartLastScrollLeftRef.current = currentLeft;
    timelineTooltip.clear();
    setIsChartScrolling(true);
    if (chartScrollTimeout.current) clearTimeout(chartScrollTimeout.current);
    chartScrollTimeout.current = setTimeout(() => setIsChartScrolling(false), 150);
  };
  const handleChartMouseDown = (e: any) => {
    if (!chartScrollRef.current || e.button !== 0 || isTouchPrimary) return;
    chartPointerDownRef.current = true;
    setChartStartX(e.pageX - chartScrollRef.current.offsetLeft);
    setChartScrollLeftValue(chartScrollRef.current.scrollLeft);
  };
  const handleChartMouseLeave = () => {
    chartPointerDownRef.current = false;
    chartDraggingRef.current = false;
    setIsDraggingChart(false);
  };
  const handleChartMouseUp = () => {
    chartPointerDownRef.current = false;
    chartDraggingRef.current = false;
    setIsDraggingChart(false);
  };
  const handleChartMouseMove = (e: any) => {
    if (!chartPointerDownRef.current || !chartScrollRef.current) return;
    const x = e.pageX - chartScrollRef.current.offsetLeft;
    const delta = x - chartStartX;
    if (!chartDraggingRef.current && Math.abs(delta) <= 6) return;
    if (!chartDraggingRef.current) {
      chartDraggingRef.current = true;
      setIsDraggingChart(true);
      timelineTooltip.clear();
    }
    e.preventDefault();
    const walk = delta * 1.5;
    chartScrollRef.current.scrollLeft = chartScrollLeftValue - walk;
  };

  const [solves, setSolves] = useState<SolveRecord[]>([]);
  const coachReport = useMemo(
    () => analyzeCubingProfile({ solves, completedLessonIds: completedLessons }),
    [solves, completedLessons]
  );
  useEffect(() => {
    const fetchData = async () => {
      try {
        const headers = getAuthHeaders();
        const solvesRes = await fetch(`${API_BASE_URL}/solves?sessionId=all`, { headers }); 
        const solvesData = await solvesRes.json();
        if (solvesData.success) setSolves(solvesData.data.filter((s: any) => !s.isDeleted));
      } catch (err) {
        console.error('Failed to load analytics data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const uniqueSessions = useMemo(() => {
        const savedSessionsStr = localStorage.getItem('cubora_practice_sessions');
        const savedSessions: string[] = savedSessionsStr ? JSON.parse(savedSessionsStr) : [];
        const baseSessions = savedSessions.length > 0 ? savedSessions : ['Session 1'];
        const solvesSessions = Array.from(new Set(solves.map(s => s.sessionId || 'Session 1')));
        const combined = Array.from(new Set([...baseSessions, ...solvesSessions]));
        
        const sessionEarliestDates: Record<string, number> = {};
        solves.forEach(s => {
            const sess = s.sessionId || 'Session 1';
            const time = s.date ? new Date(s.date).getTime() : 0;
            if (time > 0) {
                if (!sessionEarliestDates[sess] || time < sessionEarliestDates[sess]) {
                    sessionEarliestDates[sess] = time;
                }
            }
        });
        
        return [...combined].sort((a, b) => {
            const idxA = savedSessions.indexOf(a);
            const idxB = savedSessions.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return (sessionEarliestDates[a] || Infinity) - (sessionEarliestDates[b] || Infinity);
        });
  }, [solves]);

  useEffect(() => {
    if (uniqueSessions.length > 0 && (!chartSession || !uniqueSessions.includes(chartSession))) {
        setChartSession(uniqueSessions[0]);
    }
  }, [uniqueSessions, chartSession]);

  const calcRollingBest = (times: number[], count: number, isAo: boolean) => {
    if (times.length < count) return null;
    let best = Infinity;
    for (let i = count; i <= times.length; i++) {
        const window = times.slice(i - count, i);
        let val;
        if (isAo) {
            const sorted = [...window].sort((a, b) => a - b);
            const trim = Math.max(1, Math.ceil(count * 0.05));
            const trimmed = sorted.slice(trim, -trim);
            val = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
        } else {
            val = window.reduce((a, b) => a + b, 0) / window.length;
        }
        if (val < best) best = val;
    }
    return parseFloat((best / 1000).toFixed(3));
  };

  const IDEALS: Record<string, Record<string, number>> = {
      'CFOP': { 'Cross': 0.12, 'F2L': 0.50, 'OLL': 0.17, 'PLL': 0.21 },
      'Simplified CFOP': { 'Cross': 0.15, 'F2L': 0.55, 'OLL': 0.15, 'PLL': 0.15 },
      'Roux': { 'First Block': 0.25, 'Second Block': 0.30, 'CMLL': 0.15, 'LSE': 0.30 },
      'ZZ': { 'EOLine': 0.12, 'Z2L': 0.55, 'LL': 0.33 },
      'Beginner': { 'First Layer': 0.30, 'Second Layer': 0.35, 'Third Layer': 0.35 }
  };

  const METHOD_COLORS: Record<string, string> = {
      'CFOP': 'var(--color-primary, #3B82F6)',
      'Simplified CFOP': '#00E5FF',
      'Roux': '#10B981',
      'ZZ': '#F97316',
      'Beginner': '#E11D48'
  };

  const toggleMethodInLegend = (m: string) => {
      setHiddenMethods(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
  };

  // ==========================================
  // TAB 1: SESSION TRAJECTORY LOGIC
  // ==========================================
  const sessionSolves = useMemo(() => solves.filter(s => (s.sessionId || 'Session 1') === chartSession), [solves, chartSession]);
  const validSessionSolves = useMemo(() => sessionSolves.filter(s => s.penalty !== 'DNF').reverse(), [sessionSolves]);
  const timesChronological = useMemo(() => validSessionSolves.map(s => s.timeMs + (s.penalty === '+2' ? 2000 : 0)), [validSessionSolves]);
  const totalSolves = validSessionSolves.length;

  const bestMO3 = useMemo(() => calcRollingBest(timesChronological, 3, false), [timesChronological]);
  const bestAO5 = useMemo(() => calcRollingBest(timesChronological, 5, true), [timesChronological]);
  const bestAO12 = useMemo(() => calcRollingBest(timesChronological, 12, true), [timesChronological]);
  const bestAO50 = useMemo(() => calcRollingBest(timesChronological, 50, true), [timesChronological]);
  const bestAO100 = useMemo(() => calcRollingBest(timesChronological, 100, true), [timesChronological]);

  const performanceDataFull = useMemo(() => {
    return validSessionSolves.map((solve, idx) => {
      const getVal = (count: number, isAo: boolean) => {
          if (idx + 1 < count) return null;
          const window = timesChronological.slice(idx + 1 - count, idx + 1);
          if (isAo) {
              const sorted = [...window].sort((a,b) => a-b);
              const trim = Math.max(1, Math.ceil(count * 0.05));
              const trimmed = sorted.slice(trim, -trim);
              return parseFloat((trimmed.reduce((a,b)=>a+b,0)/trimmed.length/1000).toFixed(3));
          } else {
              return parseFloat((window.reduce((a,b)=>a+b,0)/window.length/1000).toFixed(3));
          }
      };
      return {
          date: `#${idx + 1}`,
          time: parseFloat((timesChronological[idx] / 1000).toFixed(3)),
          method: solve.method || 'CFOP',
          mo3: getVal(3, false),
          ao5: getVal(5, true),
          ao12: getVal(12, true),
          ao50: getVal(50, true),
          ao100: getVal(100, true),
      };
    });
  }, [validSessionSolves, timesChronological]);

  const performanceData = useMemo(() => {
    let limit = performanceDataFull.length;
    if (timeframe === '7D') limit = 20;
    if (timeframe === '30D') limit = 50;
    if (timeframe === '3M') limit = 100;
    
    const pData = performanceDataFull.slice(-limit);
    if (pData.length === 1) pData.unshift({ ...pData[0], date: 'Start' });
    return pData;
  }, [performanceDataFull, timeframe]);

  useEffect(() => {
    timelineTooltip.clear();
    phaseTooltip.clear();
    radarTooltip.clear();
    if (!isLoading && performanceData.length > 0 && chartScrollRef.current && activeTab === 'trajectory') {
      const timerId = setTimeout(() => {
        if (chartScrollRef.current) chartScrollRef.current.scrollLeft = chartScrollRef.current.scrollWidth;
      }, 100);
      return () => clearTimeout(timerId);
    }
  }, [performanceData, isLoading, activeTab, phaseMethod]);

  const pbSec = useMemo(() => timesChronological.length === 0 ? null : parseFloat((Math.min(...timesChronological) / 1000).toFixed(3)), [timesChronological]);
  const pbPoint = useMemo(() => pbSec ? performanceData.find(d => d.time === pbSec) : null, [performanceData, pbSec]);
  const avgTimeSec = useMemo(() => timesChronological.length === 0 ? 0 : parseFloat((timesChronological.reduce((acc, t) => acc + t, 0) / timesChronological.length / 1000).toFixed(3)), [timesChronological]);
  const tps = useMemo(() => avgTimeSec > 0 ? parseFloat((50 / avgTimeSec).toFixed(1)) : 0, [avgTimeSec]);

  const consistencyIndex = useMemo(() => {
    if (timesChronological.length < 2) return null;
    const mean = timesChronological.reduce((sum, t) => sum + t, 0) / timesChronological.length;
    const variance = timesChronological.reduce((sum, t) => sum + Math.pow(t - mean, 2), 0) / timesChronological.length;
    return parseFloat((Math.sqrt(variance) / 1000).toFixed(3));
  }, [timesChronological]);

  const consistencyPercent = useMemo(() => {
    if (consistencyIndex === null || avgTimeSec <= 0) return null;
    return (consistencyIndex / avgTimeSec) * 100;
  }, [consistencyIndex, avgTimeSec]);

  const consistencyGrade = useMemo(() => {
    const gradeMeta: Record<string, { color: string; message: string }> = {
      S: { color: 'text-yellow-400', message: 'Locked In' },
      A: { color: 'text-green-400', message: 'Elite' },
      B: { color: 'text-blue-400', message: 'Stable' },
      C: { color: 'text-orange-400', message: 'Average' },
      D: { color: 'text-red-400', message: 'Volatile' },
      '—': { color: 'text-slate-400', message: 'Not enough data' }
    };

    const g =
      coachReport.validSolves >= 3
        ? coachReport.consistencyGrade
        : consistencyPercent !== null
          ? calcConsistencyGrade(consistencyPercent)
          : '—';
    const meta = gradeMeta[g] || gradeMeta['—'];
    return { grade: g === '—' ? '--' : g, color: meta.color, message: meta.message };
  }, [coachReport.validSolves, coachReport.consistencyGrade, consistencyPercent]);


  // ==========================================
  // TAB 2: PHASE ANALYSIS LOGIC
  // ==========================================
  const methodPhaseSolves = useMemo(() => validSessionSolves.filter(s => (s.method || 'CFOP') === phaseMethod && s.phaseSplits && Object.keys(s.phaseSplits).length > 0), [validSessionSolves, phaseMethod]);
  const methodPhaseTimesChrono = useMemo(() => methodPhaseSolves.map(s => s.timeMs + (s.penalty === '+2' ? 2000 : 0)), [methodPhaseSolves]);
  
  const methodPhaseAvgSec = useMemo(() => methodPhaseTimesChrono.length === 0 ? 0 : parseFloat((methodPhaseTimesChrono.reduce((a,b)=>a+b,0)/methodPhaseTimesChrono.length/1000).toFixed(3)), [methodPhaseTimesChrono]);
  const methodPhaseTps = useMemo(() => methodPhaseAvgSec > 0 ? parseFloat((50 / methodPhaseAvgSec).toFixed(1)) : 0, [methodPhaseAvgSec]);
  
  const methodAo5 = useMemo(() => calcRollingBest(methodPhaseTimesChrono, 5, true), [methodPhaseTimesChrono]);

  const phaseSplitsData = useMemo(() => {
    if (methodPhaseSolves.length === 0 || methodPhaseAvgSec === 0) return [];

    const phaseTotals: Record<string, number> = {};
    const phaseCounts: Record<string, number> = {};

    methodPhaseSolves.forEach(solve => {
        Object.entries(solve.phaseSplits as Record<string, number>).forEach(([phase, timeMs]) => {
            phaseTotals[phase] = (phaseTotals[phase] || 0) + timeMs;
            phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
        });
    });

    const targetIdeals = IDEALS[phaseMethod] || IDEALS['CFOP'];

    return Object.keys(phaseTotals).map(phase => {
        const trueAvgMs = phaseTotals[phase] / phaseCounts[phase];
        const trueAvgSec = parseFloat((trueAvgMs / 1000).toFixed(3));
        const expectedRatio = targetIdeals[phase] || (1 / Object.keys(phaseTotals).length);
        const targetSec = parseFloat((methodPhaseAvgSec * expectedRatio).toFixed(3));
        
        return { 
            phase: phase, 
            time: trueAvgSec, 
            target: targetSec, 
            optimal: parseFloat((targetSec * 0.85).toFixed(3))
        };
    });
  }, [methodPhaseSolves, methodPhaseAvgSec, phaseMethod]);

  const weakestPhase = useMemo(() => {
    return phaseSplitsData.length > 0 
      ? phaseSplitsData.reduce((max, p) => (p.time - p.target) > (max.time - max.target) ? p : max, phaseSplitsData[0])
      : null;
  }, [phaseSplitsData]);


  // ==========================================
  // TAB 3: SPIDER CHART METHOD COMPARISON LOGIC
  // ==========================================
  const availableMethods = useMemo(() => {
      const allMethods = ['CFOP', 'Simplified CFOP', 'Roux', 'ZZ', 'Beginner'];
      return allMethods.filter(m => validSessionSolves.some(s => (s.method || 'CFOP') === m && s.phaseSplits && Object.keys(s.phaseSplits).length > 0));
  }, [validSessionSolves]);

  const methodRadarData = useMemo(() => {
      const genericPhases = ['Phase 1 (Setup)', 'Phase 2 (Transition)', 'Phase 3 (Orientation)', 'Phase 4 (Permutation)'];
      const data: any[] = genericPhases.map(gp => ({ phase: gp, Target: 100 }));

      const phaseMap: Record<string, string[]> = {
          'CFOP': ['Cross', 'F2L', 'OLL', 'PLL'],
          'Simplified CFOP': ['Cross', 'F2L', 'OLL', 'PLL'],
          'Roux': ['First Block', 'Second Block', 'CMLL', 'LSE'],
          'ZZ': ['EOLine', 'Z2L', 'LL', ''],
          'Beginner': ['First Layer', 'Second Layer', 'Third Layer']
      };

      availableMethods.forEach(m => {
          const mSolves = validSessionSolves.filter(s => (s.method || 'CFOP') === m && s.phaseSplits && Object.keys(s.phaseSplits).length > 0);
          if (mSolves.length > 0) {
              const phaseTotals: Record<string, number> = {};
              const phaseCounts: Record<string, number> = {};
              let totalMs = 0;

              mSolves.forEach(solve => {
                  totalMs += (solve.timeMs + (solve.penalty === '+2' ? 2000 : 0));
                  Object.entries(solve.phaseSplits as Record<string, number>).forEach(([phase, timeMs]) => {
                      phaseTotals[phase] = (phaseTotals[phase] || 0) + timeMs;
                      phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
                  });
              });

              const avgMethodSec = (totalMs / mSolves.length) / 1000;
              const targetIdeals = IDEALS[m] || IDEALS['CFOP'];

              phaseMap[m].forEach((specificPhaseName, index) => {
                  if (specificPhaseName && phaseTotals[specificPhaseName]) {
                      const trueAvgSec = (phaseTotals[specificPhaseName] / phaseCounts[specificPhaseName]) / 1000;
                      const expectedRatio = targetIdeals[specificPhaseName] || (1 / phaseMap[m].filter(Boolean).length);
                      const targetSec = avgMethodSec * expectedRatio;
                      const efficiency = Math.round((targetSec / trueAvgSec) * 100);
                      
                      data[index][m] = efficiency > 150 ? 150 : efficiency;
                      data[index][`${m}Name`] = specificPhaseName;
                      data[index][`${m}Time`] = parseFloat(trueAvgSec.toFixed(3));
                  }
              });
          }
      });
      return data;
  }, [validSessionSolves, availableMethods]);

  if (isLoading) {
    return (
      <div className="w-full flex flex-col gap-5 sm:gap-6 px-1 sm:px-0">
        <Skeleton className="h-10 w-64 mb-2" />
        <div className="grid grid-cols-5 gap-1.5 sm:gap-4 lg:gap-6 w-full mb-6">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => <Skeleton key={i} className="h-16 sm:h-28" />)}
        </div>
        <Skeleton className="h-[350px] sm:h-[400px] w-full" />
      </div>
    );
  }

  const hasEnoughData = solves.filter(s => s.penalty !== 'DNF').length >= 3;

  return (
     <PageTransition className="w-full flex flex-col gap-5 sm:gap-6 pb-6 sm:pb-12 px-1 sm:px-0 text-left">
      
      <style>{`
          .recharts-wrapper:focus, 
          .recharts-surface:focus, 
          .recharts-responsive-container:focus,
          .recharts-wrapper *:focus {
              outline: none !important;
          }
      `}</style>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-1">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
            <BarChart3 className="w-7 h-7 sm:w-8 sm:h-8 text-primary shrink-0" /> Advanced Analytics
          </h1>
          <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm mt-1.5 leading-relaxed">
            {hasEnoughData 
              ? `Analyzing ${totalSolves} solves for pattern recognition and AI insights.`
              : 'Complete more solves to unlock detailed analytics.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:gap-3 w-full mb-2">
        <Button
          variant="glow"
          size="sm"
          onClick={() => setActiveTab('trajectory')}
          className={clsx(
            "h-10 sm:h-auto px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm flex flex-row items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all duration-200 active:scale-95 !shadow-none",
            activeTab === 'trajectory'
              ? "bg-primary text-white shadow-md hover:bg-primary/90"
              : "glass-panel text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"
          )}
        >
          <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="leading-none">
            <span className="sm:hidden">Trajectory</span>
            <span className="hidden sm:inline">Session Trajectory</span>
          </span>
        </Button>

        <Button
          variant="glow"
          size="sm"
          onClick={() => setActiveTab('phases')}
          className={clsx(
            "h-10 sm:h-auto px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm flex flex-row items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all duration-200 active:scale-95 !shadow-none",
            activeTab === 'phases'
              ? "bg-primary text-white shadow-md hover:bg-primary/90"
              : "glass-panel text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"
          )}
        >
          <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="leading-none">
            <span className="sm:hidden">Phases</span>
            <span className="hidden sm:inline">Phase Analysis</span>
          </span>
        </Button>

        <Button
          variant="glow"
          size="sm"
          onClick={() => setActiveTab('comparison')}
          className={clsx(
            "h-10 sm:h-auto px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm flex flex-row items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all duration-200 active:scale-95 !shadow-none",
            activeTab === 'comparison'
              ? "bg-primary text-white shadow-md hover:bg-primary/90"
              : "glass-panel text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"
          )}
        >
          <GitCompare className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="leading-none">
            <span className="sm:hidden">Methods</span>
            <span className="hidden sm:inline">Method Comparison</span>
          </span>
        </Button>
      </div>

      {!hasEnoughData ? (
        <div className="glass-panel p-8 sm:p-16 text-center flex flex-col items-center w-full mt-4">
          <BarChart3 className="w-12 h-12 sm:w-16 sm:h-16 text-slate-400 dark:text-gray-600 mb-5 sm:mb-6" />
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2 sm:mb-3">Not Enough Data Yet</h2>
          <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm max-w-md mb-5 sm:mb-6 leading-relaxed">Complete at least 3 solves in the Practice session to unlock your performance analytics dashboard.</p>
          <a href="/practice" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto px-5 py-3 bg-primary/20 text-primary rounded-xl font-bold text-xs sm:text-sm hover:bg-primary/30 transition-colors border border-primary/20 min-h-[44px]">
              Go to Practice →
            </button>
          </a>
        </div>
      ) : (
        <>
          {/* =========================================
                 TAB 1: SESSION TRAJECTORY 
             ========================================= */}
          {activeTab === 'trajectory' && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex flex-col gap-5 sm:gap-6 w-full">
              {/* Single AI Coach Module for Tab 1: Session Trajectory */}
              {coachReport.readiness !== 'empty' && (
                <Card className="rounded-2xl p-3.5 sm:p-4 theme-tint-border hover:translate-y-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                        <Brain className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary">
                            AI Coach • Trajectory
                          </span>
                          <Badge
                            variant="outline"
                            className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-gray-200"
                          >
                            {coachReport.momentumLabel}
                          </Badge>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-200 leading-snug">
                          Grade <strong className="text-slate-900 dark:text-white">{coachReport.consistencyGrade}</strong> ({coachReport.cvPercent.toFixed(1)}% CV) with {coachReport.spikeCount} spike solve{coachReport.spikeCount === 1 ? '' : 's'} in your last {coachReport.recentWindowSize}. Next barrier: <strong className="text-slate-900 dark:text-white">{coachReport.nextBarrierLabel}</strong>.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="glow"
                      size="sm"
                      onClick={() => navigate('/coach')}
                      className="!w-full sm:!w-auto shrink-0 h-9 px-4 text-xs font-bold gap-1.5 rounded-xl justify-center"
                    >
                      <span>Open Coach</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </Card>
              )}

              <div className="grid grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-6 sm:[&>*]:col-span-2 sm:[&>*:last-child:nth-child(3n)]:col-span-2 sm:[&>*:last-child:nth-child(3n+1)]:col-span-6 sm:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 sm:[&>*:last-child:nth-child(3n+2)]:col-span-3 lg:grid-cols-5 lg:[&>*]:col-span-1 lg:[&>*:last-child:nth-child(3n)]:col-span-1 lg:[&>*:last-child:nth-child(3n+1)]:col-span-1 lg:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-1 lg:[&>*:last-child:nth-child(3n+2)]:col-span-1 gap-2.5 sm:gap-4 lg:gap-6 w-full">
                
                {/* ROW 1: General Stats */}
                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2 border-t-primary">
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Timer className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate w-full leading-none">Total Avg</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {avgTimeSec > 0 ? `${avgTimeSec.toFixed(3)}s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2 border-t-primary">
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Crosshair className="w-3.5 h-3.5 text-[#A3E635] shrink-0" />
                      <span className="truncate w-full leading-none">Total Solves</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {totalSolves}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2 border-t-tertiary">
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Gauge className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                      <span className="truncate w-full leading-none">Turn Speed</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {tps ? `${tps.toFixed(1)}/s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2 border-t-orange-500">
                  <div className={clsx(
                    "absolute top-2.5 right-3 sm:top-3 sm:right-3 text-xs font-black",
                    consistencyGrade.color
                  )}>
                    {consistencyGrade.grade}
                  </div>

                  <div className="flex flex-row items-center gap-1.5 mb-1.5 pr-6 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Target className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      <span className="truncate w-full leading-none">
                        Consistency
                      </span>
                  </div>

                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {consistencyIndex !== null ? `±${consistencyIndex}s` : '--'}
                  </div>

                  <div className={clsx(
                    "text-[9px] sm:text-[10px] font-bold uppercase tracking-wider mt-1",
                    consistencyGrade.color
                  )}>
                      {consistencyGrade.message}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2 border-t-yellow-500">
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                      <span className="truncate w-full leading-none">PB <span className="hidden sm:inline">({chartSession})</span></span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {pbSec !== null ? `${pbSec.toFixed(3)}s` : '--'}
                  </div>
                </div>

                {/* ROW 2: Custom Rolling Bests Matrix */}
                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2" style={{ borderTopColor: '#00E5FF' }}>
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Activity className="w-3.5 h-3.5 shrink-0" style={{ color: '#00E5FF' }} />
                      <span className="truncate w-full leading-none">Best MO3</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {bestMO3 !== null ? `${bestMO3.toFixed(3)}s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2" style={{ borderTopColor: '#FF6B6B' }}>
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: '#FF6B6B' }} />
                      <span className="truncate w-full leading-none">Best AO5</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {bestAO5 !== null ? `${bestAO5.toFixed(3)}s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2" style={{ borderTopColor: '#DA70D6' }}>
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Target className="w-3.5 h-3.5 shrink-0" style={{ color: '#DA70D6' }} />
                      <span className="truncate w-full leading-none">Best AO12</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {bestAO12 !== null ? `${bestAO12.toFixed(3)}s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2" style={{ borderTopColor: '#10B981' }}>
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Award className="w-3.5 h-3.5 shrink-0" style={{ color: '#10B981' }} />
                      <span className="truncate w-full leading-none">Best AO50</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {bestAO50 !== null ? `${bestAO50.toFixed(3)}s` : '--'}
                  </div>
                </div>

                <div className="glass-panel p-3 sm:p-4 flex flex-col justify-center items-start relative overflow-hidden group border-t-2" style={{ borderTopColor: '#E2E8F0' }}>
                  <div className="flex flex-row items-center gap-1.5 mb-1.5 uppercase tracking-wider sm:tracking-widest text-[10px] font-bold text-slate-500 w-full text-left">
                      <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: '#E2E8F0' }} />
                      <span className="truncate w-full leading-none">Best AO100</span>
                  </div>
                  <div className="text-base sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-left leading-none">
                      {bestAO100 !== null ? `${bestAO100.toFixed(3)}s` : '--'}
                  </div>
                </div>
              </div>

              {/* MAIN GRAPH AREA */}
              <div className="glass-panel p-4 sm:p-6 w-full overflow-visible flex flex-col">
                <div className="flex flex-row items-center justify-between gap-2 mb-2.5 sm:mb-3 w-full shrink-0">
                    <h3 className="font-display font-bold text-sm xs:text-base sm:text-xl text-slate-900 dark:text-white shrink-0">Session Timeline</h3>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {/* SESSION FILTER DROPDOWN */}
                        <div className="relative shrink-0" ref={chartSessionDropdownRef}>
                            <button 
                                onClick={() => setIsChartSessionDropdownOpen(!isChartSessionDropdownOpen)}
                                className={`glass-panel flex items-center justify-between gap-1.5 sm:gap-3 bg-slate-50 dark:bg-[#1C1E22] border rounded-xl sm:rounded-2xl text-[12px] sm:text-sm font-semibold text-slate-700 dark:text-gray-300 pl-3 pr-2 sm:pl-4 sm:pr-3 py-2 sm:py-2.5 outline-none transition-all shadow-sm ${
                                    isChartSessionDropdownOpen ? "border-primary ring-1 ring-primary" : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                                }`}
                            >
                                <span className="truncate max-w-[80px] sm:max-w-[120px]">{chartSession}</span>
                                <ChevronDown className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${isChartSessionDropdownOpen ? "rotate-180" : ""}`} />
                            </button>
                            <div className={`glass-panel absolute top-full mt-2 right-0 w-[140px] sm:w-[180px] bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl shadow-xl overflow-hidden z-50 transition-all duration-200 origin-top-right ${
                                isChartSessionDropdownOpen ? "opacity-100 scale-100 visible" : "opacity-0 scale-95 invisible pointer-events-none"
                            }`}>
                                <div className="max-h-[200px] overflow-y-auto hide-scrollbar">
                                    {uniqueSessions.map((option) => (
                                        <button
                                            key={option}
                                            onClick={() => { setChartSession(option); setIsChartSessionDropdownOpen(false); }}
                                            className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 text-[12px] sm:text-sm font-medium transition-colors truncate ${
                                                chartSession === option ? "bg-primary/10 text-primary dark:text-blue-400" : "text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5"
                                            }`}
                                        >
                                            {option}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* TIMEFRAME DROPDOWN */}
                        <div className="relative shrink-0" ref={timeDropdownRef}>
                            <button 
                                onClick={() => setIsTimeDropdownOpen(!isTimeDropdownOpen)}
                                className={`glass-panel flex items-center justify-between gap-1.5 sm:gap-3 bg-slate-50 dark:bg-[#1C1E22] border rounded-xl sm:rounded-2xl text-[12px] sm:text-sm font-semibold text-slate-700 dark:text-gray-300 pl-3 pr-2 sm:pl-4 sm:pr-3 py-2 sm:py-2.5 outline-none transition-all shadow-sm ${
                                    isTimeDropdownOpen ? "border-primary ring-1 ring-primary" : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                                }`}
                            >
                                <span className="whitespace-nowrap">{timeframe === 'ALL' ? 'All' : timeframe}</span>
                                <ChevronDown className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${isTimeDropdownOpen ? "rotate-180" : ""}`} />
                            </button>
                            <div className={`glass-panel absolute top-full mt-2 right-0 w-[120px] sm:w-[150px] bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl shadow-xl overflow-hidden z-50 transition-all duration-200 origin-top-right ${
                                isTimeDropdownOpen ? "opacity-100 scale-100 visible" : "opacity-0 scale-95 invisible pointer-events-none"
                            }`}>
                                {['7D', '30D', '3M', 'ALL'].map((option) => (
                                    <button
                                        key={option}
                                        onClick={() => { setTimeframe(option); setIsTimeDropdownOpen(false); }}
                                        className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 text-[12px] sm:text-sm font-medium transition-colors whitespace-nowrap ${
                                            timeframe === option ? "bg-primary/10 text-primary dark:text-blue-400" : "text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5"
                                        }`}
                                    >
                                        {option === 'ALL' ? 'All' : option}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Compact Inline Legend (Single, Mo3, Ao5) */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-3 sm:mb-4 text-[11px] font-mono text-slate-600 dark:text-gray-400 shrink-0">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="relative inline-flex items-center w-4 h-2 shrink-0" aria-hidden="true">
                            <span className="w-full h-[2px] rounded-full bg-primary" />
                            <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
                        </span>
                        <span>Single</span>
                    </span>
                    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap', totalSolves < 3 && 'opacity-45')}>
                        <span className="relative inline-flex items-center w-4 h-2 shrink-0" aria-hidden="true">
                            <span className="w-full h-[2.5px] rounded-full bg-[#00E5FF]" />
                            <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
                        </span>
                        <span>Mo3</span>
                    </span>
                    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap', totalSolves < 5 && 'opacity-45')}>
                        <span className="relative inline-flex items-center w-4 h-2 shrink-0" aria-hidden="true">
                            <span className="w-full h-[2.5px] rounded-full bg-[#FF6B6B]" />
                            <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#FF6B6B]" />
                        </span>
                        <span>Ao5</span>
                    </span>
                </div>

                <div
                  ref={timelineOuterRef}
                  onPointerDown={timelineTooltip.handleContainerPointerDown}
                  onPointerMove={timelineTooltip.handleContainerPointerMove}
                  className="relative w-full h-[260px] sm:h-[360px] md:h-[400px] flex flex-col overflow-visible"
                >
                  <div className="absolute left-0 top-0 bottom-0 w-[44px] z-10 pointer-events-none bg-slate-50/30 dark:bg-[#181A1D]/30 backdrop-blur-sm border-r border-slate-200/10 dark:border-white/5 pr-1 pb-2 flex flex-col justify-between">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={performanceData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                        <XAxis dataKey="date" hide />
                        <YAxis width={32} stroke={isDarkMode ? '#4B5563' : '#94A3B8'} tick={{ fill: isDarkMode ? '#9CA3AF' : '#64748B', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} domain={[0, 'auto']} />
                        <Area type="monotone" dataKey="time" stroke="transparent" fill="transparent" strokeWidth={0} fillOpacity={0} activeDot={false} dot={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex-1 min-w-0 w-full pl-[44px] overflow-hidden flex flex-col">
                    <div 
                      ref={chartScrollRef}
                      onScroll={handleChartScroll}
                      onMouseDown={handleChartMouseDown}
                      onMouseLeave={handleChartMouseLeave}
                      onMouseUp={handleChartMouseUp}
                      onMouseMove={handleChartMouseMove}
                      className={clsx(
                          "text-primary flex-1 w-full h-[220px] mobile-landscape:h-[180px] sm:h-[300px] md:h-[360px] mt-1 outline-none overflow-x-auto overflow-y-hidden pb-2 select-none",
                          "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
                          isDraggingChart ? "cursor-grabbing" : "cursor-grab"
                      )}
                      style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'pan-x pan-y' }}
                    >
                      <div style={{ minWidth: '100%', width: `${performanceData.length * (isMobile ? 45 : 65)}px`, height: '100%' }} className={clsx("transition-opacity", (isChartScrolling || isDraggingChart) && "pointer-events-none opacity-90")}>
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} style={{ outline: 'none' }}>
                          <ComposedChart
                            style={{ outline: 'none' }}
                            data={performanceData}
                            margin={{ top: 10, right: 15, left: 12, bottom: 0 }}
                            onMouseMove={(state: any) => timelineTooltip.handleChartMouseMove(state?.activeTooltipIndex)}
                            onMouseLeave={timelineTooltip.handleChartMouseLeave}
                          >
                          <defs>
                            <linearGradient id="colorTimeAnalytics" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="currentColor" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="currentColor" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#1f2937' : '#e2e8f0'} vertical={false} />
                          <XAxis dataKey="date" stroke={isDarkMode ? '#4B5563' : '#94A3B8'} tick={{ fill: isDarkMode ? '#9CA3AF' : '#64748B', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={20} />
                          <YAxis stroke="transparent" tick={false} axisLine={false} tickLine={false} width={0} domain={[0, 'auto']} />
                          <Tooltip cursor={false} isAnimationActive={false} content={() => null} wrapperStyle={{ display: 'none' }} />
                          
                          <Area 
                            type="monotone" 
                            dataKey="time" 
                            name="Solve Time" 
                            stroke="currentColor" 
                            strokeWidth={2} 
                            fillOpacity={1} 
                            fill="url(#colorTimeAnalytics)"
                            isAnimationActive={false}
                            activeDot={false}
                            dot={(dotProps: any) => {
                              if (dotProps.cx == null || dotProps.cy == null || isNaN(dotProps.cx) || isNaN(dotProps.cy)) {
                                return <g key={`empty-dot-${dotProps.index}`} />;
                              }
                              const isPB = Boolean(pbPoint && dotProps.payload && dotProps.payload.date === pbPoint.date && dotProps.payload.time === pbPoint.time);
                              const baseR = isPB ? 6 : 4;
                              const activeR = isPB ? 8 : 6;
                              return (
                                <g
                                  key={`time-dot-${dotProps.index}`}
                                  data-chart-dot-hit="true"
                                  data-chart-dot-index={dotProps.index}
                                  data-chart-primary="true"
                                  className="cursor-pointer"
                                  style={{ WebkitTapHighlightColor: 'transparent' }}
                                  onPointerDown={timelineTooltip.handleDotPointerDown}
                                  onPointerUp={(e) => timelineTooltip.handleDotPointerUp(e, dotProps.index, 'time')}
                                  onClick={(e) => timelineTooltip.handleDotClick(e, dotProps.index, 'time')}
                                >
                                  <circle
                                    data-dot-visual="true"
                                    data-base-r={baseR}
                                    data-active-r={activeR}
                                    data-base-stroke={isPB ? '#fff' : ''}
                                    data-active-stroke="#fff"
                                    data-base-sw={isPB ? '2' : '0'}
                                    data-active-sw="2"
                                    data-base-filter={isPB ? 'drop-shadow(0px 0px 4px #F97316)' : ''}
                                    data-active-filter={isPB ? 'drop-shadow(0px 0px 6px #F97316)' : ''}
                                    cx={dotProps.cx}
                                    cy={dotProps.cy}
                                    r={baseR}
                                    fill={isPB ? '#F97316' : 'currentColor'}
                                    stroke={isPB ? '#fff' : undefined}
                                    strokeWidth={isPB ? 2 : 0}
                                    style={isPB ? { filter: 'drop-shadow(0px 0px 4px #F97316)', outline: 'none' } : undefined}
                                  />
                                  <circle cx={dotProps.cx} cy={dotProps.cy} r={16} fill="transparent" />
                                </g>
                              );
                            }}
                          />
                          {([
                            { key: 'mo3', name: 'MO3', color: '#00E5FF' },
                            { key: 'ao5', name: 'AO5', color: '#FF6B6B' },
                            { key: 'ao12', name: 'AO12', color: '#DA70D6' },
                            { key: 'ao50', name: 'AO50', color: '#10B981' },
                            { key: 'ao100', name: 'AO100', color: '#E2E8F0' }
                          ] as const).map((series) => (
                            <Area
                              key={series.key}
                              type="monotone"
                              dataKey={series.key}
                              name={series.name}
                              stroke={series.color}
                              strokeWidth={2.5}
                              fill="none"
                              isAnimationActive={false}
                              activeDot={false}
                              connectNulls={false}
                              dot={(dotProps: any) => {
                                if (
                                  dotProps.cx == null ||
                                  dotProps.cy == null ||
                                  isNaN(dotProps.cx) ||
                                  isNaN(dotProps.cy) ||
                                  dotProps.value === null ||
                                  dotProps.value === undefined
                                ) {
                                  return <g key={`empty-${series.key}-${dotProps.index}`} />;
                                }
                                return (
                                  <g
                                    key={`${series.key}-dot-${dotProps.index}`}
                                    data-chart-dot-hit="true"
                                    data-chart-dot-index={dotProps.index}
                                    className="cursor-pointer"
                                    style={{ WebkitTapHighlightColor: 'transparent' }}
                                    onPointerDown={timelineTooltip.handleDotPointerDown}
                                    onPointerUp={(e) => timelineTooltip.handleDotPointerUp(e, dotProps.index, series.key)}
                                    onClick={(e) => timelineTooltip.handleDotClick(e, dotProps.index, series.key)}
                                  >
                                    <circle
                                      data-dot-visual="true"
                                      data-base-r="3"
                                      data-active-r="5"
                                      data-base-stroke=""
                                      data-active-stroke="#fff"
                                      data-base-sw="0"
                                      data-active-sw="2"
                                      cx={dotProps.cx}
                                      cy={dotProps.cy}
                                      r={3}
                                      fill={series.color}
                                      fillOpacity={1}
                                      strokeWidth={0}
                                    />
                                    <circle cx={dotProps.cx} cy={dotProps.cy} r={16} fill="transparent" />
                                  </g>
                                );
                              }}
                            />
                          ))}
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  </div>
                  <AnchoredChartTooltip
                    channel={timelineTooltip.channel}
                    getTooltipKey={(a) => `timeline-${chartSession}-${a.index}`}
                    renderContent={(a) => {
                      const activePoint = performanceData[a.index];
                      if (!activePoint) return null;
                      const payload = [
                        { name: 'Solve Time', value: activePoint.time, color: 'currentColor', payload: activePoint },
                        ...(activePoint.mo3 != null ? [{ name: 'MO3', value: activePoint.mo3, color: '#00E5FF', payload: activePoint }] : []),
                        ...(activePoint.ao5 != null ? [{ name: 'AO5', value: activePoint.ao5, color: '#FF6B6B', payload: activePoint }] : []),
                        ...(activePoint.ao12 != null ? [{ name: 'AO12', value: activePoint.ao12, color: '#DA70D6', payload: activePoint }] : []),
                        ...(activePoint.ao50 != null ? [{ name: 'AO50', value: activePoint.ao50, color: '#10B981', payload: activePoint }] : []),
                        ...(activePoint.ao100 != null ? [{ name: 'AO100', value: activePoint.ao100, color: '#E2E8F0', payload: activePoint }] : [])
                      ];
                      return <CustomTooltip active label={activePoint.date} payload={payload} activeColor="var(--primary)" />;
                    }}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* =========================================
                 TAB 2: PHASE ANALYSIS 
             ========================================= */}
          {activeTab === 'phases' && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex flex-col gap-5 sm:gap-6 w-full">
                {/* 4 CARDS FOCUSED ONLY ON METHOD SPECIFIC DATA */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 lg:gap-6 w-full">
                  <div className="glass-panel p-1.5 xs:p-2 sm:p-4 flex flex-col justify-center items-center sm:items-start relative overflow-hidden group border-t-2 border-t-primary">
                    <div className="flex flex-col xl:flex-row items-center sm:items-start xl:items-center gap-0.5 sm:gap-1.5 mb-0.5 sm:mb-1.5 uppercase tracking-tight sm:tracking-widest text-[6px] xs:text-[7px] sm:text-[10px] font-bold text-slate-500 w-full text-center sm:text-left">
                        <Timer className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-primary shrink-0 mb-0.5 sm:mb-0" />
                        <span className="truncate w-full leading-none mt-0.5 sm:mt-0">{phaseMethod} Avg</span>
                    </div>
                    <div className="text-[10px] xs:text-xs sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-center sm:text-left leading-none">
                        {methodPhaseAvgSec > 0 ? `${methodPhaseAvgSec.toFixed(3)}s` : '--'}
                    </div>
                  </div>

                  <div className="glass-panel p-1.5 xs:p-2 sm:p-4 flex flex-col justify-center items-center sm:items-start relative overflow-hidden group border-t-2 border-t-primary">
                    <div className="flex flex-col xl:flex-row items-center sm:items-start xl:items-center gap-0.5 sm:gap-1.5 mb-0.5 sm:mb-1.5 uppercase tracking-tight sm:tracking-widest text-[6px] xs:text-[7px] sm:text-[10px] font-bold text-slate-500 w-full text-center sm:text-left">
                        <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#A3E635] shrink-0 mb-0.5 sm:mb-0" />
                        <span className="truncate w-full leading-none mt-0.5 sm:mt-0">Phased Solves</span>
                    </div>
                    <div className="text-[10px] xs:text-xs sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-center sm:text-left leading-none">
                        {methodPhaseSolves.length}
                    </div>
                  </div>

                  <div className="glass-panel p-1.5 xs:p-2 sm:p-4 flex flex-col justify-center items-center sm:items-start relative overflow-hidden group border-t-2 border-t-tertiary">
                    <div className="flex flex-col xl:flex-row items-center sm:items-start xl:items-center gap-0.5 sm:gap-1.5 mb-0.5 sm:mb-1.5 uppercase tracking-tight sm:tracking-widest text-[6px] xs:text-[7px] sm:text-[10px] font-bold text-slate-500 w-full text-center sm:text-left">
                        <Gauge className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#60A5FA] shrink-0 mb-0.5 sm:mb-0" />
                        <span className="truncate w-full leading-none mt-0.5 sm:mt-0">Turn Speed</span>
                    </div>
                    <div className="text-[10px] xs:text-xs sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-center sm:text-left leading-none">
                        {methodPhaseTps ? `${methodPhaseTps.toFixed(1)}/s` : '--'}
                    </div>
                  </div>

                  <div className="glass-panel p-1.5 xs:p-2 sm:p-4 flex flex-col justify-center items-center sm:items-start relative overflow-hidden group border-t-2 border-t-orange-500">
                    <div className="flex flex-col xl:flex-row items-center sm:items-start xl:items-center gap-0.5 sm:gap-1.5 mb-0.5 sm:mb-1.5 uppercase tracking-tight sm:tracking-widest text-[6px] xs:text-[7px] sm:text-[10px] font-bold text-slate-500 w-full text-center sm:text-left">
                        <AlertTriangle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-500 shrink-0 mb-0.5 sm:mb-0" />
                        <span className="truncate w-full leading-none mt-0.5 sm:mt-0">Weak Phase</span>
                    </div>
                    <div className="text-[10px] xs:text-xs sm:text-xl xl:text-2xl font-display font-bold text-slate-900 dark:text-white z-10 truncate w-full text-center sm:text-left leading-none">
                        {weakestPhase?.phase || '--'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch w-full">
                  {phaseSplitsData.length > 0 ? (
                    <div className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-6 flex flex-col w-full overflow-visible">
                      <div className="flex flex-row justify-between items-center gap-2 mb-3 sm:mb-6 w-full">
                          <h3 className="font-display font-bold text-base xs:text-lg sm:text-xl text-slate-900 dark:text-white truncate pr-2">Phase Analysis Engine</h3>
                          {/* METHOD DROPDOWN FILTER */}
                          <div className="relative shrink-0 z-20" ref={phaseMethodDropdownRef}>
                              <button 
                                  onClick={() => setIsPhaseMethodDropdownOpen(!isPhaseMethodDropdownOpen)}
                                  className={`glass-panel flex items-center justify-between gap-1 sm:gap-3 bg-slate-50 dark:bg-[#1C1E22] border rounded-lg sm:rounded-2xl text-[10px] xs:text-[11px] sm:text-sm font-semibold text-slate-700 dark:text-gray-300 pl-2 pr-1.5 sm:pl-4 sm:pr-3 py-1.5 sm:py-2.5 outline-none transition-all shadow-sm ${
                                      isPhaseMethodDropdownOpen ? "border-primary ring-1 ring-primary" : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                                  }`}
                              >
                                  <span className="truncate max-w-[55px] xs:max-w-[80px] sm:max-w-none">{phaseMethod}</span>
                                  <ChevronDown className={`w-3 h-3 sm:w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${isPhaseMethodDropdownOpen ? "rotate-180" : ""}`} />
                              </button>
                              <div className={`glass-panel absolute top-full mt-2 right-0 w-[140px] sm:w-[180px] bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl shadow-xl overflow-hidden transition-all duration-200 origin-top-right ${
                                  isPhaseMethodDropdownOpen ? "opacity-100 scale-100 visible" : "opacity-0 scale-95 invisible pointer-events-none"
                              }`}>
                                  {['CFOP', 'Simplified CFOP', 'Roux', 'ZZ', 'Beginner'].map((option) => (
                                      <button
                                          key={option}
                                          onClick={() => { setPhaseMethod(option); setIsPhaseMethodDropdownOpen(false); }}
                                          className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 text-[12px] sm:text-sm font-medium transition-colors truncate ${
                                              phaseMethod === option ? "bg-primary/10 text-primary dark:text-blue-400" : "text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5"
                                          }`}
                                      >
                                          {option}
                                      </button>
                                  ))}
                              </div>
                          </div>
                      </div>

                      <div
                        ref={phaseOuterRef}
                        onPointerDown={phaseTooltip.handleContainerPointerDown}
                        onPointerMove={phaseTooltip.handleContainerPointerMove}
                        className="w-full h-[320px] sm:h-[300px] mt-1 relative min-h-[320px] sm:min-h-[300px] overflow-visible"
                      >
                        <ResponsiveContainer width="99%" height="100%">
                          <BarChart
                            data={phaseSplitsData}
                            layout="vertical"
                            margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
                            onMouseMove={(state: any) => phaseTooltip.handleChartMouseMove(state?.activeTooltipIndex)}
                            onMouseLeave={phaseTooltip.handleChartMouseLeave}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#1f2937' : '#e2e8f0'} horizontal={false} />
                            <XAxis type="number" stroke={isDarkMode ? '#4B5563' : '#94A3B8'} tick={{ fill: isDarkMode ? '#9CA3AF' : '#64748B', fontSize: 11, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                            <YAxis 
                              dataKey="phase" 
                              type="category" 
                              stroke={isDarkMode ? '#4B5563' : '#94A3B8'} 
                              axisLine={false} 
                              tickLine={false} 
                              width={(() => {
                                const longestLabel = phaseSplitsData.reduce((max, d) => d.phase.length > max ? d.phase.length : max, 0);
                                const hasMultiWord = phaseSplitsData.some(d => d.phase.includes(' '));
                                if (isMobile && hasMultiWord) return Math.max(65, Math.min(longestLabel * 5.5, 85));
                                return Math.max(50, Math.min(longestLabel * 7, 100));
                              })()}
                              tick={(props: any) => {
                                const { x, y, payload } = props;
                                const words = (payload.value as string).split(' ');
                                const fontSize = isMobile ? 10 : 11;
                                const fillColor = isDarkMode ? '#fff' : '#0f172a';
                                if (isMobile && words.length > 1) {
                                  return (
                                    <g>
                                      {words.map((word: string, i: number) => (
                                        <text key={i} x={x} y={y + (i - (words.length - 1) / 2) * (fontSize - 2)} textAnchor="end" fill={fillColor} fontWeight="bold" fontSize={fontSize}>
                                          {word}
                                        </text>
                                      ))}
                                    </g>
                                  );
                                }
                                return (
                                  <text x={x} y={y} dy={4} textAnchor="end" fill={fillColor} fontWeight="bold" fontSize={fontSize}>
                                    {payload.value}
                                  </text>
                                );
                              }}
                            />
                            <Tooltip cursor={false} isAnimationActive={false} content={() => null} wrapperStyle={{ display: 'none' }} />
                            
                            <Bar
                              dataKey="time"
                              name="Your Avg Time"
                              fill="currentColor"
                              radius={[0, 4, 4, 0]}
                              isAnimationActive={false}
                              className="text-slate-400 dark:text-slate-500"
                              shape={(barProps: any) => {
                                const entry = phaseSplitsData[barProps.index];
                                const fillColor = entry && entry.time > entry.target ? '#FF6B6B' : '#00A896';
                                return (
                                  <g
                                    data-chart-dot-hit="true"
                                    data-chart-dot-index={barProps.index}
                                    data-chart-primary="true"
                                    className="cursor-pointer"
                                    style={{ WebkitTapHighlightColor: 'transparent' }}
                                    onPointerDown={phaseTooltip.handleDotPointerDown}
                                    onPointerUp={(e) => phaseTooltip.handleDotPointerUp(e, barProps.index, 'time', true)}
                                    onClick={(e) => phaseTooltip.handleDotClick(e, barProps.index, 'time', true)}
                                  >
                                    <Rectangle
                                      data-bar-visual="true"
                                      data-base-opacity="0.72"
                                      x={barProps.x}
                                      y={barProps.y}
                                      width={Math.max(0, barProps.width || 0)}
                                      height={barProps.height || 0}
                                      radius={[0, 4, 4, 0]}
                                      fill={fillColor}
                                      opacity={0.72}
                                    />
                                  </g>
                                );
                              }}
                            >
                              {phaseSplitsData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.time > entry.target ? '#FF6B6B' : '#00A896'} />
                              ))}
                            </Bar>
                            <Bar
                              dataKey="target"
                              name="Target Time"
                              fill="currentColor"
                              radius={[0, 4, 4, 0]}
                              isAnimationActive={false}
                              className="text-primary"
                              shape={(barProps: any) => {
                                return (
                                  <g
                                    data-chart-dot-hit="true"
                                    data-chart-dot-index={barProps.index}
                                    className="cursor-pointer"
                                    style={{ WebkitTapHighlightColor: 'transparent' }}
                                    onPointerDown={phaseTooltip.handleDotPointerDown}
                                    onPointerUp={(e) => phaseTooltip.handleDotPointerUp(e, barProps.index, 'target', true)}
                                    onClick={(e) => phaseTooltip.handleDotClick(e, barProps.index, 'target', true)}
                                  >
                                    <Rectangle
                                      data-bar-visual="true"
                                      data-base-opacity="0.72"
                                      x={barProps.x}
                                      y={barProps.y}
                                      width={Math.max(0, barProps.width || 0)}
                                      height={barProps.height || 0}
                                      radius={[0, 4, 4, 0]}
                                      fill="var(--primary)"
                                      opacity={0.72}
                                    />
                                  </g>
                                );
                              }}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                        <AnchoredChartTooltip
                          channel={phaseTooltip.channel}
                          getTooltipKey={(a) => `phase-${phaseMethod}-${a.index}`}
                          renderContent={(a) => {
                            const activePhase = phaseSplitsData[a.index];
                            if (!activePhase) return null;
                            const payload = [
                              { name: 'Target Time', value: activePhase.target, color: 'var(--primary)', payload: activePhase },
                              { name: 'Your Avg Time', value: activePhase.time, color: activePhase.time > activePhase.target ? '#EF4444' : '#10B981', payload: activePhase }
                            ];
                            return <CustomTooltip active label={activePhase.phase} payload={payload} />;
                          }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mt-2 pt-1 select-none">
                          <div className="flex items-center gap-1.5">
                              <div className="w-3 h-3 rounded-full bg-primary opacity-50" />
                              <span className="text-[10px] sm:text-xs font-bold text-slate-600 dark:text-gray-400">Target Time</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                              <div className="w-3 h-3 rounded-full bg-[#00A896]" />
                              <span className="text-[10px] sm:text-xs font-bold text-slate-600 dark:text-gray-400">Your Avg (Optimal)</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                              <div className="w-3 h-3 rounded-full bg-[#FF6B6B]" />
                              <span className="text-[10px] sm:text-xs font-bold text-slate-600 dark:text-gray-400">Your Avg (Slow)</span>
                          </div>
                      </div>
                      {weakestPhase && weakestPhase.time > weakestPhase.target && (
                        <div className="mt-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-3 text-left">
                          <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-red-400 shrink-0 mt-0.5" />
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-300 leading-relaxed">
                            Your <strong className="text-slate-900 dark:text-white">{weakestPhase.phase}</strong> phase is {(weakestPhase.time - weakestPhase.target).toFixed(1)}s above target. Focus on this area for the biggest time gains.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                      <div className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-6 flex flex-col w-full overflow-visible">
                        <div className="flex flex-row justify-between items-center gap-2 mb-3 sm:mb-6 w-full">
                            <h3 className="font-display font-bold text-base xs:text-lg sm:text-xl text-slate-900 dark:text-white truncate pr-2">Phase Analysis Engine</h3>
                            <div className="relative shrink-0 z-20" ref={phaseMethodDropdownRef}>
                                <button 
                                    onClick={() => setIsPhaseMethodDropdownOpen(!isPhaseMethodDropdownOpen)}
                                    className={`glass-panel flex items-center justify-between gap-1 sm:gap-3 bg-slate-50 dark:bg-[#1C1E22] border rounded-lg sm:rounded-2xl text-[10px] xs:text-[11px] sm:text-sm font-semibold text-slate-700 dark:text-gray-300 pl-2 pr-1.5 sm:pl-4 sm:pr-3 py-1.5 sm:py-2.5 outline-none transition-all shadow-sm ${
                                        isPhaseMethodDropdownOpen ? "border-primary ring-1 ring-primary" : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                                    }`}
                                >
                                    <span className="truncate max-w-[55px] xs:max-w-[80px] sm:max-w-none">{phaseMethod}</span>
                                    <ChevronDown className={`w-3 h-3 sm:w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${isPhaseMethodDropdownOpen ? "rotate-180" : ""}`} />
                                </button>
                              <div className={`glass-panel absolute top-full mt-2 right-0 w-[140px] sm:w-[180px] bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl shadow-xl overflow-hidden transition-all duration-200 origin-top-right ${
                                  isPhaseMethodDropdownOpen ? "opacity-100 scale-100 visible" : "opacity-0 scale-95 invisible pointer-events-none"
                              }`}>
                                  {['CFOP', 'Simplified CFOP', 'Roux', 'ZZ', 'Beginner'].map((option) => (
                                      <button
                                          key={option}
                                          onClick={() => { setPhaseMethod(option); setIsPhaseMethodDropdownOpen(false); }}
                                          className={`w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 text-[12px] sm:text-sm font-medium transition-colors truncate ${
                                              phaseMethod === option ? "bg-primary/10 text-primary dark:text-blue-400" : "text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5"
                                          }`}
                                      >
                                          {option}
                                      </button>
                                  ))}
                              </div>
                          </div>
                      </div>
                      <div className="flex flex-col items-center justify-center text-center w-full flex-1 min-h-[200px]">
                          <Brain className="w-10 h-10 text-slate-400 mb-3 opacity-50" />
                          <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">Phase Data Unavailable</h3>
                          <p className="text-sm text-slate-500 mt-2 max-w-sm">Use the Multi-Tap mode in your Practice Session while using {phaseMethod} to unlock these analytics.</p>
                      </div>
                    </div>
                  )}

                  {(() => {
                    const targetIdeals = IDEALS[phaseMethod] || IDEALS['CFOP'];
                    const totalSplitAvgSec = phaseSplitsData.reduce((sum, p) => sum + p.time, 0) || methodPhaseAvgSec;
                    const phaseStats = phaseSplitsData.map((p) => {
                      const expectedRatio = targetIdeals[p.phase] ?? (phaseSplitsData.length > 0 ? 1 / phaseSplitsData.length : 0);
                      const targetSharePct = expectedRatio * 100;
                      const actualSharePct = totalSplitAvgSec > 0 ? (p.time / totalSplitAvgSec) * 100 : 0;
                      const deltaPct = actualSharePct - targetSharePct;
                      const recoverableSec = Math.max(0, p.time - p.target);
                      return { ...p, targetSharePct, actualSharePct, deltaPct, recoverableSec };
                    });
                    const worstStat = phaseStats.length > 0
                      ? phaseStats.reduce((max, p) => (p.deltaPct > max.deltaPct ? p : max), phaseStats[0])
                      : null;
                    const secondaryWatch = phaseStats
                      .filter((p) => worstStat && p.phase !== worstStat.phase && p.deltaPct > 0)
                      .sort((a, b) => b.deltaPct - a.deltaPct)[0] || null;
                    const strongestStat = phaseStats.length > 1
                      ? [...phaseStats].sort((a, b) => a.deltaPct - b.deltaPct)[0]
                      : null;

                    const isCritical = worstStat ? worstStat.deltaPct >= 6 : false;
                    const isHigh = worstStat ? worstStat.deltaPct >= 3.5 : false;
                    const severityLabel = isCritical ? 'CRITICAL' : isHigh ? 'HIGH' : 'OPTIMIZE';
                    const severityClass = isCritical
                      ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                      : isHigh
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        : 'theme-tint-bg theme-tint-border text-slate-800 dark:text-white';

                    const fallbackRoute = (() => {
                      if (!worstStat) return '/practice';
                      if (phaseMethod === coachReport.primaryMethod && coachReport.weakestPhase) {
                        return coachReport.weakestPhase.academyRoute;
                      }
                      const routeMap: Record<string, Record<string, string>> = {
                        CFOP: {
                          Cross: '/learn?method=cfop&phase=cfop-cross&lesson=cfop-adv_cross_relative_pair',
                          F2L: '/learn?method=cfop&phase=cfop-f2l&lesson=cfop-f2l_01',
                          OLL: '/learn?method=cfop&phase=cfop-oll&lesson=cfop-oll_01',
                          PLL: '/learn?method=cfop&phase=cfop-pll&lesson=cfop-pll_aa'
                        },
                        'Simplified CFOP': {
                          Cross: '/learn?method=simplified-cfop&phase=scfop-cross&lesson=simplified-cross_trick_1_align_later',
                          F2L: '/learn?method=simplified-cfop&phase=scfop-f2l&lesson=simplified-f2l_basic_insert_right',
                          OLL: '/learn?method=simplified-cfop&phase=scfop-oll&lesson=simplified-oll_eo_dot',
                          PLL: '/learn?method=simplified-cfop&phase=scfop-pll&lesson=simplified-pll_t_perm'
                        },
                        Roux: {
                          'First Block': '/learn?method=roux&phase=roux-fb&lesson=roux-fb_dl_edge_base',
                          'Second Block': '/learn?method=roux&phase=roux-sb&lesson=roux-sb_dr_edge_m_drop',
                          CMLL: '/learn?method=roux&phase=roux-cmll&lesson=roux-cmll_o_adj',
                          LSE: '/learn?method=roux&phase=roux-lse&lesson=roux-lse_eo_arrow'
                        },
                        ZZ: {
                          EOLine: '/learn?method=zz&phase=zz-eoline&lesson=zz-eoline_4bad_front',
                          Z2L: '/learn?method=zz&phase=zz-f2l&lesson=zz-zzf2l_dl_anchor',
                          LL: '/learn?method=zz&phase=zz-ll&lesson=zz-coll_h_1'
                        },
                        Beginner: {
                          'First Layer': '/learn?method=beginner&phase=phase_1_white_cross&lesson=beginner-phase_1_white_cross-cross_standard',
                          'Second Layer': '/learn?method=beginner&phase=phase_3_second_layer_edges&lesson=beginner-phase_3_second_layer_edges-middle_edge_right',
                          'Third Layer': '/learn?method=beginner&phase=phase_4_top_yellow_cross&lesson=beginner-phase_4_top_yellow_cross-yellow_cross_alg'
                        }
                      };
                      return routeMap[phaseMethod]?.[worstStat.phase] || '/learn';
                    })();

                    const tipMap: Record<string, string> = {
                      Cross: 'Plan all 4 cross edges in inspection and execute relatively on D with minimal rotations.',
                      F2L: 'Turn slightly slower during transitions to track the next pair before finishing the active slot.',
                      OLL: 'Recognize top yellow patterns and side bars instantly instead of pausing for extra U turns.',
                      PLL: 'Spot headlights and 2-sided blocks early to launch permutation with zero hesitation.',
                      'First Block': 'Trace the DL anchor edge plus a 1×2×2 square during inspection before moving.',
                      'Second Block': 'Track DR while wrapping First Block and use <R, r, U, M> inserts to stay rotationless.',
                      CMLL: 'Lock down 2-look recognition cues first, then drill high-frequency CMLL cases by pattern.',
                      LSE: 'Look ahead to UL/UR placement during EO so 4a flows cleanly into 4b and 4c.',
                      EOLine: 'Count bad edges using the U/D rule during inspection and place DF/DB together.',
                      Z2L: 'Restrict turning strictly to <R, U, L> to protect edge orientation and sustain lookahead.',
                      LL: 'Chain EO-preserving COLL cases directly into fast edge-only EPLL finishes.'
                    };
                    const coachingTip = worstStat
                      ? tipMap[worstStat.phase] || `Drill ${worstStat.phase} recognition and transition pacing to bring its share closer to ${worstStat.targetSharePct.toFixed(0)}%.`
                      : '';

                    return (
                      <Card className="lg:col-span-5 rounded-2xl p-4 sm:p-6 hover:translate-y-0 text-left">
                        <div className="flex flex-col h-full gap-4">
                          {/* Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                                <Brain className="w-4 h-4 text-primary" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight leading-snug truncate">
                                  AI Coach Directives
                                </h3>
                                <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400 leading-snug">
                                  Based on {methodPhaseSolves.length} phased {phaseMethod} solve{methodPhaseSolves.length === 1 ? '' : 's'}
                                </p>
                              </div>
                            </div>
                            {worstStat && (
                              <Badge
                                variant="outline"
                                className={clsx('px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-full shrink-0 border', severityClass)}
                              >
                                {severityLabel}
                              </Badge>
                            )}
                          </div>

                          {/* Body */}
                          {worstStat && worstStat.time > worstStat.target ? (
                            <div className="flex-1 flex flex-col gap-3">
                              {/* Structured Bottleneck Block */}
                              <div className="flex-1 rounded-2xl p-4 sm:p-5 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] flex flex-col justify-center gap-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                                    {worstStat.phase} Bottleneck
                                  </h4>
                                  <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">
                                    Save ~{worstStat.recoverableSec.toFixed(2)}s
                                  </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                  <div className="min-w-0 rounded-xl px-2 py-2 sm:px-2.5 sm:py-2.5 bg-white/80 dark:bg-black/25 border border-slate-200/60 dark:border-white/[0.06] flex flex-col items-center justify-center text-center">
                                    <div className="text-[9px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">Actual</div>
                                    <div className="text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{worstStat.time.toFixed(2)}s</div>
                                  </div>
                                  <div className="min-w-0 rounded-xl px-2 py-2 sm:px-2.5 sm:py-2.5 bg-white/80 dark:bg-black/25 border border-slate-200/60 dark:border-white/[0.06] flex flex-col items-center justify-center text-center">
                                    <div className="text-[9px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">Target</div>
                                    <div className="text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{worstStat.target.toFixed(2)}s</div>
                                  </div>
                                  <div className="min-w-0 rounded-xl px-2 py-2 sm:px-2.5 sm:py-2.5 bg-white/80 dark:bg-black/25 border border-slate-200/60 dark:border-white/[0.06] flex flex-col items-center justify-center text-center">
                                    <div className="text-[9px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">Share</div>
                                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5 leading-tight tabular-nums flex flex-wrap items-baseline justify-center gap-x-1">
                                      <span>{worstStat.actualSharePct.toFixed(1)}%</span>
                                      <span className="text-[10px] font-normal text-slate-500 dark:text-gray-400 whitespace-nowrap">vs {worstStat.targetSharePct.toFixed(0)}%</span>
                                    </div>
                                  </div>
                                </div>

                                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-gray-300 leading-relaxed whitespace-normal">
                                  {coachingTip}
                                </p>
                              </div>

                              {/* Slim Secondary Insight Row */}
                              {secondaryWatch ? (
                                <div className="rounded-xl px-3.5 py-2.5 bg-slate-50/70 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                                  <span className="text-slate-600 dark:text-gray-300 truncate">
                                    Secondary watch: <strong className="text-slate-900 dark:text-white">{secondaryWatch.phase}</strong>
                                  </span>
                                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                                    +{secondaryWatch.deltaPct.toFixed(1)}% over target
                                  </span>
                                </div>
                              ) : strongestStat && strongestStat.deltaPct <= 0 ? (
                                <div className="rounded-xl px-3.5 py-2.5 bg-slate-50/70 dark:bg-white/[0.025] border border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                                  <span className="text-slate-600 dark:text-gray-300 truncate">
                                    Strongest phase: <strong className="text-slate-900 dark:text-white">{strongestStat.phase}</strong>
                                  </span>
                                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                    {strongestStat.deltaPct.toFixed(1)}% under target
                                  </span>
                                </div>
                              ) : null}

                              {methodAo5 && methodPhaseAvgSec > 0 && methodAo5 < methodPhaseAvgSec && (
                                <div className="rounded-xl px-3.5 py-2.5 bg-emerald-500/8 border border-emerald-500/20 flex items-center justify-between gap-2 text-xs">
                                  <span className="text-slate-700 dark:text-gray-200 truncate">
                                    Recent {phaseMethod} Ao5 beating avg
                                  </span>
                                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                    {methodAo5.toFixed(2)}s vs {methodPhaseAvgSec.toFixed(2)}s
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex-1 rounded-2xl p-4 sm:p-5 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] flex flex-col justify-center gap-2">
                              <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                                {phaseSplitsData.length === 0 ? 'Record Phased Solves' : 'Balanced Phase Splits'}
                              </h4>
                              <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                                {phaseSplitsData.length === 0
                                  ? `Enable Multi-Tap phase tracking in Practice Timer while solving ${phaseMethod} to pinpoint your slowest step and recoverable seconds.`
                                  : `All tracked ${phaseMethod} phases are within target ratios. Keep logging solves to sharpen precision.`}
                              </p>
                            </div>
                          )}

                          {/* High-Contrast Pinned Action Footer */}
                          <div className="pt-3.5 border-t border-slate-200/60 dark:border-white/[0.07] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <Button
                              variant="glow"
                              size="sm"
                              onClick={() => navigate(fallbackRoute)}
                              className="!w-full sm:!w-auto sm:flex-1 h-10 px-4 text-xs font-bold gap-1.5 rounded-xl justify-center whitespace-nowrap"
                            >
                              <span>{worstStat ? `Drill ${worstStat.phase}` : 'Open Practice Timer'}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate('/coach')}
                              className="!w-full sm:!w-auto h-10 px-4 text-xs font-bold rounded-xl justify-center text-slate-700 dark:text-gray-200 hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                            >
                              Full Report
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })()}
                </div>
            </motion.div>
          )}


          {/* =========================================
                 TAB 3: METHOD COMPARISON (UNIFIED SPIDER CHART)
             ========================================= */}
          {activeTab === 'comparison' && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex flex-col gap-5 sm:gap-6 w-full">
               <div className="glass-panel rounded-2xl p-4 sm:p-6 pb-6 sm:pb-7 w-full overflow-visible flex flex-col">
                 <div className="mb-5 w-full text-left">
                   <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mb-1.5">Unified Method Comparison</h3>
                   <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed max-w-2xl">
                     Maps your phase efficiency across all practiced methods on a unified 1–4 sequence scale so you can compare balance, speed, and volume side by side.
                   </p>
                 </div>

                 {(() => {
                     const availableMethods = ['CFOP', 'Simplified CFOP', 'Roux', 'ZZ', 'Beginner'].filter(m => methodRadarData.some(d => d[m] !== undefined));
                     
                     const comparisonInsights = (() => {
                          let bestMethod = '';
                          let bestPhase = '';
                          let highestScore = 0;
                          let weakestPhase = '';
                          let lowestScore = Infinity;

                          const allMethodStats: { method: string, phases: { name: string, score: number }[] }[] = [];

                          availableMethods.forEach(m => {
                              const mSolves = validSessionSolves.filter(s => (s.method || 'CFOP') === m && s.phaseSplits && Object.keys(s.phaseSplits).length > 0);
                              if (mSolves.length > 0) {
                                  const phaseTotals: Record<string, number> = {};
                                  const phaseCounts: Record<string, number> = {};
                                  let totalMs = 0;

                                  mSolves.forEach(solve => {
                                      totalMs += (solve.timeMs + (solve.penalty === '+2' ? 2000 : 0));
                                      Object.entries(solve.phaseSplits as Record<string, number>).forEach(([phase, timeMs]) => {
                                          phaseTotals[phase] = (phaseTotals[phase] || 0) + timeMs;
                                          phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
                                      });
                                  });

                                  const avgMethodSec = (totalMs / mSolves.length) / 1000;
                                  const targetIdeals = IDEALS[m] || IDEALS['CFOP'];
                                  const idealKeys = Object.keys(targetIdeals);
                                  const mPhases: { name: string, score: number }[] = [];

                                  idealKeys.forEach((phaseName) => {
                                      if (phaseTotals[phaseName]) {
                                          const trueAvgSec = (phaseTotals[phaseName] / phaseCounts[phaseName]) / 1000;
                                          const expectedRatio = targetIdeals[phaseName];
                                          const targetSec = avgMethodSec * expectedRatio;
                                          const efficiency = Math.round((targetSec / trueAvgSec) * 100);
                                          
                                          mPhases.push({ name: phaseName, score: efficiency });

                                          if (efficiency > highestScore) {
                                              highestScore = efficiency;
                                              bestMethod = m;
                                              bestPhase = phaseName;
                                          }
                                      }
                                  });
                                  allMethodStats.push({ method: m, phases: mPhases });
                              }
                          });

                          allMethodStats.forEach(stat => {
                              if (stat.method !== bestMethod) {
                                  stat.phases.forEach(p => {
                                      if (p.score < lowestScore) {
                                          lowestScore = p.score;
                                          weakestPhase = p.name;
                                      }
                                  });
                              }
                          });

                          if (!bestMethod && allMethodStats.length > 0) {
                              bestMethod = allMethodStats[0].method;
                              bestPhase = allMethodStats[0].phases[0]?.name || 'Phase 1';
                          }
                          if (lowestScore === Infinity && allMethodStats.length > 0) {
                              weakestPhase = allMethodStats[0].phases[0]?.name || 'Phase 1';
                          }

                          return { bestMethod, bestPhase, weakestPhase };
                     })();

                     return availableMethods.length > 0 ? (
                         <div className="flex flex-col lg:flex-row gap-6 w-full items-center lg:items-stretch">
                             
                             {/* OVERLAPPING RADAR CHART */}
                              <div
                                ref={radarOuterRef}
                                onPointerDown={radarTooltip.handleContainerPointerDown}
                                onPointerMove={radarTooltip.handleContainerPointerMove}
                                className="w-full lg:flex-1 h-[340px] sm:h-[440px] lg:h-auto lg:min-h-[460px] relative glass-panel rounded-2xl p-2 sm:p-4 flex flex-col justify-center items-center overflow-visible"
                              >
                                  <ResponsiveContainer width="99%" height="100%">
                                      <RadarChart
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={isMobile ? "60%" : "70%"}
                                        data={methodRadarData}
                                        onMouseMove={(state: any) => radarTooltip.handleChartMouseMove(state?.activeTooltipIndex)}
                                        onMouseLeave={radarTooltip.handleChartMouseLeave}
                                      >
                                         <defs>
                                            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                                                <feGaussianBlur stdDeviation="3" result="blur" />
                                                <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                            </filter>
                                         </defs>
                                         <PolarGrid stroke={isDarkMode ? '#374151' : '#e2e8f0'} />
                                         <PolarAngleAxis dataKey="phase" tick={{ fill: isDarkMode ? '#9CA3AF' : '#64748B', fontSize: isMobile ? 9 : 12, fontWeight: 'bold' }} />
                                         <PolarRadiusAxis angle={30} domain={[0, 150]} tick={false} axisLine={false} />
                                         <Tooltip content={() => null} cursor={false} isAnimationActive={false} wrapperStyle={{ display: 'none' }} />
                                         
                                         <Radar 
                                            name="Target (100%)" 
                                            dataKey="Target" 
                                            stroke="currentColor" 
                                            className="text-primary"
                                            strokeWidth={2} 
                                            fill="transparent" 
                                            strokeDasharray="4 4"
                                            isAnimationActive={false}
                                            activeDot={false}
                                            dot={(dotProps: any) => {
                                              if (dotProps.cx == null || dotProps.cy == null || isNaN(dotProps.cx) || isNaN(dotProps.cy)) {
                                                return <g key={`empty-radar-target-${dotProps.index}`} />;
                                              }
                                              return (
                                                <g
                                                  key={`radar-target-${dotProps.index}`}
                                                  data-chart-dot-hit="true"
                                                  data-chart-dot-index={dotProps.index}
                                                  data-chart-primary="true"
                                                  className="cursor-pointer"
                                                  style={{ WebkitTapHighlightColor: 'transparent' }}
                                                  onPointerDown={radarTooltip.handleDotPointerDown}
                                                  onPointerUp={(e) => radarTooltip.handleDotPointerUp(e, dotProps.index, 'Target')}
                                                  onClick={(e) => radarTooltip.handleDotClick(e, dotProps.index, 'Target')}
                                                >
                                                  <circle
                                                    data-dot-visual="true"
                                                    data-base-r="2.5"
                                                    data-active-r="5"
                                                    data-base-stroke=""
                                                    data-active-stroke="#fff"
                                                    data-base-sw="0"
                                                    data-active-sw="2"
                                                    cx={dotProps.cx}
                                                    cy={dotProps.cy}
                                                    r={2.5}
                                                    fill="var(--primary)"
                                                    strokeWidth={0}
                                                  />
                                                  <circle cx={dotProps.cx} cy={dotProps.cy} r={16} fill="transparent" />
                                                </g>
                                              );
                                            }}
                                        />                                         
                                         {availableMethods.map(m => !hiddenMethods.includes(m) && (
                                             <Radar 
                                                key={m} 
                                                name={m} 
                                                dataKey={m} 
                                                stroke={METHOD_COLORS[m]} 
                                                strokeWidth={1.5} 
                                                fill={METHOD_COLORS[m]} 
                                                fillOpacity={0.2}
                                                isAnimationActive={false}
                                                activeDot={false}
                                                style={{ filter: 'url(#glow)' }}
                                                dot={(dotProps: any) => {
                                                  if (
                                                    dotProps.cx == null ||
                                                    dotProps.cy == null ||
                                                    isNaN(dotProps.cx) ||
                                                    isNaN(dotProps.cy) ||
                                                    dotProps.value === undefined ||
                                                    dotProps.value === null
                                                  ) {
                                                    return <g key={`empty-radar-${m}-${dotProps.index}`} />;
                                                  }
                                                  return (
                                                    <g
                                                      key={`radar-${m}-${dotProps.index}`}
                                                      data-chart-dot-hit="true"
                                                      data-chart-dot-index={dotProps.index}
                                                      className="cursor-pointer"
                                                      style={{ WebkitTapHighlightColor: 'transparent' }}
                                                      onPointerDown={radarTooltip.handleDotPointerDown}
                                                      onPointerUp={(e) => radarTooltip.handleDotPointerUp(e, dotProps.index, m)}
                                                      onClick={(e) => radarTooltip.handleDotClick(e, dotProps.index, m)}
                                                    >
                                                      <circle
                                                        data-dot-visual="true"
                                                        data-base-r="3.5"
                                                        data-active-r="5.5"
                                                        data-base-stroke=""
                                                        data-active-stroke="#fff"
                                                        data-base-sw="0"
                                                        data-active-sw="2"
                                                        cx={dotProps.cx}
                                                        cy={dotProps.cy}
                                                        r={3.5}
                                                        fill={METHOD_COLORS[m]}
                                                        strokeWidth={0}
                                                      />
                                                      <circle cx={dotProps.cx} cy={dotProps.cy} r={16} fill="transparent" />
                                                    </g>
                                                  );
                                                }}
                                             />
                                         ))}
                                     </RadarChart>
                                 </ResponsiveContainer>
                                 <AnchoredChartTooltip
                                   channel={radarTooltip.channel}
                                   getTooltipKey={(a) => `radar-${a.index}`}
                                   renderContent={(a) => {
                                     const activeRow = methodRadarData[a.index];
                                     if (!activeRow) return null;
                                     const payload = [
                                       { dataKey: 'Target', value: 100, color: 'var(--primary)', payload: activeRow },
                                       ...availableMethods
                                         .filter(m => !hiddenMethods.includes(m) && activeRow[m] !== undefined)
                                         .map(m => ({ dataKey: m, value: activeRow[m], color: METHOD_COLORS[m], payload: activeRow }))
                                     ];
                                     return <CustomRadarTooltip active label={activeRow.phase} payload={payload} />;
                                   }}
                                 />
                             </div>

                             {/* RIGHT COLUMN: HOW TO READ + LEGEND CONTROLS + AI METHOD INSIGHTS */}
                             <div className="w-full lg:w-[340px] flex flex-col space-y-3.5 shrink-0">
                                 {/* How to Read This Chart */}
                                 <Card className="rounded-2xl p-4 hover:translate-y-0 bg-slate-50/70 dark:bg-white/[0.025] text-left">
                                     <h4 className="text-[10px] font-mono font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 pb-2 border-b border-slate-200/60 dark:border-white/[0.07]">
                                       How to Read This Chart
                                     </h4>
                                     <div className="flex items-start gap-3">
                                       <div className="flex flex-col gap-2 mt-0.5 shrink-0">
                                         <div className="flex items-center gap-2">
                                           <div className="w-4 border-t-2 border-dashed border-primary" />
                                           <span className="text-[11px] font-semibold text-slate-900 dark:text-white leading-none">100% Target</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                           <div className="w-4 h-2 rounded-[2px] theme-tint-bg border theme-tint-border" />
                                           <span className="text-[11px] font-semibold text-slate-900 dark:text-white leading-none">Efficiency</span>
                                         </div>
                                       </div>
                                       <div className="w-px h-9 bg-slate-200/80 dark:bg-white/10 shrink-0" />
                                       <p className="text-[11px] text-slate-600 dark:text-gray-400 leading-snug">
                                         <strong className="text-slate-900 dark:text-white">&gt;100%:</strong> faster than target.<br />
                                         <strong className="text-slate-900 dark:text-white">&lt;100%:</strong> time-loss bottleneck.
                                       </p>
                                     </div>
                                 </Card>

                                 {/* Legend Controls */}
                                 <Card className="rounded-2xl p-4 hover:translate-y-0 bg-slate-50/70 dark:bg-white/[0.025] text-left">
                                     <h4 className="text-[10px] font-mono font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 pb-2 border-b border-slate-200/60 dark:border-white/[0.07]">
                                       Legend Controls
                                     </h4>
                                     <div className="flex flex-col gap-2">
                                         {availableMethods.map(m => (
                                             <button
                                                 key={m}
                                                 type="button"
                                                 onClick={() => toggleMethodInLegend(m)}
                                                 className={clsx(
                                                     "flex items-center justify-between px-3 py-2 rounded-xl transition-[background-color,border-color,opacity] duration-150 border cursor-pointer",
                                                     hiddenMethods.includes(m)
                                                       ? "bg-slate-100 dark:bg-white/5 border-transparent opacity-50 grayscale"
                                                       : "bg-white/80 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/10"
                                                 )}
                                             >
                                                 <div className="flex items-center gap-2">
                                                     <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: METHOD_COLORS[m] }} />
                                                     <span className="text-xs font-bold text-slate-900 dark:text-white">{m}</span>
                                                 </div>
                                                 <div className={clsx("w-4 h-4 rounded-full border flex items-center justify-center transition-colors", !hiddenMethods.includes(m) ? "bg-primary border-primary" : "border-slate-300 dark:border-gray-600 bg-transparent")}>
                                                     {!hiddenMethods.includes(m) && <Check className="w-2.5 h-2.5 text-white" />}
                                                 </div>
                                             </button>
                                         ))}
                                     </div>
                                 </Card>

                                 {/* Redesigned AI Method Insights Card */}
                                 {(() => {
                                   const mostPracticed = coachReport.methodBreakdown[0] || null;
                                   const fastestAvg = coachReport.methodBreakdown.length > 0
                                     ? [...coachReport.methodBreakdown].sort((a, b) => a.avgMs - b.avgMs)[0]
                                     : null;
                                   const peakEffMetric = coachReport.methodBreakdown
                                     .filter((m) => m.efficiencyPct !== null)
                                     .sort((a, b) => (b.efficiencyPct || 0) - (a.efficiencyPct || 0))[0] || null;
                                   const peakEffLabel = peakEffMetric
                                     ? `${peakEffMetric.method} (${peakEffMetric.efficiencyPct}%)`
                                     : comparisonInsights.bestMethod
                                       ? `${comparisonInsights.bestMethod} (${comparisonInsights.bestPhase})`
                                       : '--';
                                   const milestoneUrl = `/learn?method=${coachReport.curriculumStats.courseId}&phase=${coachReport.curriculumStats.nextPhaseId}&lesson=${coachReport.curriculumStats.nextLessonId}`;

                                   return (
                                     <Card className="rounded-2xl p-4 hover:translate-y-0 theme-tint-border text-left">
                                        <div className="flex flex-col gap-3.5">
                                            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-200/60 dark:border-white/[0.07]">
                                                <div className="w-8 h-8 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
                                                    <Brain className="w-4 h-4 text-primary" />
                                                </div>
                                                <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                                                    AI Method Insights
                                                </h4>
                                            </div>

                                            {/* 3-Row Snapshot Grid */}
                                            <div className="space-y-1.5">
                                                <div className="rounded-xl px-3 py-2 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                                                    <span className="text-slate-500 dark:text-gray-400 shrink-0">Most Practiced</span>
                                                    <span className="font-mono font-bold text-slate-900 dark:text-white truncate text-right">
                                                      {mostPracticed ? `${mostPracticed.method} (${formatSec(mostPracticed.avgMs)} • ${mostPracticed.solveCount})` : '--'}
                                                    </span>
                                                </div>
                                                <div className="rounded-xl px-3 py-2 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                                                    <span className="text-slate-500 dark:text-gray-400 shrink-0">Fastest Avg</span>
                                                    <span className="font-mono font-bold text-slate-900 dark:text-white truncate text-right">
                                                      {fastestAvg ? `${fastestAvg.method} (${formatSec(fastestAvg.avgMs)})` : '--'}
                                                    </span>
                                                </div>
                                                <div className="rounded-xl px-3 py-2 theme-tint-bg border theme-tint-border flex items-center justify-between gap-2 text-xs">
                                                    <span className="text-slate-700 dark:text-gray-200 shrink-0">Peak Efficiency</span>
                                                    <span className="font-mono font-bold text-slate-900 dark:text-white truncate text-right">
                                                      {peakEffLabel}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Concise 2-line Takeaway */}
                                            <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed line-clamp-2">
                                              Focus your primary <strong className="text-slate-900 dark:text-white">{coachReport.primaryMethod}</strong> runs on your next high-ROI milestone: <strong className="text-slate-900 dark:text-white">{coachReport.curriculumStats.nextPhaseTitle}</strong>.
                                            </p>

                                            {/* Action Footer */}
                                            <div className="flex flex-col gap-2 pt-1">
                                                <Button
                                                  variant="glow"
                                                  size="sm"
                                                  onClick={() => navigate(milestoneUrl)}
                                                  className="w-full h-10 px-4 text-xs font-bold gap-1.5 rounded-xl justify-center whitespace-nowrap"
                                                >
                                                  <span className="truncate">Open {coachReport.curriculumStats.nextPhaseTitle}</span>
                                                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                                </Button>
                                                <button
                                                  type="button"
                                                  onClick={() => navigate('/coach')}
                                                  className="text-[11px] font-bold text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-colors text-center py-1 cursor-pointer"
                                                >
                                                  View Full Neural Coach Report →
                                                </button>
                                            </div>
                                        </div>
                                     </Card>
                                   );
                                 })()}
                             </div>
                         </div>
                     ) : (
                         <div className="text-slate-500 dark:text-gray-500 text-center py-12 flex flex-col items-center w-full">
                             <Layers className="w-12 h-12 opacity-30 mb-3" />
                             <p className="font-bold text-sm">No multi-tap phase data available to compare methods.</p>
                             <p className="text-xs mt-1">Use the "Track Phases" tool in Practice mode across different methods.</p>
                         </div>
                     )
                 })()}
               </div>
            </motion.div>
          )}

        </>
      )}
    </PageTransition>
  );
}