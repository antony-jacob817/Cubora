export type CoachingReadiness = 'empty' | 'calibrating' | 'ready';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type Momentum = 'accelerating' | 'steady' | 'plateaued';

export type CoachingMethod = 'CFOP' | 'Simplified CFOP' | 'Roux' | 'ZZ' | 'Beginner';

export type MethodFilter = 'ALL' | CoachingMethod;

export const ALL_METHODS: CoachingMethod[] = [
  'CFOP',
  'Simplified CFOP',
  'Roux',
  'ZZ',
  'Beginner'
];

export const METHOD_TO_COURSE_ID: Record<CoachingMethod, string> = {
  CFOP: 'cfop',
  'Simplified CFOP': 'simplified-cfop',
  Roux: 'roux',
  ZZ: 'zz',
  Beginner: 'beginner'
};

export type ConsistencyGrade = 'S' | 'A' | 'B' | 'C' | 'D' | '—';

export type AnalyzerKey = 'phase_splits' | 'volatility' | 'penalties' | 'curriculum' | 'plateau';

export interface SolveInput {
  _id?: string;
  id?: string;
  timeMs: number;
  penalty?: string | null;
  method?: string | null;
  date?: string | number | Date | null;
  createdAt?: string | number | Date | null;
  isDeleted?: boolean;
  phaseSplits?: Record<string, number> | null;
  sessionId?: string | null;
}

export interface CoachingDirective {
  id: string;
  analyzer: AnalyzerKey;
  severity: Severity;
  title: string;
  summary: string;
  metricBadge: string;
  recoverableMs?: number;
  ctaLabel: string;
  targetRoute: string;
  courseId?: string;
  phaseId?: string;
  lessonId?: string;
}

export interface PhaseSplitBenchmark {
  phase: string;
  actualMs: number;
  targetMs: number;
  actualSharePct: number;
  targetSharePct: number;
  deltaPct: number;
  recoverableMs: number;
  status: 'optimal' | 'watch' | 'high' | 'critical';
  academyRoute: string;
  phaseId: string;
}

export interface TargetedDrill {
  id: string;
  title: string;
  category: 'Phase' | 'Lookahead' | 'Discipline' | 'Curriculum' | 'Speed';
  durationLabel: string;
  durationMinutes: number;
  why: string;
  impactLabel: string;
  targetRoute: string;
  priority: number;
}

export interface MethodComparisonMetric {
  method: CoachingMethod;
  solveCount: number;
  phasedCount: number;
  avgMs: number;
  pbMs: number;
  efficiencyPct: number | null;
}

export interface MethodCountSummary {
  method: CoachingMethod;
  validCount: number;
  splitCount: number;
  latestTimestampMs: number;
}

export interface MethodPhaseBenchmarkGroup {
  method: CoachingMethod;
  splitCount: number;
  benchmarks: PhaseSplitBenchmark[];
  weakestPhase: PhaseSplitBenchmark | null;
}

export interface CurriculumPhaseSummary {
  phaseId: string;
  title: string;
  prefix: string;
  totalCount: number;
  completedCount: number;
  sampleLessonId: string;
}

export interface CurriculumProgressSummary {
  courseId: string;
  courseLabel: string;
  completedCount: number;
  totalCount: number;
  pct: number;
  nextPhaseId: string;
  nextPhaseTitle: string;
  nextLessonId: string;
  phases: CurriculumPhaseSummary[];
}

export type CoachPromptId =
  | 'biggest_weakness'
  | 'break_barrier'
  | 'phase_breakdown'
  | 'consistency_check'
  | 'next_curriculum'
  | 'session_plan';

export interface CoachPromptPreset {
  id: CoachPromptId;
  label: string;
}

export interface CoachAnswer {
  promptId: CoachPromptId;
  headline: string;
  body: string;
  metricsUsed: string[];
  actionLabel?: string;
  actionRoute?: string;
  secondaryLabel?: string;
  secondaryRoute?: string;
}

export interface CoachingReport {
  readiness: CoachingReadiness;
  methodFilter: MethodFilter;
  methodCourseId: string;
  isSmallSample: boolean;
  allValidSolvesCount: number;
  practicedMethodsCount: number;
  methodCounts: MethodCountSummary[];
  generatedAtMs: number;
  totalSolves: number;
  validSolves: number;
  primaryMethodSolveCount: number;
  phasedSolvesCount: number;
  totalSplitCount: number;
  primaryMethodSplitCount: number;
  recentWindowSize: number;
  primaryMethod: CoachingMethod;
  pbMs: number | null;
  globalAvgMs: number | null;
  recentAo5Ms: number | null;
  recentAo12Ms: number | null;
  stdDevMs: number;
  cvPercent: number;
  medianRecentMs: number | null;
  spikeCount: number;
  spikeRatioPct: number;
  consistencyGrade: ConsistencyGrade;
  plusTwoCount: number;
  dnfCount: number;
  recentSampleSize: number;
  plusTwoRate: number;
  dnfRate: number;
  momentum: Momentum;
  momentumDeltaPct: number;
  momentumDeltaSec: number;
  momentumComparisonCount: number;
  momentumLabel: string;
  nextBarrierMs: number | null;
  nextBarrierLabel: string;
  directives: CoachingDirective[];
  phaseBenchmarks: PhaseSplitBenchmark[];
  phaseBenchmarkGroups: MethodPhaseBenchmarkGroup[];
  weakestPhase: PhaseSplitBenchmark | null;
  drills: TargetedDrill[];
  methodBreakdown: MethodComparisonMetric[];
  curriculumStats: CurriculumProgressSummary;
}

export interface AnalyzeCubingProfileInput {
  solves: SolveInput[];
  completedLessonIds?: string[];
  methodFilter?: MethodFilter;
}

export const COACH_PROMPT_PRESETS: CoachPromptPreset[] = [
  { id: 'biggest_weakness', label: 'Biggest weakness?' },
  { id: 'break_barrier', label: 'How do I break my next barrier?' },
  { id: 'phase_breakdown', label: 'Phase split check' },
  { id: 'consistency_check', label: 'Why are my times inconsistent?' },
  { id: 'next_curriculum', label: 'What should I learn next?' },
  { id: 'session_plan', label: '15-min practice plan' }
];

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3
};

interface PhaseTargetMeta {
  ratio: number;
  courseId: string;
  phaseId: string;
  lessonId: string;
  drillTitle: string;
  tip: string;
}

// Canonical phase share ratios for coaching diagnostics
const PHASE_TARGETS: Record<CoachingMethod, Record<string, PhaseTargetMeta>> = {
  CFOP: {
    Cross: {
      ratio: 0.12,
      courseId: 'cfop',
      phaseId: 'cfop-cross',
      lessonId: 'cfop-adv_cross_relative_pair',
      drillTitle: '8-Move Cross Planning',
      tip: 'Plan all 4 cross edges during inspection and drop them relatively without cube rotations.'
    },
    F2L: {
      ratio: 0.5,
      courseId: 'cfop',
      phaseId: 'cfop-f2l',
      lessonId: 'cfop-f2l_01',
      drillTitle: 'Full F2L Case Drills',
      tip: 'Slow down turning to eliminate pauses between pairs and favor back-slot insertions.'
    },
    OLL: {
      ratio: 0.17,
      courseId: 'cfop',
      phaseId: 'cfop-oll',
      lessonId: 'cfop-oll_01',
      drillTitle: '1-Look OLL Recognition',
      tip: 'Recognize top-layer shapes and side bars immediately after the final F2L pair.'
    },
    PLL: {
      ratio: 0.21,
      courseId: 'cfop',
      phaseId: 'cfop-pll',
      lessonId: 'cfop-pll_aa',
      drillTitle: 'Full PLL Speed Drills',
      tip: 'Spot headlights and 2-sided bars to remove unnecessary U-layer scanning before PLL.'
    }
  },
  'Simplified CFOP': {
    Cross: {
      ratio: 0.14,
      courseId: 'simplified-cfop',
      phaseId: 'scfop-cross',
      lessonId: 'simplified-cross_trick_1_align_later',
      drillTitle: 'Cross on the Bottom',
      tip: 'Solve the white cross on D so you transition straight into F2L with zero cube flip.'
    },
    F2L: {
      ratio: 0.46,
      courseId: 'simplified-cfop',
      phaseId: 'scfop-f2l',
      lessonId: 'simplified-f2l_basic_insert_right',
      drillTitle: 'Intuitive F2L Pairs',
      tip: 'Track the edge that replaces the corner slot and pair pieces before inserting.'
    },
    '2-Look OLL': {
      ratio: 0.18,
      courseId: 'simplified-cfop',
      phaseId: 'scfop-oll',
      lessonId: 'simplified-oll_eo_dot',
      drillTitle: '2-Look OLL Triggers',
      tip: 'Drill all 3 edge-orientation shapes and 7 corner orientations until muscle memory clicks.'
    },
    '2-Look PLL': {
      ratio: 0.22,
      courseId: 'simplified-cfop',
      phaseId: 'scfop-pll',
      lessonId: 'simplified-pll_t_perm',
      drillTitle: '2-Look PLL Finishes',
      tip: 'Keep headlights on the Left for T-Perm and solved bars at the Back for U-Perms.'
    }
  },
  Roux: {
    'First Block': {
      ratio: 0.22,
      courseId: 'roux',
      phaseId: 'roux-fb',
      lessonId: 'roux-fb_dl_edge_base',
      drillTitle: 'First Block Efficiency',
      tip: 'Use inspection to trace the DL anchor edge plus at least one 1×2×2 square.'
    },
    'Second Block': {
      ratio: 0.28,
      courseId: 'roux',
      phaseId: 'roux-sb',
      lessonId: 'roux-sb_dr_edge_m_drop',
      drillTitle: 'Second Block <R, r, U, M>',
      tip: 'Track DR while completing First Block and rely on M-slice/wide inserts to stay rotationless.'
    },
    CMLL: {
      ratio: 0.22,
      courseId: 'roux',
      phaseId: 'roux-cmll',
      lessonId: 'roux-cmll_o_adj',
      drillTitle: 'CMLL Recognition Sets',
      tip: 'Master the 2-look bridge first, then chip away at the 8 CMLL sets by sticker pattern.'
    },
    LSE: {
      ratio: 0.28,
      courseId: 'roux',
      phaseId: 'roux-lse',
      lessonId: 'roux-lse_eo_arrow',
      drillTitle: 'LSE <M, U> Flow',
      tip: 'Predict UL/UR placement before finishing EO so 4a flows seamlessly into 4b and 4c.'
    }
  },
  ZZ: {
    EOline: {
      ratio: 0.18,
      courseId: 'zz',
      phaseId: 'zz-eoline',
      lessonId: 'zz-eoline_4bad_front',
      drillTitle: 'EOline Inspection Drills',
      tip: 'Count bad edges in inspection using the U/D sticker rule and solve DF/DB together.'
    },
    ZZF2L: {
      ratio: 0.5,
      courseId: 'zz',
      phaseId: 'zz-f2l',
      lessonId: 'zz-zzf2l_dl_anchor',
      drillTitle: 'Rotationless <R, U, L> ZZF2L',
      tip: 'Restrict turning strictly to R, U, and L to preserve edge orientation and look ahead.'
    },
    COLL: {
      ratio: 0.18,
      courseId: 'zz',
      phaseId: 'zz-ll',
      lessonId: 'zz-coll_h_1',
      drillTitle: 'COLL Corner Solving',
      tip: 'Use EO-preserving COLL cases to guarantee fast edge-only EPLL finishes.'
    },
    EPLL: {
      ratio: 0.14,
      courseId: 'zz',
      phaseId: 'zz-ll',
      lessonId: 'zz-epll_ua',
      drillTitle: 'EPLL Speed Finishes',
      tip: 'Eliminate pauses between corner solving and Ua/Ub/H/Z edge cycles.'
    },
    'Last Layer': {
      ratio: 0.32,
      courseId: 'zz',
      phaseId: 'zz-ll',
      lessonId: 'zz-coll_h_1',
      drillTitle: 'COLL + EPLL Last Layer',
      tip: 'Chain EO-preserving COLL directly into one of the 4 fast EPLL edge cycles.'
    }
  },
  Beginner: {
    'White Cross': {
      ratio: 0.18,
      courseId: 'beginner',
      phaseId: 'phase_1_white_cross',
      lessonId: 'beginner-phase_1_white_cross-cross_standard',
      drillTitle: 'White Cross Alignment',
      tip: 'Solve each white edge matching its side center cleanly before moving to corners.'
    },
    '1st Layer': {
      ratio: 0.24,
      courseId: 'beginner',
      phaseId: 'phase_2_first_layer_corners',
      lessonId: 'beginner-phase_2_first_layer_corners-corner_right_trigger',
      drillTitle: 'First Layer Corner Triggers',
      tip: 'Keep yellow on top and repeat the 4-move Right-Hand Trigger cleanly until corners drop.'
    },
    '2nd Layer': {
      ratio: 0.24,
      courseId: 'beginner',
      phaseId: 'phase_3_second_layer_edges',
      lessonId: 'beginner-phase_3_second_layer_edges-middle_edge_right',
      drillTitle: 'Middle Layer Edge Inserts',
      tip: 'Ignore edges containing yellow and drill both right and left 8-move insertion flows.'
    },
    'Last Layer': {
      ratio: 0.34,
      courseId: 'beginner',
      phaseId: 'phase_4_top_yellow_cross',
      lessonId: 'beginner-phase_4_top_yellow_cross-yellow_cross_alg',
      drillTitle: 'Yellow Cross to Final Corners',
      tip: 'Keep your final D-layer turn discipline sharp during Phase 7 without rotating the cube.'
    },
    'First Layer': {
      ratio: 0.3,
      courseId: 'beginner',
      phaseId: 'phase_1_white_cross',
      lessonId: 'beginner-phase_1_white_cross-cross_standard',
      drillTitle: 'White Cross & Corners',
      tip: 'Build the white cross matching side centers before repeating the Right-Hand Trigger on corners.'
    },
    'Second Layer': {
      ratio: 0.35,
      courseId: 'beginner',
      phaseId: 'phase_3_second_layer_edges',
      lessonId: 'beginner-phase_3_second_layer_edges-middle_edge_right',
      drillTitle: 'Middle Layer Edge Inserts',
      tip: 'Ignore edges containing yellow and drill both right and left 8-move insertion flows.'
    },
    'Third Layer': {
      ratio: 0.35,
      courseId: 'beginner',
      phaseId: 'phase_4_top_yellow_cross',
      lessonId: 'beginner-phase_4_top_yellow_cross-yellow_cross_alg',
      drillTitle: 'Yellow Cross to Final Corners',
      tip: 'Keep your final D-layer turn discipline sharp during Phase 7 without rotating the cube.'
    }
  }
};

interface CourseIndex {
  courseId: string;
  courseLabel: string;
  phases: CurriculumPhaseSummary[];
}

// Lightweight ID/count index mirroring src/data/academy.ts without bundling algorithm payloads
const CURRICULUM_INDEX: Record<string, CourseIndex> = {
  beginner: {
    courseId: 'beginner',
    courseLabel: 'Beginner Method',
    phases: [
      {
        phaseId: 'phase_1_white_cross',
        title: 'White Cross',
        prefix: 'beginner-phase_1_white_cross-',
        totalCount: 3,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_1_white_cross-cross_standard'
      },
      {
        phaseId: 'phase_2_first_layer_corners',
        title: 'First Layer Corners',
        prefix: 'beginner-phase_2_first_layer_corners-',
        totalCount: 3,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_2_first_layer_corners-corner_right_trigger'
      },
      {
        phaseId: 'phase_3_second_layer_edges',
        title: 'Second Layer Edges',
        prefix: 'beginner-phase_3_second_layer_edges-',
        totalCount: 3,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_3_second_layer_edges-middle_edge_right'
      },
      {
        phaseId: 'phase_4_top_yellow_cross',
        title: 'Top Yellow Cross',
        prefix: 'beginner-phase_4_top_yellow_cross-',
        totalCount: 1,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_4_top_yellow_cross-yellow_cross_alg'
      },
      {
        phaseId: 'phase_5_align_yellow_edges',
        title: 'Align Yellow Edges',
        prefix: 'beginner-phase_5_align_yellow_edges-',
        totalCount: 1,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_5_align_yellow_edges-align_edges_alg'
      },
      {
        phaseId: 'phase_6_position_top_corners',
        title: 'Position Top Corners',
        prefix: 'beginner-phase_6_position_top_corners-',
        totalCount: 1,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_6_position_top_corners-position_corners_alg'
      },
      {
        phaseId: 'phase_7_orient_top_corners',
        title: 'Orient Top Corners',
        prefix: 'beginner-phase_7_orient_top_corners-',
        totalCount: 1,
        completedCount: 0,
        sampleLessonId: 'beginner-phase_7_orient_top_corners-orient_corners_alg'
      }
    ]
  },
  'simplified-cfop': {
    courseId: 'simplified-cfop',
    courseLabel: 'Simplified CFOP',
    phases: [
      {
        phaseId: 'scfop-cross',
        title: 'Cross on the Bottom',
        prefix: 'simplified-cross_',
        totalCount: 3,
        completedCount: 0,
        sampleLessonId: 'simplified-cross_trick_1_align_later'
      },
      {
        phaseId: 'scfop-f2l',
        title: 'Intuitive F2L',
        prefix: 'simplified-f2l_',
        totalCount: 14,
        completedCount: 0,
        sampleLessonId: 'simplified-f2l_basic_insert_right'
      },
      {
        phaseId: 'scfop-oll',
        title: '2-Look OLL',
        prefix: 'simplified-oll_',
        totalCount: 10,
        completedCount: 0,
        sampleLessonId: 'simplified-oll_eo_dot'
      },
      {
        phaseId: 'scfop-pll',
        title: '2-Look PLL',
        prefix: 'simplified-pll_',
        totalCount: 6,
        completedCount: 0,
        sampleLessonId: 'simplified-pll_t_perm'
      }
    ]
  },
  cfop: {
    courseId: 'cfop',
    courseLabel: 'CFOP Mastery',
    phases: [
      {
        phaseId: 'cfop-pll',
        title: 'Full PLL (21)',
        prefix: 'cfop-pll_',
        totalCount: 21,
        completedCount: 0,
        sampleLessonId: 'cfop-pll_aa'
      },
      {
        phaseId: 'cfop-f2l',
        title: 'Full F2L (41)',
        prefix: 'cfop-f2l_',
        totalCount: 41,
        completedCount: 0,
        sampleLessonId: 'cfop-f2l_01'
      },
      {
        phaseId: 'cfop-oll',
        title: 'Full OLL (57)',
        prefix: 'cfop-oll_',
        totalCount: 57,
        completedCount: 0,
        sampleLessonId: 'cfop-oll_01'
      },
      {
        phaseId: 'cfop-cross',
        title: '8-Move Cross',
        prefix: 'cfop-adv_cross_',
        totalCount: 3,
        completedCount: 0,
        sampleLessonId: 'cfop-adv_cross_relative_pair'
      }
    ]
  },
  roux: {
    courseId: 'roux',
    courseLabel: 'Roux Method',
    phases: [
      {
        phaseId: 'roux-fb',
        title: 'First Block',
        prefix: 'roux-fb_',
        totalCount: 4,
        completedCount: 0,
        sampleLessonId: 'roux-fb_dl_edge_base'
      },
      {
        phaseId: 'roux-sb',
        title: 'Second Block',
        prefix: 'roux-sb_',
        totalCount: 6,
        completedCount: 0,
        sampleLessonId: 'roux-sb_dr_edge_m_drop'
      },
      {
        phaseId: 'roux-lse',
        title: 'Last Six Edges (14)',
        prefix: 'roux-lse_',
        totalCount: 14,
        completedCount: 0,
        sampleLessonId: 'roux-lse_eo_arrow'
      },
      {
        phaseId: 'roux-cmll',
        title: 'Full CMLL (42)',
        prefix: 'roux-cmll_',
        totalCount: 42,
        completedCount: 0,
        sampleLessonId: 'roux-cmll_o_adj'
      }
    ]
  },
  zz: {
    courseId: 'zz',
    courseLabel: 'ZZ Method',
    phases: [
      {
        phaseId: 'zz-eoline',
        title: 'EOline',
        prefix: 'zz-eoline_',
        totalCount: 4,
        completedCount: 0,
        sampleLessonId: 'zz-eoline_4bad_front'
      },
      {
        phaseId: 'zz-f2l',
        title: 'Rotationless ZZF2L',
        prefix: 'zz-zzf2l_',
        totalCount: 8,
        completedCount: 0,
        sampleLessonId: 'zz-zzf2l_dl_anchor'
      },
      {
        phaseId: 'zz-ll',
        title: 'COLL (40) + EPLL (4)',
        prefix: 'zz-coll_',
        totalCount: 44,
        completedCount: 0,
        sampleLessonId: 'zz-coll_h_1'
      }
    ]
  }
};

function normalizeMethod(raw?: string | null): CoachingMethod {
  const m = (raw || 'CFOP').trim().toLowerCase();
  if (m === 'simplified cfop' || m === 'simplified-cfop' || m === '2-look cfop') return 'Simplified CFOP';
  if (m === 'roux') return 'Roux';
  if (m === 'zz') return 'ZZ';
  if (m === 'beginner') return 'Beginner';
  return 'CFOP';
}

function normalizePhaseKey(method: CoachingMethod, rawKey: string): string {
  const k = rawKey.trim().toLowerCase();
  if (method === 'ZZ') {
    if (k === 'eoline') return 'EOline';
    if (k === 'z2l' || k === 'zzf2l') return 'ZZF2L';
    if (k === 'coll') return 'COLL';
    if (k === 'epll') return 'EPLL';
    if (k === 'll' || k === 'last layer') return 'Last Layer';
  }
  if (method === 'CFOP') {
    if (k === 'cross') return 'Cross';
    if (k === 'f2l') return 'F2L';
    if (k === 'oll') return 'OLL';
    if (k === 'pll') return 'PLL';
  }
  if (method === 'Simplified CFOP') {
    if (k === 'cross') return 'Cross';
    if (k === 'f2l') return 'F2L';
    if (k === 'oll' || k === '2-look oll') return '2-Look OLL';
    if (k === 'pll' || k === '2-look pll') return '2-Look PLL';
  }
  if (method === 'Roux') {
    if (k === 'first block' || k === 'fb') return 'First Block';
    if (k === 'second block' || k === 'sb') return 'Second Block';
    if (k === 'cmll') return 'CMLL';
    if (k === 'lse') return 'LSE';
  }
  if (method === 'Beginner') {
    if (k === 'white cross') return 'White Cross';
    if (k === '1st layer') return '1st Layer';
    if (k === '2nd layer') return '2nd Layer';
    if (k === 'last layer') return 'Last Layer';
    if (k === 'first layer') return 'First Layer';
    if (k === 'second layer') return 'Second Layer';
    if (k === 'third layer') return 'Third Layer';
  }
  return rawKey;
}

function effectiveTimeMs(solve: SolveInput): number {
  return solve.timeMs + (solve.penalty === '+2' ? 2000 : 0);
}

function parseSolveTimestamp(solve: SolveInput, fallbackIndex: number): number {
  const raw = solve.date ?? solve.createdAt;
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallbackIndex;
}

function calcTrimmedAvgMs(timesMs: number[]): number | null {
  if (timesMs.length < 3) return null;
  if (timesMs.length === 3) {
    return timesMs.reduce((a, b) => a + b, 0) / 3;
  }
  const sorted = [...timesMs].sort((a, b) => a - b);
  const trimmed = sorted.slice(1, sorted.length - 1);
  return trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
}

function calcMedianMs(timesMs: number[]): number | null {
  if (timesMs.length === 0) return null;
  const sorted = [...timesMs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function calcConsistencyGrade(cvPercent: number): ConsistencyGrade {
  if (cvPercent < 6) return 'S';
  if (cvPercent < 9) return 'A';
  if (cvPercent < 13) return 'B';
  if (cvPercent < 18) return 'C';
  return 'D';
}

function buildMomentumLabel(
  momentum: Momentum,
  deltaPct: number,
  deltaSec: number,
  comparisonCount: number
): string {
  if (comparisonCount <= 0) return 'Steady';
  if (deltaPct < -0.5) {
    return `Slowing (+${Math.abs(deltaSec).toFixed(2)}s vs prior ${comparisonCount})`;
  }
  if (momentum === 'accelerating') {
    return `Accelerating (-${Math.abs(deltaSec).toFixed(2)}s vs prior ${comparisonCount})`;
  }
  if (momentum === 'plateaued') {
    return `Plateaued (${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% vs prior ${comparisonCount})`;
  }
  return `Steady (${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% vs prior ${comparisonCount})`;
}

function getNextBarrier(avgMs: number): { ms: number; label: string } {
  const barriers = [
    60000, 45000, 30000, 25000, 20000, 15000, 12000, 10000, 8000, 6000, 5000
  ];
  for (const b of barriers) {
    if (avgMs >= b) {
      return { ms: b, label: `Sub-${b / 1000}` };
    }
  }
  return { ms: 4000, label: 'Sub-4' };
}

export function formatSec(ms: number | null, digits = 2): string {
  if (ms === null || !Number.isFinite(ms)) return '--';
  return `${(ms / 1000).toFixed(digits)}s`;
}

function buildAcademyUrl(courseId: string, phaseId: string, lessonId?: string): string {
  const params = new URLSearchParams();
  params.set('method', courseId);
  params.set('phase', phaseId);
  if (lessonId) params.set('lesson', lessonId);
  return `/learn?${params.toString()}`;
}

function buildCurriculumStats(
  courseId: string,
  completedSet: Set<string>,
  overridePhaseId?: string
): CurriculumProgressSummary {
  const spec = CURRICULUM_INDEX[courseId] || CURRICULUM_INDEX.cfop;
  const phases: CurriculumPhaseSummary[] = spec.phases.map((p) => {
    let done = 0;
    completedSet.forEach((id) => {
      if (id.startsWith(p.prefix) || (courseId === 'zz' && p.phaseId === 'zz-ll' && id.startsWith('zz-epll_'))) {
        done += 1;
      }
    });
    return {
      ...p,
      completedCount: Math.min(done, p.totalCount)
    };
  });

  const fullSolveLessonId = `${spec.courseId}-full-solve`;
  const phaseTotalCount = phases.reduce((acc, p) => acc + p.totalCount, 0);
  const phaseCompletedCount = phases.reduce((acc, p) => acc + p.completedCount, 0);
  const totalCount = phaseTotalCount + 1;
  const completedCount = phaseCompletedCount + (completedSet.has(fullSolveLessonId) ? 1 : 0);
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const preferredPhase =
    (overridePhaseId && phases.find((p) => p.phaseId === overridePhaseId && p.completedCount < p.totalCount)) ||
    phases.find((p) => p.completedCount < p.totalCount) ||
    phases[0];

  return {
    courseId: spec.courseId,
    courseLabel: spec.courseLabel,
    completedCount,
    totalCount,
    pct,
    nextPhaseId: preferredPhase.phaseId,
    nextPhaseTitle: preferredPhase.title,
    nextLessonId: preferredPhase.sampleLessonId,
    phases
  };
}

function pickRecommendedCourseId(avgMs: number, primaryMethod: CoachingMethod): {
  courseId: string;
  overridePhaseId?: string;
  label: string;
} {
  if (avgMs > 40000) {
    return { courseId: 'beginner', label: 'Beginner Method Foundations' };
  }
  if (avgMs > 25000) {
    return { courseId: 'simplified-cfop', label: 'Simplified CFOP (4-Look LL)' };
  }
  if (avgMs >= 15000) {
    if (primaryMethod === 'Roux') return { courseId: 'roux', label: 'Roux Blockbuilding & LSE' };
    if (primaryMethod === 'ZZ') return { courseId: 'zz', label: 'ZZ EOline & ZZF2L' };
    return { courseId: 'cfop', label: 'CFOP Mastery (Full PLL & F2L)' };
  }
  if (primaryMethod === 'Roux') {
    return { courseId: 'roux', overridePhaseId: 'roux-cmll', label: 'Full CMLL & Sub-15 Lookahead' };
  }
  if (primaryMethod === 'ZZ') {
    return { courseId: 'zz', overridePhaseId: 'zz-ll', label: 'Full COLL & EPLL Recognition' };
  }
  return { courseId: 'cfop', overridePhaseId: 'cfop-oll', label: '8-Move Cross, Full OLL & Back-Slots' };
}

function computeMethodBreakdown(validChrono: SolveInput[]): MethodComparisonMetric[] {
  const byMethod = new Map<CoachingMethod, SolveInput[]>();
  validChrono.forEach((s) => {
    const m = normalizeMethod(s.method);
    const list = byMethod.get(m);
    if (list) list.push(s);
    else byMethod.set(m, [s]);
  });

  const rows: MethodComparisonMetric[] = [];
  byMethod.forEach((list, method) => {
    const times = list.map(effectiveTimeMs);
    const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
    const pbMs = Math.min(...times);
    const phased = list.filter((s) => s.phaseSplits && Object.keys(s.phaseSplits).length > 0);

    let efficiencyPct: number | null = null;
    if (phased.length > 0) {
      const targetMap = PHASE_TARGETS[method];
      const totals: Record<string, number> = {};
      const counts: Record<string, number> = {};
      let phasedTotalMs = 0;

      phased.forEach((solve) => {
        phasedTotalMs += effectiveTimeMs(solve);
        Object.entries(solve.phaseSplits || {}).forEach(([rawKey, val]) => {
          if (typeof val === 'number' && val > 0) {
            const norm = normalizePhaseKey(method, rawKey);
            totals[norm] = (totals[norm] || 0) + val;
            counts[norm] = (counts[norm] || 0) + 1;
          }
        });
      });

      const phasedAvgMs = phasedTotalMs / phased.length;
      const ratios: number[] = [];
      Object.keys(totals).forEach((phase) => {
        const meta = targetMap[phase];
        if (!meta || phasedAvgMs <= 0) return;
        const avgPhaseMs = totals[phase] / counts[phase];
        const targetMs = phasedAvgMs * meta.ratio;
        if (avgPhaseMs > 0) {
          ratios.push(Math.min(130, (targetMs / avgPhaseMs) * 100));
        }
      });
      if (ratios.length > 0) {
        efficiencyPct = Math.round(ratios.reduce((a, b) => a + b, 0) / ratios.length);
      }
    }

    rows.push({
      method,
      solveCount: list.length,
      phasedCount: phased.length,
      avgMs,
      pbMs,
      efficiencyPct
    });
  });

  return rows.sort((a, b) => b.solveCount - a.solveCount || a.avgMs - b.avgMs);
}

function computePhaseBenchmarksForMethod(
  validChrono: SolveInput[],
  method: CoachingMethod
): MethodPhaseBenchmarkGroup | null {
  const phasedSolves = validChrono.filter(
    (s) =>
      normalizeMethod(s.method) === method &&
      s.phaseSplits &&
      Object.values(s.phaseSplits).some((v) => typeof v === 'number' && v > 0)
  );
  if (phasedSolves.length === 0) return null;

  const targetMap = PHASE_TARGETS[method];
  const phaseOrder = Object.keys(targetMap);
  const totals: Record<string, number> = {};
  const counts: Record<string, number> = {};
  let totalMeasuredMs = 0;

  phasedSolves.forEach((solve) => {
    const entries = Object.entries(solve.phaseSplits || {}).filter(
      ([, val]) => typeof val === 'number' && val > 0
    );
    entries.forEach(([rawKey, val]) => {
      const norm = normalizePhaseKey(method, rawKey);
      totals[norm] = (totals[norm] || 0) + val;
      counts[norm] = (counts[norm] || 0) + 1;
      totalMeasuredMs += val;
    });
  });

  const avgMeasuredSolveMs = totalMeasuredMs / phasedSolves.length;
  if (avgMeasuredSolveMs <= 0) return null;

  const benchmarks: PhaseSplitBenchmark[] = [];
  Object.keys(totals).forEach((phase) => {
    const meta = targetMap[phase];
    if (!meta) return;
    const actualMs = totals[phase] / counts[phase];
    const actualSharePct = Math.round((actualMs / avgMeasuredSolveMs) * 1000) / 10;
    const targetSharePct = Math.round(meta.ratio * 1000) / 10;
    const targetMs = avgMeasuredSolveMs * meta.ratio;
    const deltaPct = Math.round((actualSharePct - targetSharePct) * 10) / 10;
    const recoverableMs = Math.max(0, actualMs - targetMs);

    let status: PhaseSplitBenchmark['status'] = 'optimal';
    if (deltaPct >= 6) status = 'critical';
    else if (deltaPct >= 3.5) status = 'high';
    else if (deltaPct >= 1.5) status = 'watch';

    benchmarks.push({
      phase,
      actualMs,
      targetMs,
      actualSharePct,
      targetSharePct,
      deltaPct,
      recoverableMs,
      status,
      phaseId: meta.phaseId,
      academyRoute: buildAcademyUrl(meta.courseId, meta.phaseId, meta.lessonId)
    });
  });

  if (benchmarks.length === 0) return null;

  const weakestPhase = benchmarks.reduce<PhaseSplitBenchmark | null>(
    (worst, cur) => (!worst || cur.deltaPct > worst.deltaPct ? cur : worst),
    null
  );

  // Strict canonical chronological solve order
  benchmarks.sort((a, b) => {
    const idxA = phaseOrder.indexOf(a.phase);
    const idxB = phaseOrder.indexOf(b.phase);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });

  return {
    method,
    splitCount: phasedSolves.length,
    benchmarks,
    weakestPhase
  };
}

export function getRankedMethods(solves: SolveInput[]): MethodCountSummary[] {
  const activeSolves = (solves || []).filter(
    (s) => s && !s.isDeleted && typeof s.timeMs === 'number' && Number.isFinite(s.timeMs) && s.timeMs >= 0
  );
  const validChrono = activeSolves
    .map((solve, idx) => ({ solve, ts: parseSolveTimestamp(solve, idx), idx }))
    .filter((item) => item.solve.penalty !== 'DNF' && effectiveTimeMs(item.solve) > 0);

  const summaries: MethodCountSummary[] = ALL_METHODS.map((method) => {
    const items = validChrono.filter((item) => normalizeMethod(item.solve.method) === method);
    const splitCount = items.filter(
      (item) =>
        item.solve.phaseSplits &&
        Object.values(item.solve.phaseSplits).some((v) => typeof v === 'number' && v > 0)
    ).length;
    const latestTimestampMs = items.reduce((max, item) => Math.max(max, item.ts), 0);
    return {
      method,
      validCount: items.length,
      splitCount,
      latestTimestampMs
    };
  });

  return summaries.sort(
    (a, b) =>
      b.validCount - a.validCount ||
      b.latestTimestampMs - a.latestTimestampMs ||
      ALL_METHODS.indexOf(a.method) - ALL_METHODS.indexOf(b.method)
  );
}

export function analyzeCubingProfile({
  solves,
  completedLessonIds = [],
  methodFilter = 'ALL'
}: AnalyzeCubingProfileInput): CoachingReport {
  const generatedAtMs = Date.now();
  const completedSet = new Set(completedLessonIds);

  const allActiveSolves = (solves || []).filter(
    (s) => s && !s.isDeleted && typeof s.timeMs === 'number' && Number.isFinite(s.timeMs) && s.timeMs >= 0
  );

  // Sort oldest -> newest using timestamps when available
  const allSortedChrono = allActiveSolves
    .map((solve, idx) => ({ solve, ts: parseSolveTimestamp(solve, idx), idx }))
    .sort((a, b) => a.ts - b.ts || a.idx - b.idx)
    .map((item) => item.solve);

  const allValidChrono = allSortedChrono.filter((s) => s.penalty !== 'DNF' && effectiveTimeMs(s) > 0);
  const allValidSolvesCount = allValidChrono.length;

  // Global method counts ranked by validCount desc -> latestTimestampMs desc -> canonical order
  const methodCounts: MethodCountSummary[] = getRankedMethods(solves);
  const practicedMethodsCount = methodCounts.filter((mc) => mc.validCount > 0).length;
  const methodBreakdown = computeMethodBreakdown(allValidChrono);

  // Apply methodFilter cleanly
  const isFiltered = methodFilter !== 'ALL';
  const activeSolves = isFiltered
    ? allActiveSolves.filter((s) => normalizeMethod(s.method) === methodFilter)
    : allActiveSolves;
  const sortedChrono = isFiltered
    ? allSortedChrono.filter((s) => normalizeMethod(s.method) === methodFilter)
    : allSortedChrono;
  const validChrono = isFiltered
    ? allValidChrono.filter((s) => normalizeMethod(s.method) === methodFilter)
    : allValidChrono;
  const validTimesMs = validChrono.map(effectiveTimeMs);

  // Primary method resolution
  let primaryMethod: CoachingMethod = isFiltered ? methodFilter : 'CFOP';
  if (!isFiltered) {
    const methodSample = sortedChrono.slice(-25);
    const counts = new Map<CoachingMethod, number>();
    methodSample.forEach((s) => {
      const m = normalizeMethod(s.method);
      counts.set(m, (counts.get(m) || 0) + 1);
    });
    let maxCount = 0;
    counts.forEach((count, method) => {
      if (count > maxCount) {
        maxCount = count;
        primaryMethod = method;
      }
    });
  }

  const totalSolves = activeSolves.length;
  const validSolves = validChrono.length;
  const primaryMethodSolveCount = validChrono.filter((s) => normalizeMethod(s.method) === primaryMethod).length;
  const totalSplitCount = validChrono.filter(
    (s) => s.phaseSplits && Object.values(s.phaseSplits).some((v) => typeof v === 'number' && v > 0)
  ).length;
  const primaryMethodSplitCount = validChrono.filter(
    (s) =>
      normalizeMethod(s.method) === primaryMethod &&
      s.phaseSplits &&
      Object.values(s.phaseSplits).some((v) => typeof v === 'number' && v > 0)
  ).length;
  const recentWindowSize = Math.min(20, validSolves);

  // Penalty metrics over recent 25 non-deleted solves (scoped to methodFilter)
  const recentActive25 = sortedChrono.slice(-25);
  const recentSampleSize = recentActive25.length;
  const plusTwoCount = recentActive25.filter((s) => s.penalty === '+2').length;
  const dnfCount = recentActive25.filter((s) => s.penalty === 'DNF').length;
  const plusTwoRate = recentSampleSize > 0 ? Math.round((plusTwoCount / recentSampleSize) * 1000) / 10 : 0;
  const dnfRate = recentSampleSize > 0 ? Math.round((dnfCount / recentSampleSize) * 1000) / 10 : 0;

  // Build phase benchmark groups (strictly selected method if filtered, ALL practiced-with-splits if 'ALL')
  const candidatePhaseMethods: CoachingMethod[] = isFiltered
    ? [methodFilter]
    : ALL_METHODS.filter((m) => validChrono.some((s) => normalizeMethod(s.method) === m));
  const phaseBenchmarkGroups: MethodPhaseBenchmarkGroup[] = candidatePhaseMethods
    .map((m) => computePhaseBenchmarksForMethod(validChrono, m))
    .filter((g): g is MethodPhaseBenchmarkGroup => g !== null);

  const primaryGroup =
    phaseBenchmarkGroups.find((g) => g.method === primaryMethod) || phaseBenchmarkGroups[0] || null;
  const phaseBenchmarks = primaryGroup ? primaryGroup.benchmarks : [];
  const weakestPhase = primaryGroup ? primaryGroup.weakestPhase : null;
  const phasedSolvesCount = totalSplitCount;

  // Resolve target Academy course
  const fixedCourseId = isFiltered ? METHOD_TO_COURSE_ID[methodFilter] : null;

  // EMPTY STATE: 0 valid solves (either globally or for selected method)
  if (validSolves === 0) {
    const emptyCourseId = fixedCourseId || 'beginner';
    const curriculumStats = buildCurriculumStats(emptyCourseId, completedSet);
    return {
      readiness: 'empty',
      methodFilter,
      methodCourseId: emptyCourseId,
      isSmallSample: false,
      allValidSolvesCount,
      practicedMethodsCount,
      methodCounts,
      generatedAtMs,
      totalSolves,
      validSolves: 0,
      primaryMethodSolveCount: 0,
      phasedSolvesCount: 0,
      totalSplitCount: 0,
      primaryMethodSplitCount: 0,
      recentWindowSize: 0,
      primaryMethod,
      pbMs: null,
      globalAvgMs: null,
      recentAo5Ms: null,
      recentAo12Ms: null,
      stdDevMs: 0,
      cvPercent: 0,
      medianRecentMs: null,
      spikeCount: 0,
      spikeRatioPct: 0,
      consistencyGrade: '—',
      plusTwoCount,
      dnfCount,
      recentSampleSize,
      plusTwoRate,
      dnfRate,
      momentum: 'steady',
      momentumDeltaPct: 0,
      momentumDeltaSec: 0,
      momentumComparisonCount: 0,
      momentumLabel: 'Steady',
      nextBarrierMs: null,
      nextBarrierLabel: 'Baseline',
      directives: [
        {
          id: isFiltered ? `onboarding-${emptyCourseId}` : 'onboarding-start',
          analyzer: 'curriculum',
          severity: 'medium',
          title: isFiltered ? `No ${methodFilter} Solves Logged Yet` : 'Log Your First 5 Solves',
          summary: isFiltered
            ? `Switch your Practice Timer method to ${methodFilter} and log 5 solves to unlock variance scoring, phase benchmarks, and targeted drills.`
            : 'Complete 5 timed solves to unlock variance scoring, plateau detection, and personalized phase prescriptions.',
          metricBadge: '0 / 5 Solves',
          ctaLabel: isFiltered ? `Start ${methodFilter} Session` : 'Open Practice Timer',
          targetRoute: '/practice'
        }
      ],
      phaseBenchmarks: [],
      phaseBenchmarkGroups: [],
      weakestPhase: null,
      drills: [
        {
          id: 'drill-onboard-timer',
          title: isFiltered ? `Record 5 ${methodFilter} Solves` : 'Record 5 Baseline Solves',
          category: 'Speed',
          durationLabel: '5 min',
          durationMinutes: 5,
          why: `Establishes your ${isFiltered ? `${methodFilter} ` : ''}starting PB, average, and consistency baseline.`,
          impactLabel: 'Unlocks Diagnostics',
          targetRoute: '/practice',
          priority: 1
        },
        {
          id: 'drill-onboard-academy',
          title: `Start ${curriculumStats.nextPhaseTitle}`,
          category: 'Curriculum',
          durationLabel: '5 min',
          durationMinutes: 5,
          why: `Build clean ${curriculumStats.courseLabel} fundamentals right in the 3D Academy.`,
          impactLabel: 'Core Foundation',
          targetRoute: buildAcademyUrl(curriculumStats.courseId, curriculumStats.nextPhaseId, curriculumStats.nextLessonId),
          priority: 2
        }
      ],
      methodBreakdown,
      curriculumStats
    };
  }

  // Core statistics (scoped to active filter)
  const pbMs = Math.min(...validTimesMs);
  const globalAvgMs = validTimesMs.reduce((a, b) => a + b, 0) / validTimesMs.length;
  const recentAo5Ms = calcTrimmedAvgMs(validTimesMs.slice(-5));
  const recentAo12Ms = calcTrimmedAvgMs(validTimesMs.slice(-12));

  const variance =
    validTimesMs.length > 1
      ? validTimesMs.reduce((sum, t) => sum + Math.pow(t - globalAvgMs, 2), 0) / validTimesMs.length
      : 0;
  const stdDevMs = Math.sqrt(variance);
  const cvPercent = globalAvgMs > 0 ? Math.round((stdDevMs / globalAvgMs) * 1000) / 10 : 0;
  const consistencyGrade = validSolves >= 3 ? calcConsistencyGrade(cvPercent) : '—';

  const recent20Times = validTimesMs.slice(-recentWindowSize);
  const medianRecentMs = calcMedianMs(recent20Times);
  const spikeThresholdMs = medianRecentMs !== null ? medianRecentMs * 1.22 : Infinity;
  const spikeCount = recent20Times.filter((t) => t > spikeThresholdMs).length;
  const spikeRatioPct = recent20Times.length > 0 ? Math.round((spikeCount / recent20Times.length) * 1000) / 10 : 0;

  const { ms: nextBarrierMs, label: nextBarrierLabel } = getNextBarrier(recentAo12Ms ?? globalAvgMs);
  const isSmallSample = validSolves < 5;

  // Curriculum track (strictly selected method's track when filtered; average-guided when 'ALL')
  const rec = isFiltered
    ? { courseId: METHOD_TO_COURSE_ID[methodFilter], label: CURRICULUM_INDEX[METHOD_TO_COURSE_ID[methodFilter]].courseLabel }
    : pickRecommendedCourseId(globalAvgMs, primaryMethod);
  const curriculumStats = buildCurriculumStats(rec.courseId, completedSet, rec.overridePhaseId);
  const methodCourseId = rec.courseId;

  // --- ANALYZER 1: Phase Split Bottleneck (across ALL groups with splits!) ---
  const directives: CoachingDirective[] = [];
  if (phaseBenchmarkGroups.length > 0) {
    phaseBenchmarkGroups.forEach((group) => {
      const targetMap = PHASE_TARGETS[group.method];
      const prefix = !isFiltered ? `[${group.method}] ` : '';
      group.benchmarks
        .filter((b) => b.deltaPct >= 3.5)
        .forEach((b) => {
          const meta = targetMap[b.phase];
          const severity: Severity = b.deltaPct >= 6 ? 'critical' : 'high';
          directives.push({
            id: `phase-bottleneck-${group.method.toLowerCase().replace(/\s+/g, '-')}-${b.phase.toLowerCase().replace(/\s+/g, '-')}`,
            analyzer: 'phase_splits',
            severity,
            title: `${prefix}${b.phase} Bottleneck (${b.actualSharePct.toFixed(1)}% Share)`,
            summary: `${group.method} ${b.phase} averages ${formatSec(b.actualMs)} vs ${formatSec(b.targetMs)} target (+${b.deltaPct.toFixed(1)}% over ${b.targetSharePct}% share). ${meta.tip}`,
            metricBadge: `Save ~${formatSec(b.recoverableMs)}`,
            recoverableMs: b.recoverableMs,
            ctaLabel: `Drill ${b.phase}`,
            targetRoute: b.academyRoute,
            courseId: meta.courseId,
            phaseId: meta.phaseId,
            lessonId: meta.lessonId
          });
        });
    });
  } else {
    directives.push({
      id: 'phase-tracking-prompt',
      analyzer: 'phase_splits',
      severity: 'medium',
      title: 'Enable Phase Tracking for Split Diagnostics',
      summary: `0 ${isFiltered ? methodFilter : primaryMethod} solves have split timestamps recorded. Turn on Phase Tracking in the Practice Timer to expose exact bottlenecks.`,
      metricBadge: '0 Split Solves',
      ctaLabel: 'Open Practice Timer',
      targetRoute: '/practice'
    });
  }

  // SMALL SAMPLE (1–4 solves): keep AVG/PB, phase splits, Academy track & starter drills visible!
  if (isSmallSample) {
    const remaining = 5 - validSolves;
    directives.push({
      id: 'small-sample-baseline',
      analyzer: 'curriculum',
      severity: 'medium',
      title: `Small sample: ${validSolves} ${isFiltered ? `${methodFilter} ` : ''}solve${validSolves === 1 ? '' : 's'} — log 5+ for full grading`,
      summary: `Log ${remaining} more valid solve${remaining === 1 ? '' : 's'} for full variance & momentum grading. Current PB is ${formatSec(pbMs, 2)} with an average of ${formatSec(globalAvgMs, 2)}.`,
      metricBadge: `${validSolves} / 5 Baseline`,
      ctaLabel: 'Continue Practice',
      targetRoute: '/practice'
    });

    directives.sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        (b.recoverableMs || 0) - (a.recoverableMs || 0)
    );

    const starterDrills: TargetedDrill[] = [];
    if (weakestPhase && weakestPhase.deltaPct >= 1.5 && primaryGroup) {
      const meta = PHASE_TARGETS[primaryGroup.method][weakestPhase.phase];
      starterDrills.push({
        id: `drill-phase-${primaryGroup.method}-${weakestPhase.phaseId}`,
        title: meta.drillTitle,
        category: 'Phase',
        durationLabel: '5 min',
        durationMinutes: 5,
        why: `${primaryGroup.method} ${weakestPhase.phase} runs +${weakestPhase.deltaPct.toFixed(1)}% above target share.`,
        impactLabel: `~${formatSec(weakestPhase.recoverableMs)} gain`,
        targetRoute: weakestPhase.academyRoute,
        priority: 1
      });
    }
    starterDrills.push(
      {
        id: 'drill-cal-finish',
        title: `Finish ${remaining} More ${isFiltered ? `${methodFilter} ` : ''}Solve${remaining === 1 ? '' : 's'}`,
        category: 'Speed',
        durationLabel: '5 min',
        durationMinutes: 5,
        why: 'Unlocks Ao5, full CV% consistency grading, and plateau tracking.',
        impactLabel: 'Full Report',
        targetRoute: '/practice',
        priority: 2
      },
      {
        id: 'drill-cal-academy',
        title: `Start ${curriculumStats.nextPhaseTitle}`,
        category: 'Curriculum',
        durationLabel: '5 min',
        durationMinutes: 5,
        why: `Best next module in ${curriculumStats.courseLabel} (${curriculumStats.completedCount}/${curriculumStats.totalCount} done).`,
        impactLabel: `Target ${nextBarrierLabel}`,
        targetRoute: buildAcademyUrl(curriculumStats.courseId, curriculumStats.nextPhaseId, curriculumStats.nextLessonId),
        priority: 3
      }
    );

    return {
      readiness: 'calibrating',
      methodFilter,
      methodCourseId,
      isSmallSample: true,
      allValidSolvesCount,
      practicedMethodsCount,
      methodCounts,
      generatedAtMs,
      totalSolves,
      validSolves,
      primaryMethodSolveCount,
      phasedSolvesCount,
      totalSplitCount,
      primaryMethodSplitCount,
      recentWindowSize,
      primaryMethod,
      pbMs,
      globalAvgMs,
      recentAo5Ms,
      recentAo12Ms: null,
      stdDevMs,
      cvPercent,
      medianRecentMs,
      spikeCount,
      spikeRatioPct,
      consistencyGrade,
      plusTwoCount,
      dnfCount,
      recentSampleSize,
      plusTwoRate,
      dnfRate,
      momentum: 'steady',
      momentumDeltaPct: 0,
      momentumDeltaSec: 0,
      momentumComparisonCount: 0,
      momentumLabel: `Small sample (${validSolves}/5)`,
      nextBarrierMs,
      nextBarrierLabel,
      directives,
      phaseBenchmarks,
      phaseBenchmarkGroups,
      weakestPhase,
      drills: starterDrills,
      methodBreakdown,
      curriculumStats
    };
  }

  // --- ANALYZER 2: Lookahead & Lockup Volatility ---
  if (cvPercent >= 13 || spikeRatioPct >= 20) {
    const severity: Severity = cvPercent >= 18 || spikeRatioPct >= 30 ? 'high' : 'medium';
    const causeText =
      cvPercent >= 13 && spikeRatioPct >= 20
        ? `CV% is ${cvPercent.toFixed(1)}% (Grade ${consistencyGrade}) and ${spikeCount}/${recent20Times.length} recent solves (${spikeRatioPct.toFixed(0)}%) spiked above ${formatSec(spikeThresholdMs)}.`
        : spikeRatioPct >= 20
          ? `${spikeCount}/${recent20Times.length} recent solves (${spikeRatioPct.toFixed(0)}%) spiked over 1.22× your ${formatSec(medianRecentMs)} median, signaling recognition pauses or lockups.`
          : `Time variance is ${cvPercent.toFixed(1)}% (std dev ${formatSec(stdDevMs)}, Grade ${consistencyGrade}).`;

    directives.push({
      id: 'volatility-lookahead',
      analyzer: 'volatility',
      severity,
      title: spikeRatioPct >= 20 ? 'Lockup & Recognition Spikes Detected' : 'Tighten Lookahead Consistency',
      summary: `${causeText} Run slow untimed-pace solves at ~70% TPS focusing on zero pauses between transitions.`,
      metricBadge: `CV ${cvPercent.toFixed(1)}% • Grade ${consistencyGrade}`,
      recoverableMs: Math.max(0, stdDevMs * 0.45),
      ctaLabel: 'Slow-Turn Drill',
      targetRoute: '/practice'
    });
  }

  // --- ANALYZER 3: Penalty & Inspection Discipline ---
  if (recentSampleSize >= 5 && (plusTwoRate >= 10 || dnfRate >= 8)) {
    const severity: Severity = dnfRate >= 12 || plusTwoRate >= 18 ? 'high' : 'medium';
    const penaltyParts: string[] = [];
    if (plusTwoRate >= 10) penaltyParts.push(`${plusTwoCount} +2s (${plusTwoRate.toFixed(0)}%)`);
    if (dnfRate >= 8) penaltyParts.push(`${dnfCount} DNFs (${dnfRate.toFixed(0)}%)`);

    directives.push({
      id: 'penalty-discipline',
      analyzer: 'penalties',
      severity,
      title: 'Inspection & AUF Penalty Leakage',
      summary: `In your last ${recentSampleSize} solves you logged ${penaltyParts.join(' and ')}. Finish final U-layer alignment before stopping the timer and start executing by 12s of inspection.`,
      metricBadge: `+2 ${plusTwoRate.toFixed(0)}% • DNF ${dnfRate.toFixed(0)}%`,
      recoverableMs: (plusTwoCount * 2000) / Math.max(1, recentSampleSize),
      ctaLabel: 'Practice w/ Inspection',
      targetRoute: '/practice'
    });
  }

  // --- ANALYZER 4: Academy Curriculum Gap ---
  if (curriculumStats.completedCount < curriculumStats.totalCount) {
    const isSub15 = globalAvgMs < 15000;
    const isEarlyGap = curriculumStats.pct < 35;
    const severity: Severity = isEarlyGap && globalAvgMs > 25000 ? 'high' : 'medium';

    const title = isSub15
      ? `Advance ${rec.label}`
      : `Close ${curriculumStats.courseLabel} Gaps`;
    const summary = isSub15
      ? `At ${formatSec(globalAvgMs)} avg, your highest-ROI gains come from ${curriculumStats.nextPhaseTitle} (${curriculumStats.completedCount}/${curriculumStats.totalCount} lessons logged).`
      : `You've logged ${curriculumStats.completedCount}/${curriculumStats.totalCount} (${curriculumStats.pct}%) lessons in ${curriculumStats.courseLabel}. Next high-impact module: ${curriculumStats.nextPhaseTitle}.`;

    directives.push({
      id: `curriculum-gap-${curriculumStats.courseId}`,
      analyzer: 'curriculum',
      severity,
      title,
      summary,
      metricBadge: `${curriculumStats.completedCount}/${curriculumStats.totalCount} Done`,
      ctaLabel: `Open ${curriculumStats.nextPhaseTitle}`,
      targetRoute: buildAcademyUrl(
        curriculumStats.courseId,
        curriculumStats.nextPhaseId,
        curriculumStats.nextLessonId
      ),
      courseId: curriculumStats.courseId,
      phaseId: curriculumStats.nextPhaseId,
      lessonId: curriculumStats.nextLessonId
    });
  }

  // --- ANALYZER 5: Plateau & Barrier Breakthrough ---
  let momentum: Momentum = 'steady';
  let momentumDeltaPct = 0;
  let momentumDeltaSec = 0;
  let momentumComparisonCount = 0;

  if (validTimesMs.length >= 15) {
    const windowSlice = validTimesMs.slice(-20);
    const splitIdx = Math.floor(windowSlice.length / 2);
    const older = windowSlice.slice(0, splitIdx);
    const newer = windowSlice.slice(splitIdx);
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
    const newerAvg = newer.reduce((a, b) => a + b, 0) / newer.length;
    const improvementPct = olderAvg > 0 ? ((olderAvg - newerAvg) / olderAvg) * 100 : 0;
    momentumDeltaPct = Math.round(improvementPct * 10) / 10;
    momentumDeltaSec = Math.round(((newerAvg - olderAvg) / 1000) * 100) / 100;
    momentumComparisonCount = older.length;

    if (improvementPct < 1.5) {
      momentum = 'plateaued';
      const gapToBarrierMs = Math.max(0, globalAvgMs - nextBarrierMs);
      const isSlowing = improvementPct < -0.5;
      directives.push({
        id: 'plateau-breakthrough',
        analyzer: 'plateau',
        severity: improvementPct < 0 ? 'high' : 'medium',
        title: isSlowing
          ? `Slowing Near ${nextBarrierLabel} Barrier`
          : `Plateau Near ${nextBarrierLabel} Barrier`,
        summary: isSlowing
          ? `Recent ${newer.length} solves (${formatSec(newerAvg)}) are +${Math.abs(momentumDeltaSec).toFixed(2)}s slower than the prior ${older.length} (${formatSec(olderAvg)}). Mix untimed efficiency solves with targeted alg drills to close the ${formatSec(gapToBarrierMs)} gap.`
          : `Recent ${newer.length} solves (${formatSec(newerAvg)}) show +${improvementPct.toFixed(1)}% progress vs the prior ${older.length} (${formatSec(olderAvg)}). Mix untimed efficiency solves with targeted alg drills to close the remaining ${formatSec(gapToBarrierMs)} gap.`,
        metricBadge: `Target ${nextBarrierLabel}`,
        recoverableMs: gapToBarrierMs,
        ctaLabel: 'Break Plateau',
        targetRoute: buildAcademyUrl(
          curriculumStats.courseId,
          curriculumStats.nextPhaseId,
          curriculumStats.nextLessonId
        ),
        courseId: curriculumStats.courseId,
        phaseId: curriculumStats.nextPhaseId,
        lessonId: curriculumStats.nextLessonId
      });
    } else if (improvementPct >= 2.5) {
      momentum = 'accelerating';
    } else {
      momentum = 'steady';
    }
  } else {
    const splitIdx = Math.max(1, Math.floor(validTimesMs.length / 2));
    const older = validTimesMs.slice(0, splitIdx);
    const newer = validTimesMs.slice(splitIdx);
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
    const newerAvg = newer.reduce((a, b) => a + b, 0) / newer.length;
    const improvementPct = olderAvg > 0 ? ((olderAvg - newerAvg) / olderAvg) * 100 : 0;
    momentumDeltaPct = Math.round(improvementPct * 10) / 10;
    momentumDeltaSec = Math.round(((newerAvg - olderAvg) / 1000) * 100) / 100;
    momentumComparisonCount = older.length;
    momentum = improvementPct >= 3 ? 'accelerating' : 'steady';
  }

  const momentumLabel = buildMomentumLabel(
    momentum,
    momentumDeltaPct,
    momentumDeltaSec,
    momentumComparisonCount
  );

  // Fallback positive directive if all analyzers passed cleanly
  if (directives.length === 0) {
    directives.push({
      id: 'all-clear-push',
      analyzer: 'plateau',
      severity: 'low',
      title: `Strong Trajectory Toward ${nextBarrierLabel}`,
      summary: `Consistency is Grade ${consistencyGrade} (${cvPercent.toFixed(1)}% CV) with clean penalty discipline. Keep logging phased solves to refine micro-optimizations.`,
      metricBadge: `Avg ${formatSec(globalAvgMs)}`,
      ctaLabel: 'Push Next Ao12',
      targetRoute: '/practice'
    });
  }

  // Sort directives strictly critical -> high -> medium -> low, breaking ties by recoverableMs desc
  directives.sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      (b.recoverableMs || 0) - (a.recoverableMs || 0)
  );

  // Build 3-4 Targeted Drills (~15 mins total)
  const drills: TargetedDrill[] = [];
  if (weakestPhase && weakestPhase.deltaPct >= 1.5 && primaryGroup) {
    const meta = PHASE_TARGETS[primaryGroup.method][weakestPhase.phase];
    drills.push({
      id: `drill-phase-${primaryGroup.method.toLowerCase().replace(/\s+/g, '-')}-${weakestPhase.phaseId}`,
      title: meta.drillTitle,
      category: 'Phase',
      durationLabel: '5 min',
      durationMinutes: 5,
      why: `${primaryGroup.method} ${weakestPhase.phase} runs +${weakestPhase.deltaPct.toFixed(1)}% above target share.`,
      impactLabel: `~${formatSec(weakestPhase.recoverableMs)} gain`,
      targetRoute: weakestPhase.academyRoute,
      priority: 1
    });
  } else {
    drills.push({
      id: 'drill-phase-tracking',
      title: '5 Phased Timing Solves',
      category: 'Phase',
      durationLabel: '5 min',
      durationMinutes: 5,
      why: 'Capture live split timestamps to pinpoint your slowest step.',
      impactLabel: 'Unlocks Splits',
      targetRoute: '/practice',
      priority: 1
    });
  }

  drills.push({
    id: 'drill-lookahead-flow',
    title: cvPercent >= 13 || spikeRatioPct >= 20 ? 'Slow-Turning No-Pause Drill' : 'Inspection Planning Sprint',
    category: 'Lookahead',
    durationLabel: '5 min',
    durationMinutes: 5,
    why:
      cvPercent >= 13 || spikeRatioPct >= 20
        ? `Cuts ${spikeCount} recent spike solve${spikeCount === 1 ? '' : 's'} by keeping turning smooth.`
        : `Builds on your Grade ${consistencyGrade} (${cvPercent.toFixed(1)}% CV) rhythm toward ${nextBarrierLabel}.`,
    impactLabel: `CV ${cvPercent.toFixed(1)}%`,
    targetRoute: '/practice',
    priority: 2
  });

  if (curriculumStats.completedCount < curriculumStats.totalCount) {
    drills.push({
      id: `drill-curr-${curriculumStats.nextPhaseId}`,
      title: `${curriculumStats.nextPhaseTitle} Reps`,
      category: 'Curriculum',
      durationLabel: '3 min',
      durationMinutes: 3,
      why: `${curriculumStats.completedCount}/${curriculumStats.totalCount} completed in ${curriculumStats.courseLabel}.`,
      impactLabel: 'High ROI',
      targetRoute: buildAcademyUrl(
        curriculumStats.courseId,
        curriculumStats.nextPhaseId,
        curriculumStats.nextLessonId
      ),
      priority: 3
    });
  }

  if (plusTwoRate >= 10 || dnfRate >= 8) {
    drills.push({
      id: 'drill-penalty-clean',
      title: 'Clean AUF + 12s Inspection Set',
      category: 'Discipline',
      durationLabel: '2 min',
      durationMinutes: 2,
      why: `Current recent penalty rate: +2 ${plusTwoRate.toFixed(0)}%, DNF ${dnfRate.toFixed(0)}%.`,
      impactLabel: '0 Penalty Goal',
      targetRoute: '/practice',
      priority: 4
    });
  } else {
    drills.push({
      id: 'drill-barrier-push',
      title: `${nextBarrierLabel} Sprint (Ao5)`,
      category: 'Speed',
      durationLabel: '2 min',
      durationMinutes: 2,
      why: `Apply your drill focus straight into 5 clean timed solves.`,
      impactLabel: `Target ${nextBarrierLabel}`,
      targetRoute: '/practice',
      priority: 4
    });
  }

  return {
    readiness: 'ready',
    methodFilter,
    methodCourseId,
    isSmallSample: false,
    allValidSolvesCount,
    practicedMethodsCount,
    methodCounts,
    generatedAtMs,
    totalSolves,
    validSolves,
    primaryMethodSolveCount,
    phasedSolvesCount,
    totalSplitCount,
    primaryMethodSplitCount,
    recentWindowSize,
    primaryMethod,
    pbMs,
    globalAvgMs,
    recentAo5Ms,
    recentAo12Ms,
    stdDevMs,
    cvPercent,
    medianRecentMs,
    spikeCount,
    spikeRatioPct,
    consistencyGrade,
    plusTwoCount,
    dnfCount,
    recentSampleSize,
    plusTwoRate,
    dnfRate,
    momentum,
    momentumDeltaPct,
    momentumDeltaSec,
    momentumComparisonCount,
    momentumLabel,
    nextBarrierMs,
    nextBarrierLabel,
    directives,
    phaseBenchmarks,
    phaseBenchmarkGroups,
    weakestPhase,
    drills: drills.slice(0, 4),
    methodBreakdown,
    curriculumStats
  };
}

export function answerCoachPrompt(presetId: CoachPromptId, report: CoachingReport): CoachAnswer {
  if (report.readiness === 'empty') {
    return {
      promptId: presetId,
      headline: 'No solve baseline recorded yet',
      body: 'Log 5 valid solves in Practice Timer first so I can compute your PB, CV% variance, penalty leakage, and personalized Academy drills.',
      metricsUsed: ['0 valid solves'],
      actionLabel: 'Open Practice Timer',
      actionRoute: '/practice'
    };
  }

  const top = report.directives[0];
  const currUrl = buildAcademyUrl(
    report.curriculumStats.courseId,
    report.curriculumStats.nextPhaseId,
    report.curriculumStats.nextLessonId
  );

  switch (presetId) {
    case 'biggest_weakness': {
      const scopeLabel = report.methodFilter === 'ALL'
        ? `${report.validSolves} valid solves (Primary: ${report.primaryMethod} • ${report.primaryMethodSolveCount} solves`
        : `${report.validSolves} valid ${report.methodFilter} solves (`;
      return {
        promptId: presetId,
        headline: top ? top.title : 'Steady across all signals',
        body: top
          ? `${top.summary} Analyzed across ${scopeLabel}${report.methodFilter === 'ALL' ? '; ' : ''}avg ${formatSec(report.globalAvgMs)}, PB ${formatSec(report.pbMs)}).`
          : `No critical bottleneck detected across ${report.validSolves} valid solves.`,
        metricsUsed: [
          `${report.validSolves} valid solves`,
          report.methodFilter === 'ALL'
            ? `Primary: ${report.primaryMethod} (${report.primaryMethodSolveCount})`
            : report.methodFilter,
          top?.metricBadge || `Grade ${report.consistencyGrade}`
        ],
        actionLabel: top?.ctaLabel || 'Open Practice',
        actionRoute: top?.targetRoute || '/practice',
        secondaryLabel: 'Browse Academy',
        secondaryRoute: currUrl
      };
    }

    case 'break_barrier': {
      const refMs = report.recentAo12Ms ?? report.globalAvgMs ?? 0;
      const gapMs = report.nextBarrierMs ? Math.max(0, refMs - report.nextBarrierMs) : 0;
      const focusLine = report.weakestPhase
        ? `Fixing ${report.weakestPhase.phase} alone can recover ~${formatSec(report.weakestPhase.recoverableMs)} per solve.`
        : `Lowering your CV from ${report.cvPercent.toFixed(1)}% toward <9% stabilizes solves under pressure.`;
      return {
        promptId: presetId,
        headline: `Closing the gap to ${report.nextBarrierLabel}`,
        body: `Your current benchmark is ${formatSec(refMs)} (${formatSec(gapMs)} above ${report.nextBarrierLabel}) — ${report.momentumLabel}. ${focusLine}`,
        metricsUsed: [
          `${report.nextBarrierLabel} target`,
          `Gap ${formatSec(gapMs)}`,
          report.momentumLabel
        ],
        actionLabel: report.weakestPhase ? `Drill ${report.weakestPhase.phase}` : 'Start Focus Set',
        actionRoute: report.weakestPhase ? report.weakestPhase.academyRoute : '/practice',
        secondaryLabel: `Open ${report.curriculumStats.nextPhaseTitle}`,
        secondaryRoute: currUrl
      };
    }

    case 'phase_breakdown': {
      if (report.phaseBenchmarks.length === 0) {
        return {
          promptId: presetId,
          headline: 'No phase splits recorded yet',
          body: `You have ${report.validSolves} valid solves, but 0 ${report.primaryMethod} solves include phase split timestamps. Toggle Phase Tracking on in the Practice Timer for 5 solves to unlock exact Cross/F2L/OLL/PLL (or method equivalent) benchmarks.`,
          metricsUsed: [`0 ${report.primaryMethod} split solves`, `${report.validSolves} total valid`],
          actionLabel: 'Enable in Practice',
          actionRoute: '/practice'
        };
      }
      const w = report.weakestPhase!;
      const parts = report.phaseBenchmarks
        .map((p) => `${p.phase}: ${p.actualSharePct.toFixed(1)}% (target ${p.targetSharePct.toFixed(0)}%)`)
        .join(' • ');
      return {
        promptId: presetId,
        headline: `${w.phase} is your largest share variance`,
        body: `${parts}. Targeting ${w.phase} offers the biggest time recovery (~${formatSec(w.recoverableMs)} per solve).`,
        metricsUsed: [`${report.primaryMethodSplitCount} ${report.primaryMethod} split solves`, `${w.phase} ${w.deltaPct >= 0 ? '+' : ''}${w.deltaPct.toFixed(1)}%`],
        actionLabel: `Drill ${w.phase} in Academy`,
        actionRoute: w.academyRoute
      };
    }

    case 'consistency_check': {
      const verdict =
        report.cvPercent < 9
          ? 'Your turning rhythm is very steady — focus more on efficiency and algs than raw pacing.'
          : report.cvPercent < 13
            ? 'Solid baseline variance, with occasional pauses costing consistency.'
            : 'High spread signals lockups or long recognition pauses on tough cases.';
      return {
        promptId: presetId,
        headline: `Grade ${report.consistencyGrade} Consistency (${report.cvPercent.toFixed(1)}% CV)`,
        body: `Std dev is ${formatSec(report.stdDevMs)} around a ${formatSec(report.globalAvgMs)} avg, with ${report.spikeCount} spike solve${report.spikeCount === 1 ? '' : 's'} (${report.spikeRatioPct.toFixed(0)}%) above 1.22× your ${formatSec(report.medianRecentMs)} median. ${verdict}`,
        metricsUsed: [
          `CV ${report.cvPercent.toFixed(1)}%`,
          `Std dev ${formatSec(report.stdDevMs)}`,
          `${report.spikeCount} spikes`
        ],
        actionLabel: 'Run Slow-Turn Set',
        actionRoute: '/practice'
      };
    }

    case 'next_curriculum': {
      const c = report.curriculumStats;
      return {
        promptId: presetId,
        headline: `Next up: ${c.nextPhaseTitle}`,
        body: `For your ${formatSec(report.globalAvgMs)} average in ${report.methodFilter === 'ALL' ? report.primaryMethod : report.methodFilter}, ${c.courseLabel} is the highest-ROI track. You've completed ${c.completedCount}/${c.totalCount} (${c.pct}%) lessons so far — jump right into ${c.nextPhaseTitle}.`,
        metricsUsed: [`${c.completedCount}/${c.totalCount} (${c.pct}%)`, report.methodFilter === 'ALL' ? report.primaryMethod : report.methodFilter, `Avg ${formatSec(report.globalAvgMs)}`],
        actionLabel: `Open ${c.nextPhaseTitle}`,
        actionRoute: currUrl
      };
    }

    case 'session_plan':
    default: {
      const lines = report.drills
        .map((d, i) => `${i + 1}. ${d.title} (${d.durationLabel}) — ${d.why}`)
        .join(' ');
      return {
        promptId: presetId,
        headline: 'Your 15-minute targeted session',
        body: lines,
        metricsUsed: report.drills.map((d) => `${d.durationLabel} ${d.category}`),
        actionLabel: report.drills[0]?.title ? `Start: ${report.drills[0].title}` : 'Open Practice',
        actionRoute: report.drills[0]?.targetRoute || '/practice',
        secondaryLabel: 'View Curriculum',
        secondaryRoute: currUrl
      };
    }
  }
}
