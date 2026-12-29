import type { Lesson, SolvePhase } from './academy';

export interface FullCfopRoadmapStep {
  order: number;
  phaseRef: string;
  title: string;
  priorityTag: string;
  why: string;
  recommendedOrder: string;
}

export interface FullCfopF2LSubphase {
  id: string;
  code: string;
  title: string;
  group: string;
  lessons: Lesson[];
}

export const FULL_CFOP_MASTERY_ROADMAP: FullCfopRoadmapStep[] = [
  {
    "order": 1,
    "phaseRef": "phase_4_full_pll",
    "title": "1-Look PLL (21 Algorithms)",
    "priorityTag": "Master First",
    "why": "Highest time drop per algorithm learned. Replaces 2-Look PLL (2 steps) with a single fluid finish.",
    "recommendedOrder": "Learn T, Jb, Ja, Y, Ua, Ub, H, Z first -> then Aa, Ab, F, Ra, Rb, E, V, Na, Nb -> finish with the 4 G-Perms (Ga, Gb, Gc, Gd)."
  },
  {
    "order": 2,
    "phaseRef": "phase_2_full_f2l",
    "title": "Full F2L Efficiency & Lookahead (41 Cases)",
    "priorityTag": "Master Second",
    "why": "F2L takes ~50% of a CFOP solve. Replacing awkward intuitive habits with short, rotationless solutions unlocks sub-15 lookahead.",
    "recommendedOrder": "Eliminate double rotations first, drill tricky connected pairs (F2L 11-16) and trapped slot cases (F2L 25-41), and practice back-slot inserts."
  },
  {
    "order": 3,
    "phaseRef": "phase_3_full_oll",
    "title": "1-Look OLL (57 Algorithms)",
    "priorityTag": "Master Third",
    "why": "Cuts the last layer down to exactly 2 looks total (1 OLL + 1 PLL) with effortless recognition by shape family.",
    "recommendedOrder": "Learn by shape family: T, P, Square, Small Lightning, W, C, Fish, Small L, Line, Knight, Awkward, and save Dot cases (OLL 1-4, 17-20) for last."
  },
  {
    "order": 4,
    "phaseRef": "phase_1_advanced_cross",
    "title": "8-Move Cross & Cross+1 Inspection",
    "priorityTag": "Master Continuously",
    "why": "Every 3x3 cross is solvable in 8 moves or fewer. Planning the full cross blindfolded during inspection lets you track your first F2L pair immediately.",
    "recommendedOrder": "Solve cross with eyes closed in inspection -> insert relative edges without pauses -> track one F2L corner during cross execution."
  }
];

export const FULL_CFOP_MASTER_PHASES: SolvePhase[] = [
  {
    "phase": "Phase 1: 6-Move Bottom Cross",
    "orientationLabel": "Yellow on top • White on bottom",
    "cubeOrientation": "yellow-top",
    "explanation": "Solve all 4 white cross edges directly on the bottom face in 6 moves without rotating the cube, positioning directly for back-slot F2L.",
    "tipTitle": "Cross+1 Inspection",
    "tipText": "Plan all 6 cross moves in inspection so your eyes can immediately lock onto the Back-Left F2L pair.",
    "moves": "D R' F D' L2 D"
  },
  {
    "phase": "Phase 2: 4-Slot Rotationless F2L",
    "orientationLabel": "Yellow on top • White on bottom",
    "cubeOrientation": "yellow-top",
    "explanation": "Solve the back slots first (Back-Left: U' L U L', Back-Right: U R' U' R) to open visibility in front, then finish Front-Left (U' L' U L) and Front-Right (F2L 17: R U2 R' U' R U R') with zero cube rotations.",
    "tipTitle": "Back-Slot Priority",
    "tipText": "Solving back F2L slots first eliminates blind spots so front pairs stay in clear view for smooth lookahead.",
    "moves": "U' L U L' U R' U' R U' L' U L R U2 R' U' R U R'"
  },
  {
    "phase": "Phase 3: 1-Look OLL (OLL 37 — Mounted Fish)",
    "orientationLabel": "Yellow on top",
    "cubeOrientation": "yellow-top",
    "explanation": "Instead of building the yellow cross first, recognize the Mounted Fish pattern immediately and orient every top yellow sticker in a single 8-move trigger.",
    "tipTitle": "1-Look OLL Trigger",
    "tipText": "OLL 37 combines a fast Sledgehammer (F R' F' R) directly into a Reverse Sexy (U R U' R').",
    "moves": "F R' F' R U R U' R'"
  },
  {
    "phase": "Phase 4: 1-Look PLL (Jb Perm)",
    "orientationLabel": "Yellow on top",
    "cubeOrientation": "yellow-top",
    "explanation": "Spot the solid 3-sticker bar on the Left with 2x1 blocks on the right side of each face. Execute Jb Perm in one fluid 13-move sequence to finish the cube.",
    "tipTitle": "Ja vs Jb Check",
    "tipText": "Always distinguish Ja vs Jb by checking which side the 2x1 blocks lean when the solid bar is on the Left.",
    "moves": "R U R' F' R U R' U' R' F R2 U' R'"
  }
];

export const FULL_CFOP_MASTER_ALGORITHM: string = FULL_CFOP_MASTER_PHASES.map((p) => p.moves).join(' ');

export const FULL_CFOP_CROSS_TECHNIQUES: Lesson[] = [
  {
    "id": "cfop-adv_cross_relative_pair",
    "title": "Relative Multi-Edge Drop",
    "explanation": "Drops both offset white edges cleanly using R' F R, then aligns the entire cross with a single D' turn.",
    "algorithm": "R' F R D'",
    "condition": "Two white edges sit offset from their centers. Drop both in correct relative order, then align the whole cross with one final D move.",
    "group": "Advanced Cross",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • White on bottom"
  },
  {
    "id": "cfop-adv_cross_bad_edge_chain",
    "title": "Bad-Edge Chain Insertion",
    "explanation": "Shifts the bottom layer (D'), inserts the flipped edge with R' F R, and restores alignment with D.",
    "algorithm": "D' R' F R D",
    "condition": "A flipped cross edge sits in the middle layer; moving it pushes a second cross edge directly into a 1-move drop position.",
    "group": "Advanced Cross",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • White on bottom"
  },
  {
    "id": "cfop-adv_cross_xcross_setup",
    "title": "X-Cross Pair Preservation",
    "explanation": "Protects the formed F2L pair while finishing the final cross edge so Phase 2 begins with zero pause.",
    "algorithm": "U R' F R F' R U' R'",
    "condition": "An already-formed F2L pair sits in the top layer while finishing the last cross edge; protect the pair while slotting the cross.",
    "group": "Advanced Cross",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • White on bottom"
  }
];

export const FULL_CFOP_F2L_SUBPHASES: FullCfopF2LSubphase[] = [
  {
    "id": "f2l_group_basic",
    "code": "2A",
    "title": "2A: Basic Inserts (4 Cases)",
    "group": "Basic Inserts",
    "lessons": [
      {
        "id": "cfop-f2l_01",
        "title": "F2L 01: Paired Right Insert",
        "explanation": "2A · Basic Inserts • 4 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U R U' R'",
        "condition": "Corner at UFR (White Front) paired with edge at UR (Same top color). Ready to insert into FR.",
        "group": "Basic Inserts",
        "setup": "2A: Basic Inserts",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_02",
        "title": "F2L 02: Paired Front Insert",
        "explanation": "2A · Basic Inserts • 4 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' F' U F",
        "condition": "Corner at UFR (White Right) paired with edge at UF (Same top color). Ready to insert via Front.",
        "group": "Basic Inserts",
        "setup": "2A: Basic Inserts",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_03",
        "title": "F2L 03: 3-Move Front Insert",
        "explanation": "2A · Basic Inserts • 3 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F' U' F",
        "condition": "Corner at UFR (White Front) and edge at UL have opposite top colors. Pairs and drops in 3 moves.",
        "group": "Basic Inserts",
        "setup": "2A: Basic Inserts",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_04",
        "title": "F2L 04: 3-Move Right Insert",
        "explanation": "2A · Basic Inserts • 3 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U R'",
        "condition": "Corner at UFR (White Right) and edge at UB have opposite top colors. Pairs and drops in 3 moves.",
        "group": "Basic Inserts",
        "setup": "2A: Basic Inserts",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_free",
    "code": "2B",
    "title": "2B: Separated Top-Layer Pairs (6 Cases)",
    "group": "Free Pairs",
    "lessons": [
      {
        "id": "cfop-f2l_05",
        "title": "F2L 05: Same Top, White Front (Edge Back)",
        "explanation": "2B · Free Pairs • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U R' U2 R U' R'",
        "condition": "Corner at UFR (White Front) and edge at UB share the same top color. Hide corner to build the pair.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_06",
        "title": "F2L 06: Same Top, White Right (Edge Left)",
        "explanation": "2B · Free Pairs • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U F' U' F U2 F' U F",
        "condition": "Corner at UFR (White Right) and edge at UL share the same top color. Mirror of F2L 05 via Front.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_07",
        "title": "F2L 07: Same Top, White Front (Edge Left)",
        "explanation": "2B · Free Pairs • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U2 R' U2 R U' R'",
        "condition": "Corner at UFR (White Front) and edge at UL share the same top color. Hide corner and swing edge with U2.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_08",
        "title": "F2L 08: Same Top, White Right (Edge Back)",
        "explanation": "2B · Free Pairs • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U F' U2 F U2 F' U F",
        "condition": "Corner at UFR (White Right) and edge at UB share the same top color. Hide corner via Front and swing with U2.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_09",
        "title": "F2L 09: Opposite Top, White Front (Edge Back)",
        "explanation": "2B · Free Pairs • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U' R' U F' U' F",
        "condition": "Corner at UFR (White Front) and edge at UB have opposite top colors. Setup into a 3-move Front insert.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_10",
        "title": "F2L 10: Opposite Top, White Right (Edge Left)",
        "explanation": "2B · Free Pairs • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U R' U R U R'",
        "condition": "Corner at UFR (White Right) and edge at UL have opposite top colors. Setup into a 3-move Right insert.",
        "group": "Free Pairs",
        "setup": "2B: Free Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_connected",
    "code": "2C",
    "title": "2C: Wrongly Connected Pairs (6 Cases)",
    "group": "Connected Pairs",
    "lessons": [
      {
        "id": "cfop-f2l_11",
        "title": "F2L 11: Connected Opposite Top, White Front (Edge Right)",
        "explanation": "2C · Connected Pairs • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U2 R' U F' U' F",
        "condition": "Corner at UFR (White Front) touches edge at UR with opposite top colors. Split with U' R U2 R' into Front insert.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_12",
        "title": "F2L 12: Connected Opposite Top, White Right (Edge Front)",
        "explanation": "2C · Connected Pairs • 11 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U R U' R' U2 R U' R'",
        "condition": "Corner at UFR (White Right) touches edge at UF with opposite top colors. Pure R/U split and insert.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_13",
        "title": "F2L 13: Connected Opposite Top, White Front (Edge Front)",
        "explanation": "2C · Connected Pairs • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U F' U F U' F' U' F",
        "condition": "Corner at UFR (White Front) touches edge at UF with opposite top colors. Quick Front split and insert.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_14",
        "title": "F2L 14: Connected Opposite Top, White Right (Edge Right)",
        "explanation": "2C · Connected Pairs • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U' R' U R U R'",
        "condition": "Corner at UFR (White Right) touches edge at UR with opposite top colors. Quick Right split and insert.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_15",
        "title": "F2L 15: Connected Same Top, White Front (Edge Front)",
        "explanation": "2C · Connected Pairs • 11 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U R' U2 R U' R' U R U' R'",
        "condition": "Corner at UFR (White Front) touches edge at UF with matching top colors (flipped side). Pure R/U split.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_16",
        "title": "F2L 16: Connected Same Top, White Right (Edge Right)",
        "explanation": "2C · Connected Pairs • 7 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U2 F' U' F",
        "condition": "Corner at UFR (White Right) touches edge at UR with matching top colors (flipped side). Split to Front insert.",
        "group": "Connected Pairs",
        "setup": "2C: Connected Pairs",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_white_up",
    "code": "2D",
    "title": "2D: Corner White Facing Up (8 Cases)",
    "group": "White Facing Up",
    "lessons": [
      {
        "id": "cfop-f2l_17",
        "title": "F2L 17: White Up, Edge at UR (Matches Right)",
        "explanation": "2D · White Facing Up • 7 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U2 R' U' R U R'",
        "condition": "Corner at UFR has White facing UP; edge sits at UR with its side sticker matching the Right center.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_18",
        "title": "F2L 18: White Up, Edge at UF (Matches Front)",
        "explanation": "2D · White Facing Up • 7 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F' U2 F U F' U' F",
        "condition": "Corner at UFR has White facing UP; edge sits at UF with its side sticker matching the Front center.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_19",
        "title": "F2L 19: White Up, Edge at UB (Right Color on Side)",
        "explanation": "2D · White Facing Up • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U R U2 R' U R U' R'",
        "condition": "Corner at UFR has White facing UP; edge sits at UB with its Right-center color on Back.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_20",
        "title": "F2L 20: White Up, Edge at UL (Front Color on Side)",
        "explanation": "2D · White Facing Up • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' F' U2 F U' F' U F",
        "condition": "Corner at UFR has White facing UP; edge sits at UL with its Front-center color on Left.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_21",
        "title": "F2L 21: White Up, Edge at UL (Right Color on Side)",
        "explanation": "2D · White Facing Up • 7 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U2 R U R'",
        "condition": "Corner at UFR has White facing UP; edge sits at UL with Right-center color on Left. Fast R/U pair.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_22",
        "title": "F2L 22: White Up, Edge at UB (Front Color on Side)",
        "explanation": "2D · White Facing Up • 7 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F' U F U2 F' U' F",
        "condition": "Corner at UFR has White facing UP; edge sits at UB with Front-center color on Back. Mirror of F2L 21.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_23",
        "title": "F2L 23: White Up, Connected at UF (Mismatched)",
        "explanation": "2D · White Facing Up • 12 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U R U' R' U' R U' R' U R U' R'",
        "condition": "Corner at UFR (White Up) touches edge at UF (Front sticker matches Right center). Pure R/U solution.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_24",
        "title": "F2L 24: White Up, Connected at UR (Mismatched)",
        "explanation": "2D · White Facing Up • 9 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F U R U' R' F' R U' R'",
        "condition": "Corner at UFR (White Up) touches edge at UR (Right sticker matches Front center). Sledge-style split.",
        "group": "White Facing Up",
        "setup": "2D: White Facing Up",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_corner_in_slot",
    "code": "2E",
    "title": "2E: Corner in Slot, Edge in Top Layer (6 Cases)",
    "group": "Corner in Slot",
    "lessons": [
      {
        "id": "cfop-f2l_25",
        "title": "F2L 25: Corner Solved, Edge at UR (Matches Right)",
        "explanation": "2E · Corner in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' F' U F U R U' R'",
        "condition": "White corner is already solved in DFR; matching edge sits at UR aligned with Right center.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_26",
        "title": "F2L 26: Corner Solved, Edge at UF (Matches Front)",
        "explanation": "2E · Corner in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U R U' R' U' F' U F",
        "condition": "White corner is already solved in DFR; matching edge sits at UF aligned with Front center.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_27",
        "title": "F2L 27: Corner Twisted (White Front), Edge at UR",
        "explanation": "2E · Corner in Slot • 7 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U R U' R'",
        "condition": "Corner sits in DFR with White facing Front; matching edge at UR aligns with Right center.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_28",
        "title": "F2L 28: Corner Twisted (White Right), Edge at UF",
        "explanation": "2E · Corner in Slot • 7 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F' U F U' F' U F",
        "condition": "Corner sits in DFR with White facing Right; matching edge at UF aligns with Front center.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_29",
        "title": "F2L 29: Corner Twisted (White Front), Edge at UF",
        "explanation": "2E · Corner in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R' F R F' R' F R F'",
        "condition": "Corner sits in DFR with White facing Front; edge at UF matches Front center. Double sledgehammer.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_30",
        "title": "F2L 30: Corner Twisted (White Right), Edge at UR",
        "explanation": "2E · Corner in Slot • 7 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U R' U' R U R'",
        "condition": "Corner sits in DFR with White facing Right; edge at UR matches Right center. Fast sexy + insert.",
        "group": "Corner in Slot",
        "setup": "2E: Corner in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_edge_in_slot",
    "code": "2F",
    "title": "2F: Edge in Slot, Corner in Top Layer (6 Cases)",
    "group": "Edge in Slot",
    "lessons": [
      {
        "id": "cfop-f2l_31",
        "title": "F2L 31: Edge Flipped in Slot, Corner White Up",
        "explanation": "2F · Edge in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R' F R F' R U' R'",
        "condition": "Edge sits flipped inside FR; corner at UFR has White facing UP. Sledgehammer extract and drop.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_32",
        "title": "F2L 32: Edge Solved in Slot, Corner White Up",
        "explanation": "2F · Edge in Slot • 11 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U R' U' R U R' U' R U R'",
        "condition": "Edge is already solved inside FR; corner at UFR has White facing UP. Triple sexy trigger.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_33",
        "title": "F2L 33: Edge Solved in Slot, Corner White Front",
        "explanation": "2F · Edge in Slot • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U' R' U2 R U' R'",
        "condition": "Edge is solved inside FR; corner at UFR has White facing Front. Pure R/U pair and insert.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_34",
        "title": "F2L 34: Edge Solved in Slot, Corner White Right",
        "explanation": "2F · Edge in Slot • 8 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U R U R' U2 R U R'",
        "condition": "Edge is solved inside FR; corner at UFR has White facing Right. Pure R/U pair and insert.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_35",
        "title": "F2L 35: Edge Flipped in Slot, Corner White Front",
        "explanation": "2F · Edge in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U' R U R' U F' U' F",
        "condition": "Edge sits flipped inside FR; corner at UFR has White facing Front. Extract to Front 3-move insert.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_36",
        "title": "F2L 36: Edge Flipped in Slot, Corner White Right",
        "explanation": "2F · Edge in Slot • 8 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "U F' U' F U' R U R'",
        "condition": "Edge sits flipped inside FR; corner at UFR has White facing Right. Extract via Front to Right insert.",
        "group": "Edge in Slot",
        "setup": "2F: Edge in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  },
  {
    "id": "f2l_group_both_in_slot",
    "code": "2G",
    "title": "2G: Both Pieces Trapped in Slot (5 Cases)",
    "group": "Both in Slot",
    "lessons": [
      {
        "id": "cfop-f2l_37",
        "title": "F2L 37: Corner Solved, Edge Flipped in Slot",
        "explanation": "2G · Both in Slot • 11 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U F' U2 F U F' U2 F",
        "condition": "Corner is solved in DFR, but the FR edge directly above it is flipped in place.",
        "group": "Both in Slot",
        "setup": "2G: Both in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_38",
        "title": "F2L 38: Corner Twisted (White Front), Edge Solved",
        "explanation": "2G · Both in Slot • 11 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U' R U R' U2 R U' R'",
        "condition": "Edge is solved in FR, while the corner in DFR is twisted with White facing Front.",
        "group": "Both in Slot",
        "setup": "2G: Both in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_39",
        "title": "F2L 39: Corner Twisted (White Right), Edge Solved",
        "explanation": "2G · Both in Slot • 11 moves (2-gen R/U) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U R U2 R' U R U' R'",
        "condition": "Edge is solved in FR, while the corner in DFR is twisted with White facing Right.",
        "group": "Both in Slot",
        "setup": "2G: Both in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_40",
        "title": "F2L 40: Corner Twisted (White Right), Edge Flipped",
        "explanation": "2G · Both in Slot • 11 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "F' U F U F' U F U' R U R'",
        "condition": "Both pieces are trapped in FR: corner has White facing Right and edge is flipped.",
        "group": "Both in Slot",
        "setup": "2G: Both in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      },
      {
        "id": "cfop-f2l_41",
        "title": "F2L 41: Corner Twisted (White Front), Edge Flipped",
        "explanation": "2G · Both in Slot • 11 moves (R/U/F trigger) — solves Front-Right slot while preserving Cross and other 3 slots.",
        "algorithm": "R U' R' U' R U' R' U F' U' F",
        "condition": "Both pieces are trapped in FR: corner has White facing Front and edge is flipped.",
        "group": "Both in Slot",
        "setup": "2G: Both in Slot",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • FR Slot"
      }
    ]
  }
];

export const FULL_CFOP_F2L_LESSONS: Lesson[] = FULL_CFOP_F2L_SUBPHASES.flatMap((sp) => sp.lessons);

export const FULL_CFOP_OLL_LESSONS: Lesson[] = [
  {
    "id": "cfop-oll_01",
    "title": "OLL 01: Runway",
    "explanation": "Dot • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U2 R2 F R F' U2 R' F R F'",
    "condition": "0 edges, 0 corners oriented; 3-sticker bars on Left and Right.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_02",
    "title": "OLL 02: Zamboni",
    "explanation": "Dot • 11 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U r' U2 r U2 R' U2 R U' r'",
    "condition": "0 edges, 0 corners oriented; 3-sticker bar on Left, headlights on Front and Back.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_03",
    "title": "OLL 03: Anti-Mouse",
    "explanation": "Dot • 10 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "r' R2 U R' U r U2 r' U M'",
    "condition": "0 edges, 1 corner oriented (Back-Right); remaining corners twist counter-clockwise.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_04",
    "title": "OLL 04: Mouse",
    "explanation": "Dot • 10 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "M U' r U2 r' U' R U' R' M'",
    "condition": "0 edges, 1 corner oriented (Front-Right); remaining corners twist clockwise.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_05",
    "title": "OLL 05: Right Square",
    "explanation": "Square • 7 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "l' U2 L U L' U l",
    "condition": "2x2 yellow square in Front-Right; 2 adjacent edges + 1 corner oriented.",
    "group": "Square",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_06",
    "title": "OLL 06: Left Square",
    "explanation": "Square • 7 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U2 R' U' R U' r'",
    "condition": "2x2 yellow square in Back-Right; mirror of Right Square.",
    "group": "Square",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_07",
    "title": "OLL 07: Wide Sune",
    "explanation": "Small Lightning • 7 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U R' U R U2 r'",
    "condition": "Small lightning bolt pointing Front-Left; fast wide Sune trigger.",
    "group": "Small Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_08",
    "title": "OLL 08: Left Wide Sune",
    "explanation": "Small Lightning • 7 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "l' U' L U' L' U2 l",
    "condition": "Small lightning bolt pointing Front-Right; left-hand wide Sune.",
    "group": "Small Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_09",
    "title": "OLL 09: Kite",
    "explanation": "Fish • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U' R' F R2 U R' U' F'",
    "condition": "Fish shape with 2 adjacent edges + 1 corner oriented; yellow sticker on Front-Right.",
    "group": "Fish",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_10",
    "title": "OLL 10: Anti-Kite",
    "explanation": "Fish • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U R' F R F' R U2 R'",
    "condition": "Mirror fish shape; 2 adjacent edges + 1 corner oriented.",
    "group": "Fish",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_11",
    "title": "OLL 11: Downstairs",
    "explanation": "Small Lightning • 11 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U R' U R' F R F' R U2 r'",
    "condition": "Small lightning shape with corner bar on Front; wide-R sledge combo.",
    "group": "Small Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_12",
    "title": "OLL 12: Upstairs",
    "explanation": "Small Lightning • 11 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "M' R' U' R U' R' U2 R U' R r'",
    "condition": "Mirror of Downstairs lightning bolt.",
    "group": "Small Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_13",
    "title": "OLL 13: Gun",
    "explanation": "Knight Move • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F U R U' R2 F' R U R U' R'",
    "condition": "Knight-move L-shape with 3-sticker bar on Front.",
    "group": "Knight Move",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_14",
    "title": "OLL 14: Anti-Gun",
    "explanation": "Knight Move • 10 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' F R U R' F' R F U' F'",
    "condition": "Mirror knight-move shape with 3-sticker bar on Front.",
    "group": "Knight Move",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_15",
    "title": "OLL 15: Squeegee",
    "explanation": "Knight Move • 10 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "l' U' l L' U' L U l' U l",
    "condition": "Knight-move shape with no 3-sticker bar; left wide trigger.",
    "group": "Knight Move",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_16",
    "title": "OLL 16: Anti-Squeegee",
    "explanation": "Knight Move • 10 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U r' R U R' U' r U' r'",
    "condition": "Mirror knight-move shape with no 3-sticker bar; right wide trigger.",
    "group": "Knight Move",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_17",
    "title": "OLL 17: Slash",
    "explanation": "Dot • 11 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "F R' F' R2 r' U R U' R' U' M'",
    "condition": "0 edges, 2 diagonal corners oriented forming a diagonal slash across top.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_18",
    "title": "OLL 18: Crown",
    "explanation": "Dot • 13 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U R' U R U2 r2 U' R U' R' U2 r",
    "condition": "0 edges, 2 adjacent corners oriented at Back; 3-sticker bar on Front.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_19",
    "title": "OLL 19: Bunny",
    "explanation": "Dot • 12 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "r' R U R U R' U' M' R' F R F'",
    "condition": "0 edges, 2 adjacent corners oriented at Back; front corners point Left and Right.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_20",
    "title": "OLL 20: Checkered (X)",
    "explanation": "Dot • 11 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "r U R' U' M2 U R U' R' U' M'",
    "condition": "0 edges, all 4 corners oriented forming a symmetric X pattern.",
    "group": "Dot",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_21",
    "title": "OLL 21: H (Double Headlights)",
    "explanation": "OCLL (Cross) • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U2 R' U' R U R' U' R U' R'",
    "condition": "Cross solved, 0 corners oriented; headlights on Front and Back. Fast 2-gen R/U version.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_22",
    "title": "OLL 22: Pi (Wheel)",
    "explanation": "OCLL (Cross) • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U2 R2 U' R2 U' R2 U2 R",
    "condition": "Cross solved, 0 corners oriented; headlights on Left, two stickers pointing Front and Back on Right.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_23",
    "title": "OLL 23: Headlights (U)",
    "explanation": "OCLL (Cross) • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R2 D R' U2 R D' R' U2 R'",
    "condition": "Cross solved, 2 adjacent corners oriented at Back; headlights face Front.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_24",
    "title": "OLL 24: Chameleon (T)",
    "explanation": "OCLL (Cross) • 8 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U R' U' r' F R F'",
    "condition": "Cross solved, 2 adjacent corners oriented on Right; Left corners face Front and Back.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_25",
    "title": "OLL 25: Bowtie (L)",
    "explanation": "OCLL (Cross) • 8 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "F' r U R' U' r' F R",
    "condition": "Cross solved, 2 diagonal corners oriented; hold with unoriented Front-Left sticker facing Front.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_26",
    "title": "OLL 26: Anti-Sune",
    "explanation": "OCLL (Cross) • 7 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U2 R' U' R U' R'",
    "condition": "Cross solved, 1 corner oriented (Back-Right); Front-Right corner yellow sticker faces Right.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_27",
    "title": "OLL 27: Sune",
    "explanation": "OCLL (Cross) • 7 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U R U2 R'",
    "condition": "Cross solved, 1 corner oriented (Front-Left); Front-Right corner yellow sticker faces Front.",
    "group": "OCLL (Cross)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_28",
    "title": "OLL 28: Stealth (Arrow)",
    "explanation": "All Corners Oriented • 10 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U R' U' r' R U R U' R'",
    "condition": "All 4 corners oriented; 2 adjacent edges unoriented at Front and Right.",
    "group": "All Corners Oriented",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_29",
    "title": "OLL 29: Spotted Chameleon",
    "explanation": "Awkward • 13 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U' R U' R' F' U' F R U R'",
    "condition": "Awkward shape with 2 adjacent edges + 2 corners oriented; headlights on Back.",
    "group": "Awkward",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_30",
    "title": "OLL 30: Anti-Spotted Chameleon",
    "explanation": "Awkward • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F R' F R2 U' R' U' R U R' F2",
    "condition": "Mirror awkward shape with headlights on Back.",
    "group": "Awkward",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_31",
    "title": "OLL 31: Couch",
    "explanation": "P-Shape • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' U' F U R U' R' F' R",
    "condition": "P-shape on Right with 2-sticker bar on Front; no 3-sticker bar.",
    "group": "P-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_32",
    "title": "OLL 32: Anti-Couch",
    "explanation": "P-Shape • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "L U F' U' L' U L F L'",
    "condition": "Mirror P-shape on Left with 2-sticker bar on Front; no 3-sticker bar.",
    "group": "P-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_33",
    "title": "OLL 33: Key (T1)",
    "explanation": "T-Shape • 8 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U' R' F R F'",
    "condition": "T-shape pointing Right; 2-sticker bars on Front and Back (sexy + sledgehammer).",
    "group": "T-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_34",
    "title": "OLL 34: City (C1)",
    "explanation": "C-Shape • 11 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R2 U' R' F R U R U' F'",
    "condition": "C-shape opening Forward; headlights on Back, single stickers on Left and Right.",
    "group": "C-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_35",
    "title": "OLL 35: Fish Salad",
    "explanation": "Fish • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U2 R2 F R F' R U2 R'",
    "condition": "Fish shape with 2 diagonal corners + 2 adjacent edges oriented; 2-sticker blocks on Back and Right.",
    "group": "Fish",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_36",
    "title": "OLL 36: Sea-Mew (W1)",
    "explanation": "W-Shape • 12 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "L' U' L U' L' U L U L F' L' F",
    "condition": "W-shape stair pattern opening to Front-Right; left-hand trigger + sledge.",
    "group": "W-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_37",
    "title": "OLL 37: Mounted Fish",
    "explanation": "Fish • 8 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F R' F' R U R U' R'",
    "condition": "Fish shape with 2x2-like corner diagonal; ultra-fast sledge + reverse sexy.",
    "group": "Fish",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_38",
    "title": "OLL 38: Mario (W2)",
    "explanation": "W-Shape • 12 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U R U' R' U' R' F R F'",
    "condition": "Mirror W-shape stair pattern opening to Front-Left; right-hand trigger + sledge.",
    "group": "W-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_39",
    "title": "OLL 39: Fung",
    "explanation": "Big Lightning • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "L F' L' U' L U F U' L'",
    "condition": "Large lightning bolt with 3-sticker bar on Front; left-hand F' trigger.",
    "group": "Big Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_40",
    "title": "OLL 40: Anti-Fung",
    "explanation": "Big Lightning • 9 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' F R U R' U' F' U R",
    "condition": "Mirror large lightning bolt with 3-sticker bar on Front; right-hand F trigger.",
    "group": "Big Lightning",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_41",
    "title": "OLL 41: Dalmatian",
    "explanation": "Awkward • 13 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R U R' U R U2 R' F R U R' U' F'",
    "condition": "Awkward shape with headlights on Back; Sune followed directly by F (R U R' U') F'.",
    "group": "Awkward",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_42",
    "title": "OLL 42: Anti-Dalmatian",
    "explanation": "Awkward • 13 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' U' R U' R' U2 R F R U R' U' F'",
    "condition": "Mirror awkward shape with headlights on Front; Back-Sune + F (R U R' U') F'.",
    "group": "Awkward",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_43",
    "title": "OLL 43: Anti-P",
    "explanation": "P-Shape • 6 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "f' L' U' L U f",
    "condition": "P-shape with a 3-sticker yellow bar on Right; 6-move wide f' trigger.",
    "group": "P-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_44",
    "title": "OLL 44: P",
    "explanation": "P-Shape • 6 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "f R U R' U' f'",
    "condition": "P-shape with a 3-sticker yellow bar on Left; 6-move wide f trigger.",
    "group": "P-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_45",
    "title": "OLL 45: Suit Up (T2)",
    "explanation": "T-Shape • 6 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F R U R' U' F'",
    "condition": "T-shape pointing Right with a 3-sticker yellow bar on Left; classic F R U R' U' F'.",
    "group": "T-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_46",
    "title": "OLL 46: Seein' Headlights (C2)",
    "explanation": "C-Shape • 8 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' U' R' F R F' U R",
    "condition": "C-shape opening Right with a 3-sticker yellow bar on Left.",
    "group": "C-Shape",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_47",
    "title": "OLL 47: Anti-Breakneck",
    "explanation": "Small L • 10 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F' L' U' L U L' U' L U F",
    "condition": "Small L (2 adjacent edges, 0 corners); 2-sticker headlights on Right, double left sexy.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_48",
    "title": "OLL 48: Breakneck",
    "explanation": "Small L • 10 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "F R U R' U' R U R' U' F'",
    "condition": "Small L (2 adjacent edges, 0 corners); headlights on Left, double right sexy.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_49",
    "title": "OLL 49: Right Back Squeezy",
    "explanation": "Small L • 9 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U' r2 U r2 U r2 U' r",
    "condition": "Small L with 3-sticker bar on Left and headlights on Right; fast r/U trigger.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_50",
    "title": "OLL 50: Right Front Squeezy",
    "explanation": "Small L • 9 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r' U r2 U' r2 U' r2 U r'",
    "condition": "Mirror Small L with 3-sticker bar on Left; inverse r/U trigger.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_51",
    "title": "OLL 51: Bottlecap",
    "explanation": "Line (I-Shape) • 10 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "f R U R' U' R U R' U' f'",
    "condition": "Horizontal line (0 corners); headlights on Right, 2-sticker bars on Front and Back.",
    "group": "Line (I-Shape)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_52",
    "title": "OLL 52: Rice Cooker",
    "explanation": "Line (I-Shape) • 10 moves — orients the entire top face yellow in 1 look using B-turn while preserving F2L.",
    "algorithm": "R U R' U R U' B U' B' R'",
    "condition": "Vertical line (0 corners); 3-sticker bar on Left, single stickers on Front and Back.",
    "group": "Line (I-Shape)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_53",
    "title": "OLL 53: Frying Pan",
    "explanation": "Small L • 11 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "l' U2 L U L' U' L U L' U l",
    "condition": "Small L with 3-sticker bar on Front and headlights on Back; left wide 2-gen.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_54",
    "title": "OLL 54: Anti-Frying Pan",
    "explanation": "Small L • 11 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r U2 R' U' R U R' U' R U' r'",
    "condition": "Mirror Small L with 3-sticker bar on Back and headlights on Front; right wide 2-gen.",
    "group": "Small L",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_55",
    "title": "OLL 55: Highway",
    "explanation": "Line (I-Shape) • 15 moves — orients the entire top face yellow in 1 look while preserving F2L.",
    "algorithm": "R' F R U R U' R2 F' R2 U' R' U R U R'",
    "condition": "Vertical line (0 corners) with 3-sticker bars on BOTH Left and Right.",
    "group": "Line (I-Shape)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_56",
    "title": "OLL 56: Streetlights",
    "explanation": "Line (I-Shape) • 14 moves — orients the entire top face yellow in 1 look using wide turns while preserving F2L.",
    "algorithm": "r' U' r U' R' U R U' R' U R r' U r",
    "condition": "Horizontal line (0 corners) with headlights on BOTH Left and Right.",
    "group": "Line (I-Shape)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-oll_57",
    "title": "OLL 57: Mummy (H-Shape)",
    "explanation": "All Corners Oriented • 9 moves — orients the entire top face yellow in 1 look using wide turns + M-slice while preserving F2L.",
    "algorithm": "R U R' U' M' U R U' r'",
    "condition": "All 4 corners oriented; 2 opposite edges unoriented at Front and Back.",
    "group": "All Corners Oriented",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  }
];

export const FULL_CFOP_PLL_LESSONS: Lesson[] = [
  {
    "id": "cfop-pll_aa",
    "title": "Aa Perm",
    "explanation": "Corner Swap • 11 moves (balanced x rotation) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "x R' U R' D2 R U' R' D2 R2 x'",
    "condition": "2x2 solved block at Front-Left; headlights on Back. Cycles 3 corners clockwise.",
    "group": "Corner Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ab",
    "title": "Ab Perm",
    "explanation": "Corner Swap • 11 moves (balanced x rotation) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "x R2 D2 R U R' D2 R U' R x'",
    "condition": "2x2 solved block at Front-Left; headlights on Right. Cycles 3 corners counter-clockwise.",
    "group": "Corner Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_e",
    "title": "E Perm",
    "explanation": "Corner Swap • 18 moves (balanced x rotation) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    "condition": "No headlights or blocks; edges solved. Swaps Front-Left with Back-Left and Front-Right with Back-Right corners.",
    "group": "Corner Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ua",
    "title": "Ua Perm",
    "explanation": "Edges Only • 11 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U' R U R U R U' R' U' R2",
    "condition": "All 4 corners solved, solid 3-sticker bar at Back; remaining 3 edges cycle counter-clockwise (F -> R -> L).",
    "group": "Edges Only",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ub",
    "title": "Ub Perm",
    "explanation": "Edges Only • 11 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R2 U R U R' U' R' U' R' U R'",
    "condition": "All 4 corners solved, solid 3-sticker bar at Back; remaining 3 edges cycle clockwise (F -> L -> R).",
    "group": "Edges Only",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_h",
    "title": "H Perm",
    "explanation": "Edges Only • 7 moves (M-slice) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "M2 U M2 U2 M2 U M2",
    "condition": "All 4 corners solved (headlights on all 4 sides); opposite edges swap (F <-> B and L <-> R).",
    "group": "Edges Only",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_z",
    "title": "Z Perm",
    "explanation": "Edges Only • 9 moves (M-slice) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "M' U M2 U M2 U M' U2 M2",
    "condition": "All 4 corners solved (headlights on all 4 sides); adjacent edges swap in pairs.",
    "group": "Edges Only",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_t",
    "title": "T Perm",
    "explanation": "Adjacent Swap • 14 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U R' U' R' F R2 U' R' U' R U R' F'",
    "condition": "Headlights on Left with 2x1 blocks on Front-Left and Back-Right. Swaps Right corners and L/R edges.",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_f",
    "title": "F Perm",
    "explanation": "Adjacent Swap • 18 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
    "condition": "Single solid 3-sticker bar on Left and NO other 2x1 blocks. Setup + modified T-Perm.",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ja",
    "title": "Ja Perm",
    "explanation": "Adjacent Swap • 12 moves (balanced x rotation, wide r) — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "x R2 F R F' R U2 r' U r U2 x'",
    "condition": "Solid 3-sticker bar on Left; 2x1 blocks sit on the LEFT side of Front, Right, and Back faces.",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_jb",
    "title": "Jb Perm",
    "explanation": "Adjacent Swap • 13 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U R' F' R U R' U' R' F R2 U' R'",
    "condition": "Solid 3-sticker bar on Left; 2x1 blocks sit on the RIGHT side of Front, Right, and Back faces.",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ra",
    "title": "Ra Perm",
    "explanation": "Adjacent Swap • 15 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U' R' U' R U R D R' U' R D' R' U2 R'",
    "condition": "Headlights on Left with a single 2x1 block at Front-Left (adjacent to headlights).",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_rb",
    "title": "Rb Perm",
    "explanation": "Adjacent Swap • 13 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R' U2 R U2 R' F R U R' U' R' F' R2",
    "condition": "Headlights on Front with a single 2x1 block at Left-Front (mirror of Ra Perm).",
    "group": "Adjacent Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_y",
    "title": "Y Perm",
    "explanation": "Diagonal Swap • 17 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    "condition": "No headlights; two 2x1 blocks forming an open corner at Front-Left and Right-Back.",
    "group": "Diagonal Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_v",
    "title": "V Perm",
    "explanation": "Diagonal Swap • 16 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2",
    "condition": "No headlights; single 2x2 solved block at Front-Left with diagonal corners swapped.",
    "group": "Diagonal Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_na",
    "title": "Na Perm",
    "explanation": "Diagonal Swap • 21 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    "condition": "No headlights; 2x1 blocks on the RIGHT side of all 4 faces. Setup + Jb Perm.",
    "group": "Diagonal Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_nb",
    "title": "Nb Perm",
    "explanation": "Diagonal Swap • 17 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R' U R U' R' F' U' F R U R' F R' F' R U' R",
    "condition": "No headlights; 2x1 blocks on the LEFT side of all 4 faces (mirror of Na Perm).",
    "group": "Diagonal Swap",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_ga",
    "title": "Ga Perm",
    "explanation": "G Perms • 15 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R2 U R' U R' U' R U' R2 U' D R' U R D'",
    "condition": "Headlights on Left; single 2x1 block sits at Front-Right.",
    "group": "G Perms",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_gb",
    "title": "Gb Perm",
    "explanation": "G Perms • 15 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R' U' R U D' R2 U R' U R U' R U' R2 D",
    "condition": "Headlights on Left; single 2x1 block sits at Right-Back.",
    "group": "G Perms",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_gc",
    "title": "Gc Perm",
    "explanation": "G Perms • 15 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R2 U' R U' R U R' U R2 U D' R U' R' D",
    "condition": "Headlights on Left; single 2x1 block sits at Back-Right.",
    "group": "G Perms",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  },
  {
    "id": "cfop-pll_gd",
    "title": "Gd Perm",
    "explanation": "G Perms • 15 moves — permutes the last layer in 1 look to finish the cube.",
    "algorithm": "R U R' U' D R2 U' R U' R' U R' U R2 D'",
    "condition": "Headlights on Left; single 2x1 block sits at Right-Front.",
    "group": "G Perms",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top"
  }
];
