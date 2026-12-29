import {
  FULL_CFOP_MASTERY_ROADMAP,
  FULL_CFOP_MASTER_PHASES,
  FULL_CFOP_MASTER_ALGORITHM,
  FULL_CFOP_CROSS_TECHNIQUES,
  FULL_CFOP_F2L_SUBPHASES,
  FULL_CFOP_F2L_LESSONS,
  FULL_CFOP_OLL_LESSONS,
  FULL_CFOP_PLL_LESSONS,
  type FullCfopRoadmapStep,
  type FullCfopF2LSubphase
} from './fullCfop';

import {
  ROUX_MASTERY_ROADMAP,
  ROUX_MASTER_PHASES,
  ROUX_MASTER_ALGORITHM,
  ROUX_FB_LESSONS,
  ROUX_SB_LESSONS,
  ROUX_CMLL_LESSONS,
  ROUX_LSE_SUBPHASES,
  ROUX_LSE_LESSONS,
  type RouxRoadmapStep,
  type RouxLseSubphase
} from './roux';

import {
  ZZ_EO_RECOGNITION_RULE,
  ZZ_MASTERY_ROADMAP,
  ZZ_MASTER_PHASES,
  ZZ_MASTER_ALGORITHM,
  ZZ_EOLINE_LESSONS,
  ZZ_F2L_LESSONS,
  ZZ_COLL_LESSONS,
  ZZ_EPLL_LESSONS,
  type ZzEoRecognitionRule,
  type ZzRoadmapStep
} from './zz';

export {
  ZZ_EO_RECOGNITION_RULE,
  ZZ_MASTERY_ROADMAP,
  ZZ_MASTER_PHASES,
  ZZ_MASTER_ALGORITHM,
  ZZ_EOLINE_LESSONS,
  ZZ_F2L_LESSONS,
  ZZ_COLL_LESSONS,
  ZZ_EPLL_LESSONS,
  type ZzEoRecognitionRule,
  type ZzRoadmapStep
};

export {
  ROUX_MASTERY_ROADMAP,
  ROUX_MASTER_PHASES,
  ROUX_MASTER_ALGORITHM,
  ROUX_FB_LESSONS,
  ROUX_SB_LESSONS,
  ROUX_CMLL_LESSONS,
  ROUX_LSE_SUBPHASES,
  ROUX_LSE_LESSONS,
  type RouxRoadmapStep,
  type RouxLseSubphase
};

export {
  FULL_CFOP_MASTERY_ROADMAP,
  FULL_CFOP_MASTER_PHASES,
  FULL_CFOP_MASTER_ALGORITHM,
  FULL_CFOP_CROSS_TECHNIQUES,
  FULL_CFOP_F2L_SUBPHASES,
  FULL_CFOP_F2L_LESSONS,
  FULL_CFOP_OLL_LESSONS,
  FULL_CFOP_PLL_LESSONS,
  type FullCfopRoadmapStep,
  type FullCfopF2LSubphase
};

export type CubeOrientation = 'white-top' | 'yellow-top';

export interface SolvePhase {
  phase: string;
  explanation: string;
  moves: string;
  orientationLabel?: string;
  cubeOrientation?: CubeOrientation;
  tipTitle?: string;
  tipText?: string;
}

export interface LearningOrderStep {
  order: number;
  phaseRef: string;
  title: string;
  priorityTag: string;
  whyFirst: string;
  summary: string;
  coreMechanic?: string[];
  troubleshooting?: string;
}

export interface Lesson {
  id: string;
  title: string;
  explanation: string;
  algorithm: string;
  condition?: string;
  setup?: string;
  group?: string;
  orientation?: string;
  cubeOrientation?: CubeOrientation;
  filter_rule?: string;
  steps?: string[];
  initialScramble?: string;
  phases?: SolvePhase[];
  isCompleted?: boolean;
}

export interface Module {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  badge: string;
  description: string;
  progress: number;
  modules: Module[];
}

export interface PieceAnatomy {
  type: string;
  description: string;
}

export interface CoreTrigger {
  id: string;
  name: string;
  algorithm: string;
  moves: string[];
  finger_mechanics: string[];
  cubeOrientation?: CubeOrientation;
}

export interface SubCase {
  case_id: string;
  name: string;
  condition: string;
  algorithm: string;
  moves: string[];
  steps: string[];
  cubeOrientation?: CubeOrientation;
}

export interface BeginnerPhase {
  step_number: number;
  id: string;
  name: string;
  orientation: string;
  cubeOrientation?: CubeOrientation;
  filter_rule?: string;
  goal: string;
  solve_execution_moves: string;
  standard_procedure: string[];
  sub_cases: SubCase[];
}

export function getOrientationBadge(cubeOrientation?: CubeOrientation, isPhase7?: boolean): string {
  if (isPhase7) return "White on top • Yellow on bottom";
  if (cubeOrientation === 'white-top') return "White on top";
  return "Yellow on top";
}

export interface ParityCheck {
  phase: string;
  symptom: string;
  cause_and_fix: string;
}

// ---------------------------------------------------------------------------
// MOVE INVERSION & VERIFICATION UTILITIES
// ---------------------------------------------------------------------------
export function invertMove(move: string): string {
  if (move.includes("'")) return move.replace("'", "");
  if (move.includes("2")) return move;
  return move + "'";
}

export function invertMoves(movesStr: string): string {
  return movesStr
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reverse()
    .map(invertMove)
    .join(' ');
}

// ---------------------------------------------------------------------------
// SECTION A: MECHANICAL FUNDAMENTALS & CORE TRIGGERS
// ---------------------------------------------------------------------------
export const BEGINNER_PIECE_ANATOMY: PieceAnatomy[] = [
  {
    type: "Center Pieces (6 total)",
    description: "Fixed in place with one color. They determine the color of the face (White opposite Yellow, Green opposite Blue, Red opposite Orange)."
  },
  {
    type: "Edge Pieces (12 total)",
    description: "Have 2 colors. They only go between centers."
  },
  {
    type: "Corner Pieces (8 total)",
    description: "Have 3 colors. They only go on corners."
  }
];

export const BEGINNER_CORE_TRIGGERS: CoreTrigger[] = [
  {
    id: "right_hand_trigger",
    name: "Right-Hand Trigger",
    algorithm: "R U R' U'",
    moves: ["R", "U", "R'", "U'"],
    cubeOrientation: 'yellow-top',
    finger_mechanics: [
      "R: Right face up 90° (right hand)",
      "U: Push top left 90° (right index)",
      "R': Right face down 90° (right hand)",
      "U': Push top right 90° (left index)"
    ]
  },
  {
    id: "left_hand_trigger",
    name: "Left-Hand Trigger",
    algorithm: "L' U' L U",
    moves: ["L'", "U'", "L", "U"],
    cubeOrientation: 'yellow-top',
    finger_mechanics: [
      "L': Left face up 90° (left hand)",
      "U': Push top right 90° (left index)",
      "L: Left face down 90° (left hand)",
      "U: Push top left 90° (right index)"
    ]
  }
];

// Helper to wrap a trigger into a playable 3D lesson (starts scrambled, finishes 100% solved)
export function triggerToLesson(trigger: CoreTrigger): Lesson {
  const isRight = trigger.id === 'right_hand_trigger';
  return {
    id: `beginner-trigger-${trigger.id}`,
    title: trigger.name,
    explanation: trigger.finger_mechanics.join("\n"),
    algorithm: trigger.algorithm,
    condition: isRight
      ? "Core 4-move engine used in Phases 2–7. Always finish all 4 moves, including the final U'."
      : "Mirrored 4-move engine for left-slot insertions in Phases 2 & 3. Always complete all 4 moves.",
    steps: trigger.finger_mechanics,
    cubeOrientation: trigger.cubeOrientation || 'yellow-top',
    initialScramble: invertMoves(trigger.algorithm)
  };
}

// ---------------------------------------------------------------------------
// SECTION B: THE 7 PHASES (WITH ALL SUB-CASES)
// ---------------------------------------------------------------------------
export const BEGINNER_7_PHASES: BeginnerPhase[] = [
  {
    step_number: 1,
    id: "phase_1_white_cross",
    name: "Phase 1: The White Cross",
    orientation: "White on top",
    cubeOrientation: "white-top",
    goal: "Build a white cross on top with side edges matching their centers.",
    solve_execution_moves: "D F2 U' R U",
    standard_procedure: [
      "1. Find white edges in the bottom layer.",
      "2. Rotate D to align the edge's side color under its matching center.",
      "3. Turn that front face 180° (F2) to insert into the top cross.",
      "4. Repeat for all four white edges."
    ],
    sub_cases: [
      {
        case_id: "cross_standard",
        name: "Standard Insertion (F2)",
        condition: "White edge in bottom layer aligned under matching side center.",
        cubeOrientation: "white-top",
        algorithm: "F2",
        moves: ["F2"],
        steps: [
          "1. Align side color under matching center.",
          "2. F2: Turn front face 180° into the top cross."
        ]
      },
      {
        case_id: "cross_flipped_edge",
        name: "Sub-Case 1: Flipped Edge on Top",
        condition: "Edge in top cross but flipped (white on side, color on top).",
        cubeOrientation: "white-top",
        algorithm: "F U' R U",
        moves: ["F", "U'", "R", "U"],
        steps: [
          "F: Turn front face clockwise 90°.",
          "U': Push top layer counter-clockwise 90°.",
          "R: Right face up 90° to insert edge.",
          "U: Push top clockwise 90° to restore cross."
        ]
      },
      {
        case_id: "cross_trapped_middle",
        name: "Sub-Case 2: Edge Trapped in Middle Layer",
        condition: "White edge stuck in middle layer between two centers.",
        cubeOrientation: "white-top",
        algorithm: "R D R' F2",
        moves: ["R", "D", "R'", "F2"],
        steps: [
          "R: Turn right down 90° to kick edge to bottom layer.",
          "D: Rotate bottom layer to clear slot.",
          "R': Turn right up 90° to restore cross.",
          "F2: Align under matching center and turn 180°."
        ]
      }
    ]
  },
  {
    step_number: 2,
    id: "phase_2_first_layer_corners",
    name: "Phase 2: First Layer Corners",
    orientation: "Yellow on top",
    cubeOrientation: "yellow-top",
    goal: "Place all 4 white corners to complete the first layer with matching side centers.",
    solve_execution_moves: "z2 U R U R' U'",
    standard_procedure: [
      "1. Find a corner with white in the top layer.",
      "2. Rotate U to place it directly above its matching 3-center slot.",
      "3. Hold target slot at front-right and execute R U R' U'.",
      "4. Repeat trigger (1, 3, or 5x) until white faces down."
    ],
    sub_cases: [
      {
        case_id: "corner_right_trigger",
        name: "Standard Right-Hand Insertion",
        condition: "White corner in top-front-right directly above target slot.",
        cubeOrientation: "yellow-top",
        algorithm: "R U R' U'",
        moves: ["R", "U", "R'", "U'"],
        steps: [
          "1. Position corner above matching slot at front-right.",
          "2. R U R' U': Repeat trigger (1, 3, or 5x) until white faces down."
        ]
      },
      {
        case_id: "corner_left_trigger",
        name: "Standard Left-Hand Insertion",
        condition: "White corner in top-front-left directly above target slot.",
        cubeOrientation: "yellow-top",
        algorithm: "L' U' L U",
        moves: ["L'", "U'", "L", "U"],
        steps: [
          "1. Position corner above matching slot at front-left.",
          "2. L' U' L U: Repeat trigger (1, 3, or 5x) until white faces down."
        ]
      },
      {
        case_id: "corner_trapped_bottom",
        name: "Sub-Case: Corner Trapped in Bottom Layer",
        condition: "White corner in bottom layer but wrong slot or flipped.",
        cubeOrientation: "yellow-top",
        algorithm: "R U R' U'",
        moves: ["R", "U", "R'", "U'"],
        steps: [
          "1. Hold trapped corner in front-right bottom slot.",
          "2. R U R' U': Run trigger once to kick it into top layer.",
          "3. Align above matching slot and solve normally."
        ]
      }
    ]
  },
  {
    step_number: 3,
    id: "phase_3_second_layer_edges",
    name: "Phase 3: The Second Layer (Middle Edges)",
    orientation: "Yellow on top",
    cubeOrientation: "yellow-top",
    filter_rule: "Only use top-layer edges without Yellow.",
    goal: "Solve all 4 middle layer edges to finish the first two layers (F2L).",
    solve_execution_moves: "U R U R' U' F' U' F",
    standard_procedure: [
      "1. Find an edge in top layer without yellow.",
      "2. Rotate U until front color matches center (upside-down 'T').",
      "3. Check top color: matches Right center -> insert Right; matches Left -> insert Left."
    ],
    sub_cases: [
      {
        case_id: "middle_edge_right",
        name: "Inserting Edge to RIGHT Slot",
        condition: "Front matches center ('T'). Top color matches Right center.",
        cubeOrientation: "yellow-top",
        algorithm: "U R U R' U' F' U' F",
        moves: ["U", "R", "U", "R'", "U'", "F'", "U'", "F"],
        steps: [
          "U: Push top layer away to left.",
          "R U R' U': Right-Hand Trigger to extract corner.",
          "y: Rotate entire cube right to face slot.",
          "L' U' L U: Left-Hand Trigger to pair and insert."
        ]
      },
      {
        case_id: "middle_edge_left",
        name: "Inserting Edge to LEFT Slot",
        condition: "Front matches center ('T'). Top color matches Left center.",
        cubeOrientation: "yellow-top",
        algorithm: "U' L' U' L U F U F'",
        moves: ["U'", "L'", "U'", "L", "U", "F", "U", "F'"],
        steps: [
          "U': Push top layer away to right.",
          "L' U' L U: Left-Hand Trigger to extract corner.",
          "y': Rotate entire cube left to face slot.",
          "R U R' U': Right-Hand Trigger to pair and insert."
        ]
      },
      {
        case_id: "middle_edge_stuck",
        name: "Sub-Case: Edge Stuck in Middle Layer",
        condition: "Edge stuck in middle layer wrong or flipped.",
        cubeOrientation: "yellow-top",
        algorithm: "U R U R' U' F' U' F",
        moves: ["U", "R", "U", "R'", "U'", "F'", "U'", "F"],
        steps: [
          "1. Insert yellow dummy edge into that slot using Right insertion.",
          "2. Trapped edge pops into top layer.",
          "3. Match 'T' shape and solve normally."
        ]
      }
    ]
  },
  {
    step_number: 4,
    id: "phase_4_top_yellow_cross",
    name: "Phase 4: Top Yellow Cross",
    orientation: "Yellow on top",
    cubeOrientation: "yellow-top",
    goal: "Orient all 4 yellow edges into a yellow cross.",
    solve_execution_moves: "F R U R' U' F'",
    standard_procedure: [
      "1. Dot: Run F (R U R' U') F' once -> forms L-Shape.",
      "2. L-Shape: Hold edges at 12 & 9 o'clock. Run once -> forms Line.",
      "3. Line: Hold horizontally at 9 & 3 o'clock. Run once -> full Cross."
    ],
    sub_cases: [
      {
        case_id: "yellow_cross_alg",
        name: "Top Yellow Cross Algorithm",
        condition: "Hold: Dot (anywhere) -> L-Shape (12 & 9) -> Line (horizontal 9 & 3).",
        cubeOrientation: "yellow-top",
        algorithm: "F R U R' U' F'",
        moves: ["F", "R", "U", "R'", "U'", "F'"],
        steps: [
          "F: Front face clockwise 90°.",
          "R U R' U': Execute Right-Hand Trigger.",
          "F': Front face counter-clockwise 90°."
        ]
      }
    ]
  },
  {
    step_number: 5,
    id: "phase_5_align_yellow_edges",
    name: "Phase 5: Align Yellow Cross Edges (Permutation)",
    orientation: "Yellow on top",
    cubeOrientation: "yellow-top",
    goal: "Match side colors of all 4 yellow cross edges with their centers.",
    solve_execution_moves: "R U R' U R U2 R' U",
    standard_procedure: [
      "1. Turn U to find matching edges (either 2 or 4 will match).",
      "2. Adjacent match: Hold matching edges at Back and Right. Run algorithm once.",
      "3. Opposite match: Run algorithm from anywhere, then find adjacent matches."
    ],
    sub_cases: [
      {
        case_id: "align_edges_alg",
        name: "Edge Permutation Algorithm",
        condition: "Hold matching adjacent edges at BACK and RIGHT (or anywhere if opposite).",
        cubeOrientation: "yellow-top",
        algorithm: "R U R' U R U2 R' U",
        moves: ["R", "U", "R'", "U", "R", "U2", "R'", "U"],
        steps: [
          "R U R' U: Lift pair, push left, drop pair, push left.",
          "R U2 R': Lift pair, turn 180° back, drop pair.",
          "U: Final top turn to align all 4 colors."
        ]
      }
    ]
  },
  {
    step_number: 6,
    id: "phase_6_position_top_corners",
    name: "Phase 6: Position Top Corners (Permutation)",
    orientation: "Yellow on top",
    cubeOrientation: "yellow-top",
    goal: "Put all 4 yellow corners into their correct positions (twist doesn't matter yet).",
    solve_execution_moves: "U R U' L' U R' U' L",
    standard_procedure: [
      "1. Count correct corners (matching the 3 surrounding centers): 0, 1, or 4.",
      "2. If 1 correct: Hold at front-right and execute algorithm (1 or 2x).",
      "3. If 0 correct: Run once from anywhere, then hold correct corner at front-right."
    ],
    sub_cases: [
      {
        case_id: "position_corners_alg",
        name: "Corner Permutation Algorithm",
        condition: "Hold 1 correct corner in FRONT-RIGHT top slot (or anywhere if 0 correct).",
        cubeOrientation: "yellow-top",
        algorithm: "U R U' L' U R' U' L",
        moves: ["U", "R", "U'", "L'", "U", "R'", "U'", "L"],
        steps: [
          "U R: Push top left, lift right side.",
          "U' L': Push top right, lift left side.",
          "U R': Push top left, restore right side.",
          "U' L: Push top right, restore left side."
        ]
      }
    ]
  },
  {
    step_number: 7,
    id: "phase_7_orient_top_corners",
    name: "Phase 7: Orient Top Corners (Solve the Cube)",
    orientation: "White on top • Yellow on bottom",
    cubeOrientation: "white-top",
    goal: "Twist yellow corners in place until yellow faces down, solving the cube.",
    solve_execution_moves: "z2 R U R' U' R U R' U' D R U R' U' R U R' U' R U R' U' R U R' U' D'",
    standard_procedure: [
      "1. Turn cube upside down: Yellow on bottom, White on top.",
      "2. Turn ONLY D to bring unsolved corner into front-right bottom slot.",
      "3. Run R U R' U' (2 or 4x) until yellow faces down (ALWAYS finish U'!).",
      "4. Turn ONLY D to load next unsolved corner. Repeat until solved."
    ],
    sub_cases: [
      {
        case_id: "orient_corners_alg",
        name: "Final Corner Twist Cycle",
        condition: "White on top, Yellow on bottom. Unsolved corner in FRONT-RIGHT bottom slot.",
        cubeOrientation: "white-top",
        algorithm: "R U R' U' R U R' U' D R U R' U' R U R' U' R U R' U' R U R' U' D'",
        moves: ["R", "U", "R'", "U'", "R", "U", "R'", "U'", "D", "R", "U", "R'", "U'", "R", "U", "R'", "U'", "R", "U", "R'", "U'", "R", "U", "R'", "U'", "D'"],
        steps: [
          "1. R U R' U' (2 or 4x) until yellow faces down. ALWAYS finish the fourth move U'!",
          "2. CRITICAL: Turn ONLY bottom layer (D) to load next unsolved corner. NEVER turn whole cube.",
          "3. Repeat R U R' U' (2 or 4x) until yellow faces down.",
          "4. D': Align bottom layer to complete the solve."
        ]
      }
    ]
  }
];

// ---------------------------------------------------------------------------
// SECTION C: UNSOLVABLE HARDWARE STATES (PARITY CHECKLIST)
// ---------------------------------------------------------------------------
export const BEGINNER_PARITY_CHECKLIST: ParityCheck[] = [
  {
    phase: "Phase 4: Top Edge Flip Parity",
    symptom: "Having exactly 1 or 3 yellow edges facing up.",
    cause_and_fix: "A single edge cannot be flipped on a standard Rubik's cube. Take the edge piece out physically and flip it around."
  },
  {
    phase: "Phase 6: Corner Permutation Parity",
    symptom: "Having exactly 2 corners in the correct position while the other two are swapped.",
    cause_and_fix: "Two corners cannot swap without two edges swapping. Two corner pieces were physically swapped and must be reassembled."
  },
  {
    phase: "Phase 7: Corner Twist Parity",
    symptom: "Completing Phase 7 perfectly, but exactly 1 corner remains twisted while the rest of the cube is solved.",
    cause_and_fix: "A single corner cannot twist on its own. Physically twist that single corner by hand to match."
  }
];

// ---------------------------------------------------------------------------
// 100% MATHEMATICALLY VERIFIED MASTER EXAMPLE SOLVE DATA
// ---------------------------------------------------------------------------
export const BEGINNER_MASTER_PHASES: SolvePhase[] = [
  {
    phase: "Phase 1: The White Cross",
    explanation: "Hold White on top. Align edges under matching side centers and turn 180° (F2) into the top cross.",
    moves: "D F2 U' R U"
  },
  {
    phase: "Phase 2: First Layer Corners",
    explanation: "White on bottom, Yellow on top (z2). Position corner above matching slot and insert with R U R' U'.",
    moves: "z2 U R U R' U'"
  },
  {
    phase: "Phase 3: The Second Layer (Middle Edges)",
    explanation: "Yellow on top. Filter out yellow edges, match 'T' shape, and insert into side slot with triggers.",
    moves: "U R U R' U' F' U' F"
  },
  {
    phase: "Phase 4: Top Yellow Cross",
    explanation: "Yellow on top. Execute F (R U R' U') F' to progress Dot ➔ L-Shape ➔ Line ➔ Cross.",
    moves: "F R U R' U' F'"
  },
  {
    phase: "Phase 5: Align Yellow Cross Edges",
    explanation: "Yellow on top. Hold matching adjacent edges at Back & Right. Run Sune to align all 4 side colors.",
    moves: "R U R' U R U2 R' U"
  },
  {
    phase: "Phase 6: Position Top Corners",
    explanation: "Yellow on top. Hold correct corner in front-right. Run Niklas to cycle all corners into position.",
    moves: "U R U' L' U R' U' L"
  },
  {
    phase: "Phase 7: Orient Top Corners (Solve the Cube)",
    explanation: "White on top, Yellow on bottom (z2). Twist corner with R U R' U', turn ONLY D to load next corner, repeat.",
    moves: "z2 R U R' U' R U R' U' D R U R' U' R U R' U' R U R' U' R U R' U' D'"
  }
];

export const BEGINNER_MASTER_ALGORITHM = BEGINNER_MASTER_PHASES.map(p => p.moves).join(" ");
export const BEGINNER_MASTER_SCRAMBLE = invertMoves(BEGINNER_MASTER_ALGORITHM);

// ---------------------------------------------------------------------------
// SIMPLIFIED CFOP: RECOMMENDED LEARNING ORDER & 4-PHASE EXAMPLE SOLVE
// ---------------------------------------------------------------------------
export const SIMPLIFIED_CFOP_LEARNING_ORDER: LearningOrderStep[] = [
  {
    order: 1,
    phaseRef: "phase_2_intuitive_f2l",
    title: "Beginner F2L (First Two Layers)",
    priorityTag: "Learn First",
    whyFirst: "Simple to understand, but takes the most practice to apply smoothly during real solves.",
    summary: "Combines first-layer corners and second-layer edges by pairing and inserting both pieces simultaneously.",
    coreMechanic: [
      "1. Watch which top-layer edge replaces the middle-layer edge during normal corner insertion.",
      "2. Note that exact top-layer spot where the replacement edge came from.",
      "3. Pre-position the matching edge into that spot using quick top-layer setup moves.",
      "4. Insert the corner normally so both the corner and matching edge drop into the slot together."
    ],
    troubleshooting: "If either the corner or edge is trapped in a bottom/middle slot, pop the trapped piece into the top layer first so both pieces are on top, then pair and insert normally."
  },
  {
    order: 2,
    phaseRef: "phase_1_cross_bottom",
    title: "Cross on the Bottom",
    priorityTag: "Learn Second",
    whyFirst: "Eliminates the full cube flip required after building the cross on top, making the Cross-to-F2L transition immediate.",
    summary: "Solve all 4 white cross edges directly on the bottom face using relative alignment and 3 core efficiency tricks."
  },
  {
    order: 3,
    phaseRef: "phase_3_2look_oll",
    title: "2-Look OLL (Orientation of the Last Layer)",
    priorityTag: "Learn Third",
    whyFirst: "Orients the entire top face yellow in 2 quick steps (10 algorithms total: 3 Edge + 7 Corner cases).",
    summary: "Step 1 forms the yellow cross; Step 2 orients all 4 top corners simultaneously."
  },
  {
    order: 4,
    phaseRef: "phase_4_2look_pll",
    title: "2-Look PLL (Permutation of the Last Layer)",
    priorityTag: "Learn Fourth",
    whyFirst: "Requires only 6 algorithms total (2 Corner + 4 Edge cases) to finish the cube with fast, fluid sequences.",
    summary: "Step 1 places all 4 corners in their solved positions; Step 2 cycles the remaining edges to finish."
  }
];

export const SIMPLIFIED_CFOP_F2L_TROUBLESHOOTING =
  "If either the corner or edge is trapped in a bottom/middle slot, pop the trapped piece into the top layer first so both pieces are on top before pairing.";

export const SIMPLIFIED_CFOP_MASTER_PHASES: SolvePhase[] = [
  {
    phase: "Phase 1: Cross on the Bottom",
    orientationLabel: "Yellow on top • White on bottom",
    cubeOrientation: "yellow-top",
    explanation: "Solve the white cross directly on the bottom using F2/L2 drops, relative D' alignment, and R' F R to fix a flipped cross edge—zero cube flips required.",
    tipTitle: "Key Cross Trick",
    tipText: "Use D' to bring the slot to the piece, fix the flipped edge with R' F R, then align with D.",
    moves: "F2 L2 D' R' F R D"
  },
  {
    phase: "Phase 2: Intuitive F2L Pairs",
    orientationLabel: "Yellow on top • White on bottom",
    cubeOrientation: "yellow-top",
    explanation: "Slot the Front-Left pair with U' L' U L and follow immediately with the Front-Right pair using U R U' R' to finish the First Two Layers simultaneously.",
    tipTitle: "Core F2L Flow",
    tipText: "Pair corner and edge on top, lift target slot, slide both pieces in together, and drop down.",
    moves: "U' L' U L U R U' R'"
  },
  {
    phase: "Phase 3: 2-Look OLL (Line → Sune)",
    orientationLabel: "Yellow on top",
    cubeOrientation: "yellow-top",
    explanation: "Look 1: Hold the horizontal yellow bar and run F R U R' U' F' to form the Yellow Cross. Look 2: Recognize Sune and run R U R' U R U2 R' to orient all top corners.",
    tipTitle: "2-Look OLL",
    tipText: "Cuts 57 full OLL cases down to 2 fast steps: form the Yellow Cross first, then orient corners.",
    moves: "F R U R' U' F' R U R' U R U2 R'"
  },
  {
    phase: "Phase 4: 2-Look PLL (T-Perm → Ua-Perm)",
    orientationLabel: "Yellow on top",
    cubeOrientation: "yellow-top",
    explanation: "Look 1: Hold corner headlights on the Left and run T-Perm to solve all 4 corners. Look 2: Place the solved edge bar at Back and execute Ua-Perm to finish the cube.",
    tipTitle: "2-Look PLL",
    tipText: "Headlights on Left = T-Perm. Solved edge bar at Back = Ua-Perm to cycle the last 3 edges.",
    moves: "R U R' U' R' F R2 U' R' U' R U R' F' R U' R U R U R U' R' U' R2"
  }
];

export const SIMPLIFIED_CFOP_MASTER_ALGORITHM = SIMPLIFIED_CFOP_MASTER_PHASES.map(p => p.moves).join(" ");
export const SIMPLIFIED_CFOP_MASTER_SCRAMBLE = `z2 ${invertMoves(SIMPLIFIED_CFOP_MASTER_ALGORITHM)}`;

export const FULL_CFOP_MASTER_SCRAMBLE = `z2 ${invertMoves(FULL_CFOP_MASTER_ALGORITHM)}`;
export const ROUX_MASTER_SCRAMBLE = `z2 ${invertMoves(ROUX_MASTER_ALGORITHM)}`;
export const ZZ_MASTER_SCRAMBLE = `z2 ${invertMoves(ZZ_MASTER_ALGORITHM)}`;

// Helper to convert sub-cases to individual interactive lessons
export function subCaseToLesson(subCase: SubCase, phase: BeginnerPhase): Lesson {
  const cubeOrientation = subCase.cubeOrientation || phase.cubeOrientation || 'yellow-top';
  return {
    id: `beginner-${phase.id}-${subCase.case_id}`,
    title: `${subCase.name}`,
    explanation: subCase.steps.join("\n"),
    algorithm: subCase.algorithm,
    condition: subCase.condition,
    orientation: phase.orientation,
    cubeOrientation,
    filter_rule: phase.filter_rule,
    steps: subCase.steps,
    initialScramble: invertMoves(subCase.algorithm)
  };
}

const RAW_ACADEMY_COURSES: Course[] = [
  {
    "id": "beginner",
    "title": "Beginner Method",
    "badge": "Fundamentals",
    "description": "The universal starting point. Learn to solve layer by layer intuitively across 7 clear phases with mechanical fundamentals and core triggers.",
    "progress": 100,
    "modules": [
      {
        "id": "beginner-breakdown-module",
        "title": "Full 7-Phase Example Solve Breakdown",
        "description": "Step-by-step masterclass demonstrating all 7 beginner phases on a 100% mathematically verified scramble resulting in a completely solved cube.",
        "lessons": [
          {
            "id": "beginner-full-solve",
            "title": "Full Example Solve Breakdown (7-Phase Method)",
            "explanation": "Follow along step-by-step through all 7 beginner phases. The 3D engine begins at the verified master scramble and advances through the White Cross, First Layer Corners, Second Layer Middle Edges, Top Yellow Cross, Edge Alignment, Corner Positioning, and Corner Orientation to reach a 100% solved cube!",
            "algorithm": BEGINNER_MASTER_ALGORITHM,
            "initialScramble": BEGINNER_MASTER_SCRAMBLE,
            "phases": BEGINNER_MASTER_PHASES,
            "cubeOrientation": "white-top"
          }
        ]
      },
      ...BEGINNER_7_PHASES.map(phase => ({
        id: `beginner-module-${phase.id}`,
        title: phase.name,
        description: `${phase.goal} (${phase.orientation})`,
        lessons: phase.sub_cases.map(sc => subCaseToLesson(sc, phase))
      }))
    ]
  },
  {
    "id": "simplified-cfop",
    "title": "Simplified CFOP",
    "badge": "Intermediate",
    "description": "The speedcubing bridge under 30 seconds: Cross on Bottom, Intuitive F2L pairing, 2-Look OLL (10 algs), and 2-Look PLL (6 algs).",
    "progress": 15,
    "modules": [
      {
        "id": "simplified-breakdown-module",
        "title": "Full 4-Phase Example Solve Breakdown",
        "description": "Mathematically verified walkthrough using Cross on Bottom, Intuitive F2L, 2-Look OLL, and 2-Look PLL starting Yellow on top.",
        "lessons": [
          {
            "id": "simplified-cfop-full-solve",
            "title": "Full Example Solve Breakdown (4-Phase CFOP)",
            "explanation": "Step through all 4 phases of Simplified CFOP with Yellow permanently on top: bottom cross tricks, simultaneous F2L pairing, 2-Look OLL (Line to Sune), and 2-Look PLL (T-Perm to Ua-Perm).",
            "algorithm": SIMPLIFIED_CFOP_MASTER_ALGORITHM,
            "initialScramble": SIMPLIFIED_CFOP_MASTER_SCRAMBLE,
            "phases": SIMPLIFIED_CFOP_MASTER_PHASES,
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "simplified-cross-bottom",
        "title": "Phase 1: Cross on the Bottom (3 Interactive Tricks)",
        "description": "Form a 4-edge white cross directly on the bottom layer matching all side centers without flipping the cube.",
        "lessons": [
          {
            "id": "simplified-cross_trick_1_align_later",
            "title": "Trick 1: Insert First, Align Later",
            "explanation": "F2: Drop the white edge directly into the bottom cross layer.\nD: Rotate the bottom layer afterward to match the edge with its center.",
            "steps": [
              "F2: Drop the white edge directly into the bottom cross layer.",
              "D: Rotate the bottom layer afterward to match the edge with its center."
            ],
            "algorithm": "F2 D",
            "condition": "Drop a cross edge straight into the bottom layer first, then rotate D to align it with its side center.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-cross_trick_2_relative_insert",
            "title": "Trick 2: Bring Slot to Piece (Relative Insertion)",
            "explanation": "D': Shift the empty cross slot directly underneath the target edge.\nF2: Drop the cross edge straight down into its relative slot.\nD: Realign the entire bottom cross back to the centers.",
            "steps": [
              "D': Shift the empty cross slot directly underneath the target edge.",
              "F2: Drop the cross edge straight down into its relative slot.",
              "D: Realign the entire bottom cross back to the centers."
            ],
            "algorithm": "D' F2 D",
            "condition": "Cross edge is not lined up with its center. Rotate the bottom layer to move the empty target slot underneath it.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-cross_trick_3_flipped_edge",
            "title": "Trick 3: Fixing a Flipped Cross Piece",
            "explanation": "R': Pull the flipped edge down to the front-right side.\nF: Insert the edge cleanly into the bottom cross with white facing down.\nR: Restore the right-side cross edge immediately.",
            "steps": [
              "R': Pull the flipped edge down to the front-right side.",
              "F: Insert the edge cleanly into the bottom cross with white facing down.",
              "R: Restore the right-side cross edge immediately."
            ],
            "algorithm": "R' F R",
            "condition": "Turning the face directly down would insert the edge flipped. Shift it to the side and insert cleanly.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "simplified-f2l-basic",
        "title": "Subphase 2A: Basic Insertions — 4 Cases",
        "description": "Pair each bottom corner with its matching middle edge and insert into the Front-Right or Front-Left slot.",
        "lessons": [
          {
            "id": "simplified-f2l_basic_insert_right",
            "title": "Basic Paired Insert (Right)",
            "explanation": "1. U: Move paired block away to clear Front-Right slot.\n2. R: Lift Front-Right slot to receive pair.\n3. U': Slide paired corner and edge into slot.\n4. R': Bring solved F2L pair down into place.",
            "steps": [
              "1. U: Move paired block away to clear Front-Right slot.",
              "2. R: Lift Front-Right slot to receive pair.",
              "3. U': Slide paired corner and edge into slot.",
              "4. R': Bring solved F2L pair down into place."
            ],
            "algorithm": "U R U' R'",
            "condition": "Corner (White Front) and edge already paired in top layer; target slot is Front-Right.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_basic_insert_left",
            "title": "Basic Paired Insert (Left)",
            "explanation": "1. U': Move paired block away to clear Front-Left slot.\n2. L': Lift Front-Left slot to receive pair.\n3. U: Slide paired corner and edge into slot.\n4. L: Bring solved F2L pair down into place.",
            "steps": [
              "1. U': Move paired block away to clear Front-Left slot.",
              "2. L': Lift Front-Left slot to receive pair.",
              "3. U: Slide paired corner and edge into slot.",
              "4. L: Bring solved F2L pair down into place."
            ],
            "algorithm": "U' L' U L",
            "condition": "Corner (White Front) and edge already paired in top layer; target slot is Front-Left.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_3move_right",
            "title": "3-Move Insert (Right — Opposite Top)",
            "explanation": "1. R: Lift corner up to pair with back edge.\n2. U: Align newly formed pair over Front-Right slot.\n3. R': Drop solved pair straight into slot.",
            "steps": [
              "1. R: Lift corner up to pair with back edge.",
              "2. U: Align newly formed pair over Front-Right slot.",
              "3. R': Drop solved pair straight into slot."
            ],
            "algorithm": "R U R'",
            "condition": "Corner at UFR (White Right) and edge at UB have different top colors.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_3move_front",
            "title": "3-Move Insert (Front — Opposite Top)",
            "explanation": "1. F': Lift corner up to pair with left edge.\n2. U': Align formed pair over Front-Right slot.\n3. F: Drop solved pair straight into slot.",
            "steps": [
              "1. F': Lift corner up to pair with left edge.",
              "2. U': Align formed pair over Front-Right slot.",
              "3. F: Drop solved pair straight into slot."
            ],
            "algorithm": "F' U' F",
            "condition": "Corner at UFR (White Front) and edge at UL have different top colors.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "simplified-f2l-pairing",
        "title": "Subphase 2B: Core Top-Layer Pairing — 6 Cases",
        "description": "Hide the corner to pair it with its edge in the top layer before inserting cleanly.",
        "lessons": [
          {
            "id": "simplified-f2l_same_top_white_front",
            "title": "Same Top Colors (White Front)",
            "explanation": "1. U' R U R': Hide corner, place edge beside it, lift solved pair.\n2. U2: Position pair to enter Front-Right slot.\n3. R U' R': Insert paired block into slot.",
            "steps": [
              "1. U' R U R': Hide corner, place edge beside it, lift solved pair.",
              "2. U2: Position pair to enter Front-Right slot.",
              "3. R U' R': Insert paired block into slot."
            ],
            "algorithm": "U' R U R' U2 R U' R'",
            "condition": "Corner at UFR (White Front) and edge at UB share the same top color.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_same_top_white_right",
            "title": "Same Top Colors (White Right)",
            "explanation": "1. U F' U' F: Hide corner, bring edge beside it, lift solved pair.\n2. U2: Position pair over front entry angle.\n3. F' U F: Insert paired block into Front-Right slot.",
            "steps": [
              "1. U F' U' F: Hide corner, bring edge beside it, lift solved pair.",
              "2. U2: Position pair over front entry angle.",
              "3. F' U F: Insert paired block into Front-Right slot."
            ],
            "algorithm": "U F' U' F U2 F' U F",
            "condition": "Corner at UFR (White Right) and edge at UL share the same top color.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_diff_top_adjacent",
            "title": "Different Top Colors (Adjacent Setup)",
            "explanation": "1. U' R U' R': Hide corner and move edge into 3-move setup.\n2. U: Align corner back above Front-Right slot.\n3. R U R': Execute 3-move insert to solve pair.",
            "steps": [
              "1. U' R U' R': Hide corner and move edge into 3-move setup.",
              "2. U: Align corner back above Front-Right slot.",
              "3. R U R': Execute 3-move insert to solve pair."
            ],
            "algorithm": "U' R U' R' U R U R'",
            "condition": "Corner at UFR (White Right) and edge at UR sit side-by-side with different top colors.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_wrongly_paired_split",
            "title": "Wrongly Paired Block (Split & Insert)",
            "explanation": "1. R U' R': Split bad block into an opposite-top 3-move case.\n2. U2: Align corner back to UFR above slot.\n3. F' U' F: Execute 3-move Front insert to finish.",
            "steps": [
              "1. R U' R': Split bad block into an opposite-top 3-move case.",
              "2. U2: Align corner back to UFR above slot.",
              "3. F' U' F: Execute 3-move Front insert to finish."
            ],
            "algorithm": "R U' R' U2 F' U' F",
            "condition": "Corner (White Right) and edge at UR are joined with matching top colors but flipped sides.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_white_up_right_match",
            "title": "White Facing Up (Edge Matches Right Center)",
            "explanation": "1. R U2 R': Rotate edge away and swing corner over it for 3-move setup.\n2. U': Position corner at UFR above Front-Right slot.\n3. R U R': Pair and insert both pieces together.",
            "steps": [
              "1. R U2 R': Rotate edge away and swing corner over it for 3-move setup.",
              "2. U': Position corner at UFR above Front-Right slot.",
              "3. R U R': Pair and insert both pieces together."
            ],
            "algorithm": "R U2 R' U' R U R'",
            "condition": "Corner at UFR has White facing UP; edge at UR matches Right center color.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_white_up_front_match",
            "title": "White Facing Up (Edge Matches Front Center)",
            "explanation": "1. F' U2 F: Hide front edge and swing corner over it for 3-move setup.\n2. U: Position corner at UFR above Front-Right slot.\n3. F' U' F: Pair and insert via Front face.",
            "steps": [
              "1. F' U2 F: Hide front edge and swing corner over it for 3-move setup.",
              "2. U: Position corner at UFR above Front-Right slot.",
              "3. F' U' F: Pair and insert via Front face."
            ],
            "algorithm": "F' U2 F U F' U' F",
            "condition": "Corner at UFR has White facing UP; edge at UF matches Front center color.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "simplified-f2l-trapped",
        "title": "Subphase 2C: Trapped & Slot Cases — 4 Cases",
        "description": "Extract twisted corners or flipped edges from the Front-Right slot and solve directly.",
        "lessons": [
          {
            "id": "simplified-f2l_corner_in_slot_white_front",
            "title": "Corner Trapped in Slot (White Front)",
            "explanation": "1. R U' R': Pop twisted corner out—pairs automatically with UR edge.\n2. U R U' R': Insert newly paired block into Front-Right.",
            "steps": [
              "1. R U' R': Pop twisted corner out—pairs automatically with UR edge.",
              "2. U R U' R': Insert newly paired block into Front-Right."
            ],
            "algorithm": "R U' R' U R U' R'",
            "condition": "Corner twisted in Front-Right slot (White Front); matching edge sits at UR.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_corner_in_slot_white_right",
            "title": "Corner Trapped in Slot (White Right)",
            "explanation": "1. R U R': Pop twisted corner out into top layer.\n2. U': Align corner into a 3-move opposite-top setup.\n3. R U R': Pair and insert straight into slot.",
            "steps": [
              "1. R U R': Pop twisted corner out into top layer.",
              "2. U': Align corner into a 3-move opposite-top setup.",
              "3. R U R': Pair and insert straight into slot."
            ],
            "algorithm": "R U R' U' R U R'",
            "condition": "Corner twisted in Front-Right slot (White Right); matching edge sits at UR.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_edge_in_slot_white_up",
            "title": "Edge in Slot + Corner White Up",
            "explanation": "1. R U R' U' (x2): Repeat Right-Hand Trigger twice to align corner with edge.\n2. R U R': Drop solved F2L pair back into Front-Right.",
            "steps": [
              "1. R U R' U' (x2): Repeat Right-Hand Trigger twice to align corner with edge.",
              "2. R U R': Drop solved F2L pair back into Front-Right."
            ],
            "algorithm": "R U R' U' R U R' U' R U R'",
            "condition": "Edge solved in Front-Right; corner sits above it at UFR with White facing UP.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          },
          {
            "id": "simplified-f2l_both_trapped_in_slot",
            "title": "Both Pieces Trapped (Flipped Edge + Twisted Corner)",
            "explanation": "1. R U' R': Extract both trapped pieces into top layer.\n2. U' R U' R': Separate into a 3-move Front setup.\n3. U F' U' F: Align and insert solved pair into Front-Right.",
            "steps": [
              "1. R U' R': Extract both trapped pieces into top layer.",
              "2. U' R U' R': Separate into a 3-move Front setup.",
              "3. U F' U' F: Align and insert solved pair into Front-Right."
            ],
            "algorithm": "R U' R' U' R U' R' U F' U' F",
            "condition": "Both corner (White Front) and flipped edge are stuck inside the Front-Right slot.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "simplified-2-look-oll-eo",
        "title": "Subphase 3A: Edge Orientation (EO) — 3 Cases",
        "description": "Orient all top edges to form the yellow cross using simple F/f triggers.",
        "lessons": [
          {
            "id": "simplified-oll_eo_dot",
            "title": "Dot Case",
            "explanation": "Executes the Line alg (F R U R' U' F'), aligns with U2, then finishes with the L-Shape trigger to solve the cross.",
            "algorithm": "F R U R' U' F' U2 F U R U' R' F'",
            "condition": "No top yellow edges oriented. Executes Line alg, U2, then L-shape alg.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_eo_l_shape",
            "title": "L-Shape Case",
            "explanation": "Wide f turns Front + Standing slices together, runs R U R' U', then closes with f' to orient both adjacent edges at once.",
            "algorithm": "f R U R' U' f'",
            "condition": "Two adjacent top edges oriented forming an L. Hold the L in the Front-Right (3 & 6 o'clock).",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_eo_line",
            "title": "Bar / Line Case",
            "explanation": "Turns F, runs one Right-Hand Trigger (R U R' U'), and undoes F' to flip the two unoriented edges into a yellow cross.",
            "algorithm": "F R U R' U' F'",
            "condition": "Two opposite top edges oriented forming a line. Hold the line horizontally (9 & 3 o'clock).",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          }
        ]
      },
      {
        "id": "simplified-2-look-oll-co",
        "title": "Subphase 3B: Corner Orientation (CO) — 7 Cases",
        "description": "Orient all 4 top corners to turn the entire top face yellow.",
        "lessons": [
          {
            "id": "simplified-oll_27_sune",
            "title": "Sune (OLL 27)",
            "explanation": "Lifts the Front-Right pair out (R U R'), pushes it across (U), and reinserts with U2 to twist 3 corners clockwise.",
            "algorithm": "R U R' U R U2 R'",
            "condition": "1 corner oriented (hold at Front-Left); top-right front corner yellow sticker faces Front.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_26_antisune",
            "title": "Anti-Sune (OLL 26)",
            "explanation": "Inverse of Sune: opens with R U2 R', pauses with U', and brings the pair back down to twist 3 corners counter-clockwise.",
            "algorithm": "R U2 R' U' R U' R'",
            "condition": "1 corner oriented (hold at Back-Right); top-right front corner yellow sticker faces Right.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_21_cross_h",
            "title": "H / Double Headlight (OLL 21)",
            "explanation": "Executes F, repeats the 4-move Right-Hand Trigger three times (R U R' U' x3), and closes cleanly with F'.",
            "algorithm": "F R U R' U' R U R' U' R U R' U' F'",
            "condition": "0 corners oriented; two pairs of yellow headlights facing Front and Back.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_22_cross_pi",
            "title": "Pi / Wheel (OLL 22)",
            "explanation": "Uses fast R/R2 half-turns combined with U2 and U' pushes to orient all four corners simultaneously.",
            "algorithm": "R U2 R2 U' R2 U' R2 U2 R",
            "condition": "0 corners oriented; one pair of headlights on Left, two yellow stickers pointing Front and Back on Right.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_23_headlights",
            "title": "Headlights / U (OLL 23)",
            "explanation": "Drops the right side (R2) and pairs D/D' flicks with R' U2 R twists to flip the front pair of corners up.",
            "algorithm": "R2 D R' U2 R D' R' U2 R'",
            "condition": "2 adjacent corners oriented at Back; remaining two yellow stickers face Front as headlights.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_24_chameleon",
            "title": "Chameleon / T (OLL 24)",
            "explanation": "Starts with a wide r trigger (r U R' U' r') followed directly by a clean sledgehammer finish (F R F').",
            "algorithm": "r U R' U' r' F R F'",
            "condition": "2 adjacent corners oriented on Right; remaining two yellow stickers face Front and Back on Left.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-oll_25_bowtie",
            "title": "Bowtie / L (OLL 25)",
            "explanation": "Executes F' followed by a wide right commutator (r U R' U' r') and finishes cleanly with F R.",
            "algorithm": "F' r U R' U' r' F R",
            "condition": "2 diagonal corners oriented; hold with unoriented front-left sticker facing Front.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          }
        ]
      },
      {
        "id": "simplified-2-look-pll-cp",
        "title": "Subphase 4A: Corner Permutation (CP) — 2 Cases",
        "description": "Permute all 4 top corners into their matching positions.",
        "lessons": [
          {
            "id": "simplified-pll_t_perm",
            "title": "T Permutation (Headlights Case)",
            "explanation": "Swaps the two right-hand corners using fluent R, U, and F triggers while preserving corner orientation.",
            "algorithm": "R U R' U' R' F R2 U' R' U' R U R' F'",
            "condition": "One side has two matching corners (headlights). Place the headlights on the Left.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-pll_y_perm",
            "title": "Y Permutation (No Headlights Case)",
            "explanation": "Combines two short OLL triggers (F R U' R' U' R U R' F' + T-Perm finish) to swap diagonal corners.",
            "algorithm": "F R U' R' U' R U R' F' R U R' U' R' F R F'",
            "condition": "No sides have matching corners. Swaps diagonal corners to solve all 4 corners.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          }
        ]
      },
      {
        "id": "simplified-2-look-pll-ep",
        "title": "Subphase 4B: Edge Permutation (EP) — 4 Cases",
        "description": "Cycle the remaining top edges to finish the cube fast.",
        "lessons": [
          {
            "id": "simplified-pll_ua_perm",
            "title": "Ua Perm (3-Edge Clockwise Cycle)",
            "explanation": "Fast 2-gen R/U edge cycle rotating Front, Left, and Right edges clockwise around the solved Back bar.",
            "algorithm": "R U' R U R U R U' R' U' R2",
            "condition": "1 solved edge bar (hold at Back); remaining 3 edges cycle clockwise.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-pll_ub_perm",
            "title": "Ub Perm (3-Edge Counter-Clockwise Cycle)",
            "explanation": "Fast 2-gen R/U edge cycle rotating Front, Left, and Right edges counter-clockwise around the solved Back bar.",
            "algorithm": "R2 U R U R' U' R' U' R' U R'",
            "condition": "1 solved edge bar (hold at Back); remaining 3 edges cycle counter-clockwise.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-pll_h_perm",
            "title": "H Perm (Opposite Edge Swap)",
            "explanation": "Rhythmic M2 and U/U2 middle-slice flicks swapping Front ↔ Back and Left ↔ Right edges.",
            "algorithm": "M2 U M2 U2 M2 U M2",
            "condition": "No solved bars; opposite edges swap across the center.",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          },
          {
            "id": "simplified-pll_z_perm",
            "title": "Z Perm (Adjacent Edge Swap)",
            "explanation": "Ergonomic M' and M2 middle-slice trigger swapping two pairs of adjacent edges simultaneously.",
            "algorithm": "M' U M2 U M2 U M' U2 M2",
            "condition": "No solved bars; adjacent edges swap (hold swapped pairs at Front-Right and Back-Left).",
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top"
          }
        ]
      }
    ]
  },
  {
    "id": "cfop",
    "title": "CFOP Mastery",
    "badge": "Advanced",
    "description": "The premier world-championship speedcubing method with 119 verified algorithms: 8-move Cross, 41 FR-slot F2L, 57 OLL, and 21 rotation-balanced PLL.",
    "progress": 34,
    "modules": [
      {
        "id": "cfop-breakdown-module",
        "title": "Full 4-Phase Master Example Solve (46 Moves)",
        "description": "Verified 46-move reconstruction: 6-move bottom Cross, 4-slot rotationless F2L, 1-Look OLL (OLL 37), and 1-Look PLL (Jb Perm).",
        "lessons": [
          {
            "id": "cfop-full-solve",
            "title": "Full CFOP Master Example Solve (4-Phase Walkthrough)",
            "explanation": "Step through all 4 phases of Full CFOP with Yellow permanently on top: 6-move bottom Cross, rotationless 4-slot F2L (back slots first), 1-Look OLL (Mounted Fish), and 1-Look PLL (Jb Perm) — 46 moves total.",
            "algorithm": FULL_CFOP_MASTER_ALGORITHM,
            "initialScramble": FULL_CFOP_MASTER_SCRAMBLE,
            "phases": FULL_CFOP_MASTER_PHASES,
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • White on bottom"
          }
        ]
      },
      {
        "id": "cfop-cross-advanced",
        "title": "Phase 1: Advanced Cross (8 Moves or Fewer)",
        "description": "Plan all 4 white cross edges during inspection in 8 moves or fewer using relative insertions, bad-edge chains, and X-Cross preservation.",
        "lessons": FULL_CFOP_CROSS_TECHNIQUES
      },
      {
        "id": "cfop-f2l-all",
        "title": "Phase 2: Full F2L (41 Cases)",
        "description": "All 41 canonical Front-Right F2L cases across 7 subphases (2A–2G) — preserving the White Cross and all 3 other slots cleanly.",
        "lessons": FULL_CFOP_F2L_LESSONS
      },
      {
        "id": "cfop-oll-all",
        "title": "Phase 3: Full OLL (57 Cases)",
        "description": "Orient all 8 top-layer pieces yellow-side up in 1 look across 15 shape families — verified for zero F2L breaks.",
        "lessons": FULL_CFOP_OLL_LESSONS
      },
      {
        "id": "cfop-pll-all",
        "title": "Phase 4: Full PLL (21 Cases)",
        "description": "Permute all top-layer corners and edges in 1 look to finish the cube — rotation-balanced so Yellow stays on top.",
        "lessons": FULL_CFOP_PLL_LESSONS
      }
    ]
  },
  {
    "id": "roux",
    "title": "Roux Method",
    "badge": "Pro",
    "description": "Rotationless blockbuilding (FB + SB), 42 unique CMLL algorithms across 8 sets, and lightning-fast <M, U> LSE solving.",
    "progress": 0,
    "modules": [
      {
        "id": "roux-breakdown-module",
        "title": "Full 4-Phase Master Example Solve (40 Moves)",
        "description": "Verified 40-move Roux walkthrough: Left 1×2×3 FB, <R, r, U> SB, 1-Look CMLL (T1), and pure <M, U> LSE finish.",
        "lessons": [
          {
            "id": "roux-full-solve",
            "title": "Roux Method Master Example Solve (4-Phase Walkthrough)",
            "explanation": "Step through all 4 Roux phases with Yellow on top and Orange on Left: First Block, Second Block, 1-Look CMLL (T1), and pure <M, U> LSE (4a EO → 4b UL/UR → 4c EP) — 40 moves total.",
            "algorithm": ROUX_MASTER_ALGORITHM,
            "initialScramble": ROUX_MASTER_SCRAMBLE,
            "phases": ROUX_MASTER_PHASES,
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • Orange Left"
          }
        ]
      },
      {
        "id": "roux-first-block",
        "title": "Phase 1: First Block (FB — Left 1×2×3)",
        "description": "Build a 1×2×3 block on the Left side (DL, FL, BL edges + DFL, DBL corners around the Left center) using unrestricted, efficient moves.",
        "lessons": ROUX_FB_LESSONS
      },
      {
        "id": "roux-second-block",
        "title": "Phase 2: Second Block (SB — Right 1×2×3)",
        "description": "Build the Right 1×2×3 block using ONLY R, r, U, and M moves so the First Block stays 100% intact.",
        "lessons": ROUX_SB_LESSONS
      },
      {
        "id": "roux-cmll-all",
        "title": "Phase 3: CMLL — Corners of the Last Layer (42 Cases)",
        "description": "Orient and permute all 4 top-layer corners in 1 look across 8 sets while preserving both 1×2×3 blocks.",
        "lessons": ROUX_CMLL_LESSONS
      },
      {
        "id": "roux-lse-4a-eo",
        "title": "4a: Edge Orientation (EO — 6 Cases)",
        "description": "Orient all 6 edges so every top/bottom sticker on the M-slice and U-layer is Yellow or White.",
        "lessons": ROUX_LSE_SUBPHASES[0].lessons
      },
      {
        "id": "roux-lse-4b-ulur",
        "title": "4b: UL & UR Edges (4 Cases)",
        "description": "Solve the Upper-Left (Yellow-Orange) and Upper-Right (Yellow-Red) edges while keeping all 6 edges oriented.",
        "lessons": ROUX_LSE_SUBPHASES[1].lessons
      },
      {
        "id": "roux-lse-4c-ep",
        "title": "4c: Edge Permutation — Last 4 Edges (4 Cases)",
        "description": "Permute the final 4 M-slice edges (UF, UB, DF, DB) using only M and U2 moves to complete the cube.",
        "lessons": ROUX_LSE_SUBPHASES[2].lessons
      }
    ]
  },
  {
    "id": "zz",
    "title": "ZZ Method",
    "badge": "Expert",
    "description": "Edge orientation first (EOline), pure <R, U, L> rotationless ZZF2L, 40 unique EO-preserving COLLs, and 4 fast EPLL finishes.",
    "progress": 0,
    "modules": [
      {
        "id": "zz-breakdown-module",
        "title": "Full 3-Phase Master Example Solve (42 Moves)",
        "description": "Verified 42-move ZZ walkthrough: 5-move EOline (8 bad edges → 0), pure <R, U, L> ZZF2L, and COLL T3 → Ua-Perm finish.",
        "lessons": [
          {
            "id": "zz-full-solve",
            "title": "ZZ Method Master Example Solve (3-Phase Walkthrough)",
            "explanation": "Step through all 3 ZZ phases with Yellow on top and Green on Front: EOline clears 8 bad edges to 0, rotationless <R, U, L> ZZF2L finishes both blocks with a pre-solved Yellow Cross, and COLL T3 + Ua-Perm solve the cube — 42 moves total.",
            "algorithm": ZZ_MASTER_ALGORITHM,
            "initialScramble": ZZ_MASTER_SCRAMBLE,
            "phases": ZZ_MASTER_PHASES,
            "cubeOrientation": "yellow-top",
            "orientation": "Yellow on top • Green Front"
          }
        ]
      },
      {
        "id": "zz-eoline-module",
        "title": "Phase 1: EOline (Edge Orientation + Line)",
        "description": "Orient all 12 edges using F/B quarter turns while placing the White-Green (DF) and White-Blue (DB) edges onto the bottom line.",
        "lessons": ZZ_EOLINE_LESSONS
      },
      {
        "id": "zz-f2l-blocks",
        "title": "Phase 2: ZZF2L — Rotationless Side Blocks (8 Drills)",
        "description": "Build the Left and Right 1×2×3 blocks using strictly R, U, and L moves — zero F, B, D moves and zero cube rotations.",
        "lessons": ZZ_F2L_LESSONS
      },
      {
        "id": "zz-coll-all",
        "title": "Subphase 3A: COLL — Corners of Last Layer (40 Cases)",
        "description": "Orient and permute all 4 top corners simultaneously while keeping every top edge Yellow-up (7 OCLL sets).",
        "lessons": ZZ_COLL_LESSONS
      },
      {
        "id": "zz-epll-all",
        "title": "Subphase 3B: EPLL — Edge Permutation of Last Layer (4 Cases)",
        "description": "After COLL solves all 4 corners while preserving the Yellow Cross, finish with one of 4 fast edge-only algorithms.",
        "lessons": ZZ_EPLL_LESSONS
      }
    ]
  }
];

function resolveLessonCubeOrientation(courseId: string, moduleId: string, lesson: Partial<Lesson>): CubeOrientation {
  if (lesson.cubeOrientation) return lesson.cubeOrientation;
  
  const text = `${courseId} ${moduleId} ${lesson.id || ''} ${lesson.title || ''} ${lesson.orientation || ''} ${lesson.explanation || ''}`.toLowerCase();
  
  if (text.includes('phase_1') || text.includes('white_cross') || text.includes('white cross')) {
    return 'white-top';
  }
  if (text.includes('phase_7') || text.includes('orient_corners') || text.includes('orient top corners')) {
    return 'white-top';
  }
  if (lesson.orientation && lesson.orientation.toLowerCase().includes('white on top') && !lesson.orientation.toLowerCase().includes('white on bottom')) {
    return 'white-top';
  }
  if ((text.includes('cross') || text.includes('first-block') || text.includes('first block')) && text.includes('white on top')) {
    return 'white-top';
  }
  return 'yellow-top';
}

export const ACADEMY_COURSES: Course[] = RAW_ACADEMY_COURSES.map(course => ({
  ...course,
  modules: course.modules.map(mod => ({
    ...mod,
    lessons: mod.lessons.map(lesson => {
      const cubeOrientation = lesson.cubeOrientation || resolveLessonCubeOrientation(course.id, mod.id, lesson);
      return {
        ...lesson,
        cubeOrientation,
        orientation: lesson.orientation || (cubeOrientation === 'white-top' ? 'White on top' : 'Yellow on top')
      };
    })
  }))
}));
