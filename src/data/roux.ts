import type { Lesson, SolvePhase } from './academy';

export interface RouxRoadmapStep {
  order: number;
  phaseRef: string;
  title: string;
  priorityTag: string;
  why: string;
  recommendedOrder: string;
}

export interface RouxLseSubphase {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

export const ROUX_MASTERY_ROADMAP: RouxRoadmapStep[] = [
  {
    "order": 1,
    "phaseRef": "phase_1_first_block",
    "title": "Blockbuilding: First & Second Block (FB + SB)",
    "priorityTag": "Master First",
    "why": "Roux skips the cross and builds two 1x2x3 blocks on the Left and Right sides, leaving the M-slice and U-layer completely free for ergonomic turning.",
    "recommendedOrder": "Build a 1x2x2 square + 1x1x2 pair on the Left (FB) using any moves -> then build the Right block (SB) using only R, r, U, and M moves with zero cube rotations."
  },
  {
    "order": 2,
    "phaseRef": "phase_4_lse",
    "title": "LSE — Last Six Edges (4a EO → 4b UL/UR → 4c EP)",
    "priorityTag": "Master Second",
    "why": "Completely intuitive and solved using only M and U moves. Mastering LSE early gives you lightning-fast, pause-free finishes.",
    "recommendedOrder": "Orient all 6 edges first (4a) -> insert UL and UR edges on top (4b) -> cycle the last 4 M-slice edges to finish (4c)."
  },
  {
    "order": 3,
    "phaseRef": "phase_3_cmll",
    "title": "2-Look CMLL (Bridge to Full CMLL)",
    "priorityTag": "Master Third",
    "why": "Before memorizing all 42 CMLLs, you can solve top corners in 2 looks using 7 OCLL corner-orientation cases + Jb-Perm (adjacent) and Y-Perm (diagonal).",
    "recommendedOrder": "Orient corners with the 7 cross-OLL triggers (Sune, Anti-Sune, H, Pi, U, T, L), then permute corners with O1 (Jb) or O2 (Y)."
  },
  {
    "order": 4,
    "phaseRef": "phase_3_cmll",
    "title": "Full 1-Look CMLL (42 Algorithms)",
    "priorityTag": "Master Fourth",
    "why": "Solves all 4 top-layer corners in one look without caring about the M-slice or U-edges—enabling much shorter, faster algorithms than CFOP COLL.",
    "recommendedOrder": "Learn by set size and ease: O (2) → H (4) → T (6) → U (6) → L (6) → Pi (6) → Sune (6) → Anti-Sune (6)."
  }
];

export const ROUX_MASTER_PHASES: SolvePhase[] = [
  {
    "phase": "Phase 1: First Block (Left 1×2×3)",
    "orientationLabel": "Yellow on top • Orange on Left",
    "cubeOrientation": "yellow-top",
    "explanation": "Anchor the White-Orange DL edge with F2 D' L2, slot the Back-Left pair (U L U' L'), and finish the Front-Left pair (U' L' U L) to lock in a complete 1x2x3 First Block on the Left.",
    "tipTitle": "Left 1×2×3 Block",
    "tipText": "Ignore the DF and DB cross edges—Roux only needs the 5 pieces around the Left center for Phase 1.",
    "moves": "F2 D' L2 U L U' L' U' L' U L"
  },
  {
    "phase": "Phase 2: Second Block (Right 1×2×3)",
    "orientationLabel": "Yellow on top • Pure <R, r, U> Moves",
    "cubeOrientation": "yellow-top",
    "explanation": "Using only R, r, and U moves so the Left block stays untouched, drop the DR edge (r' U2 r), insert the Back-Right pair (U' R' U R), and finish the Front-Right pair (U R U' R').",
    "tipTitle": "Zero Rotations",
    "tipText": "Notice zero cube rotations—wide r turns and R/U moves keep the entire First Block completely safe.",
    "moves": "r' U2 r U' R' U R U R U' R'"
  },
  {
    "phase": "Phase 3: 1-Look CMLL (T1 — Left-Facing Sledge)",
    "orientationLabel": "Yellow on top • Both Blocks Intact",
    "cubeOrientation": "yellow-top",
    "explanation": "Recognize the T-Chameleon corner pattern and execute CMLL T1 (R U R' U' R' F R F') to orient and permute all 4 top corners in 8 moves while leaving both 1x2x3 blocks intact.",
    "tipTitle": "Ignore M-Slice",
    "tipText": "Do not worry about the M-slice or top edges during CMLL—focus strictly on the 4 top corners.",
    "moves": "R U R' U' R' F R F'"
  },
  {
    "phase": "Phase 4: LSE (4a EO → 4b UL/UR → 4c EP)",
    "orientationLabel": "Yellow on top • Pure <M, U> Finish",
    "cubeOrientation": "yellow-top",
    "explanation": "4a EO: Fix the 4 bad edges with M' U M'. 4b UL/UR: Lift and align the UL & UR edges cleanly with U M2 U'. 4c EP: Swap the final 4 M-slice edges with M2 U2 M2 U2 to solve the cube!",
    "tipTitle": "Pure <M, U> Finish",
    "tipText": "All 3 LSE substeps use ONLY M and U moves—making Roux's finish one of the fastest in speedcubing.",
    "moves": "M' U M' U M2 U' M2 U2 M2 U2"
  }
];

export const ROUX_MASTER_ALGORITHM: string = ROUX_MASTER_PHASES.map((p) => p.moves).join(' ');

export const ROUX_FB_LESSONS: Lesson[] = [
  {
    "id": "roux-fb_dl_edge_base",
    "title": "DL Edge Anchor Drop",
    "explanation": "First Block • 3 moves — builds the Left 1×2×3 block around the Orange center with Yellow on top.",
    "algorithm": "F2 D' L2",
    "condition": "Position the Down-Left (White-Orange) edge into the bottom-left anchor to start your First Block base.",
    "group": "First Block",
    "setup": "FB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Orange Left"
  },
  {
    "id": "roux-fb_fl_pair_insert",
    "title": "Front-Left Pair Insertion",
    "explanation": "First Block • 4 moves — builds the Left 1×2×3 block around the Orange center with Yellow on top.",
    "algorithm": "U' L' U L",
    "condition": "Paired DFL corner and FL edge sit in the top layer ready to slot into the Front-Left of your First Block.",
    "group": "First Block",
    "setup": "FB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Orange Left"
  },
  {
    "id": "roux-fb_bl_pair_insert",
    "title": "Back-Left Pair Insertion",
    "explanation": "First Block • 4 moves — builds the Left 1×2×3 block around the Orange center with Yellow on top.",
    "algorithm": "U L U' L'",
    "condition": "Paired DBL corner and BL edge sit in the top layer ready to slot into the Back-Left of your First Block.",
    "group": "First Block",
    "setup": "FB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Orange Left"
  },
  {
    "id": "roux-fb_slice_pair_up",
    "title": "Wide-Move Square Builder",
    "explanation": "First Block • 4 moves — builds the Left 1×2×3 block around the Orange center with Yellow on top.",
    "algorithm": "U' r' F r",
    "condition": "Use wide r/F moves freely during FB to pair and attach a corner-edge pair directly onto the Left center.",
    "group": "First Block",
    "setup": "FB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Orange Left"
  }
];

export const ROUX_SB_LESSONS: Lesson[] = [
  {
    "id": "roux-sb_dr_edge_m_drop",
    "title": "DR Edge via M-Slice",
    "explanation": "Second Block • 6 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "M' U2 M R' U' R",
    "condition": "Use M-slice freedom to extract and drop the Down-Right (White-Red) edge into place without touching FB.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  },
  {
    "id": "roux-sb_fr_pair_basic",
    "title": "Front-Right Pair (Basic Insert)",
    "explanation": "Second Block • 4 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "U R U' R'",
    "condition": "DFR corner and FR edge are paired in the top layer; insert cleanly into Front-Right with R/U moves.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  },
  {
    "id": "roux-sb_br_pair_basic",
    "title": "Back-Right Pair (Basic Insert)",
    "explanation": "Second Block • 4 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "U' R' U R",
    "condition": "DBR corner and BR edge are paired in the top layer; insert cleanly into Back-Right without rotating.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  },
  {
    "id": "roux-sb_fr_wide_insert",
    "title": "Front-Right Wide Insert (r/U)",
    "explanation": "Second Block • 4 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "U' r U' r'",
    "condition": "Use wide r turns when the Front-Right pair is oriented for a rotationless side-entry insert.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  },
  {
    "id": "roux-sb_br_wide_insert",
    "title": "Back-Right Wide Insert (r/U)",
    "explanation": "Second Block • 4 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "U r' U r",
    "condition": "Use wide r' turns to slot the Back-Right pair smoothly while preserving the entire First Block.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  },
  {
    "id": "roux-sb_last_pair_flip",
    "title": "SB Last Pair (Wide Flip & Insert)",
    "explanation": "Second Block • 7 moves (<R, r, U, M>) — solves the Right 1×2×3 slot while keeping FB 100% intact.",
    "algorithm": "r U' r' U2 R U R'",
    "condition": "Flip a misoriented Right-side pair using wide r turns and finish with a 3-move R U R' insert.",
    "group": "Second Block",
    "setup": "SB",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • FB Intact"
  }
];

export const ROUX_CMLL_LESSONS: Lesson[] = [
  {
    "id": "roux-cmll_o_adj",
    "title": "O1: Adjacent Swap",
    "explanation": "CMLL O (Oriented) • 13 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U R' F' R U R' U' R' F R2 U' R'",
    "condition": "All 4 top corners face Yellow up; matching corner headlights sit on the Left. Swaps the 2 Right corners.",
    "group": "O",
    "setup": "O (Oriented)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_o_diag",
    "title": "O2: Diagonal Swap",
    "explanation": "CMLL O (Oriented) • 17 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    "condition": "All 4 top corners face Yellow up; no matching headlights on any side. Swaps diagonal corners.",
    "group": "O",
    "setup": "O (Oriented)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_h_cols",
    "title": "H1: Columns",
    "explanation": "CMLL H (Double Headlights) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U' R U R' U' R U' R'",
    "condition": "Yellow headlights on Front and Back; top stickers form matching Left and Right columns.",
    "group": "H",
    "setup": "H (Double Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_h_rows",
    "title": "H2: Rows",
    "explanation": "CMLL H (Double Headlights) • 14 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U R' U' R U R' U' R U R' U' F'",
    "condition": "Yellow headlights on Front and Back; top stickers form matching Front and Back rows (side bars on Left and Right).",
    "group": "H",
    "setup": "H (Double Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_h_col_r",
    "title": "H3: Column / Front Bar",
    "explanation": "CMLL H (Double Headlights) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R2 F R F' U2 R' F R F'",
    "condition": "Yellow headlights on Left and Right; matching color bar sits on the Front top row and Back side.",
    "group": "H",
    "setup": "H (Double Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_h_row_f",
    "title": "H4: Row / Back Bar",
    "explanation": "CMLL H (Double Headlights) • 11 moves — solves all 4 top corners in 1 look using wide r while preserving FB & SB.",
    "algorithm": "r U' r2 D' r U' r' D r2 U r'",
    "condition": "Yellow headlights on Front and Back; matching color bar sits on the Back top row, opposite colors on Front top.",
    "group": "H",
    "setup": "H (Double Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_rbar",
    "title": "Pi1: Right Bar",
    "explanation": "CMLL Pi (Wheel) • 10 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U R' U' R U R' U' F'",
    "condition": "Yellow headlights on Left; Right top column has matching colors while Left top stickers are opposite.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_bsl",
    "title": "Pi2: Back Slash",
    "explanation": "CMLL Pi (Wheel) • 12 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R' F' R U2 R U' R' U R U2 R'",
    "condition": "Yellow headlights on Back; matching diagonal slash runs from UBR to UFL on top.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_x",
    "title": "Pi3: X-Check",
    "explanation": "CMLL Pi (Wheel) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R' F R U F U' R U R' U' F'",
    "condition": "Yellow headlights on Front; top stickers form an X-checkerboard with a matching bar on Back side.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_fsl",
    "title": "Pi4: Forward Slash",
    "explanation": "CMLL Pi (Wheel) • 12 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U' R U R' U2 R' F R F'",
    "condition": "Yellow headlights on Left; matching diagonal slash runs from UBR to UFL on top.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_cols",
    "title": "Pi5: Rows / Columns",
    "explanation": "CMLL Pi (Wheel) • 11 moves — solves all 4 top corners in 1 look using wide r while preserving FB & SB.",
    "algorithm": "r U' r2 D' r U r' D r2 U r'",
    "condition": "Yellow headlights on Front; matching color bars sit on both the Back top row and Front top row.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_pi_lbar",
    "title": "Pi6: Front Bar",
    "explanation": "CMLL Pi (Wheel) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R' U' R' F R F' R U' R' U2 R",
    "condition": "Yellow headlights on Front; matching color bar on Front top row and opposite color bar on Back side.",
    "group": "Pi",
    "setup": "Pi (Wheel)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_fbar",
    "title": "U1: Forward Slash",
    "explanation": "CMLL U (Headlights) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R2 D R' U2 R D' R' U2 R'",
    "condition": "Yellow headlights on Front, Back corners Yellow-up; Back-Left/Front-Right share opposite colors.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_bbar",
    "title": "U2: Back Slash",
    "explanation": "CMLL U (Headlights) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R2 D' R U2 R' D R U2 R",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; inverse commutator of U1.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_f2b",
    "title": "U3: Front Row",
    "explanation": "CMLL U (Headlights) • 13 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R' U' R U' R' U2 R2 U R' U R U2 R'",
    "condition": "Yellow headlights on Back, Front corners Yellow-up with a matching color bar on the Front side.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_rows",
    "title": "U4: Opposite Rows",
    "explanation": "CMLL U (Headlights) • 13 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U' R' U R U R' U R U' R' F'",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; Front side stickers are opposite colors.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_x",
    "title": "U5: Left Bar (Fast 6-Move)",
    "explanation": "CMLL U (Headlights) • 6 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U R' U' F'",
    "condition": "Yellow headlights on Left, Right corners Yellow-up; matching color bar on Left top column, opposite colors on Right side.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_u_cols",
    "title": "U6: Double Bars / Columns",
    "explanation": "CMLL U (Headlights) • 10 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R2 D R' U R D' R2 U' F'",
    "condition": "Yellow headlights on Left, Right corners Yellow-up; matching color bars on BOTH Left top column and Right side.",
    "group": "U",
    "setup": "U (Headlights)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_lbar",
    "title": "T1: Left-Facing Sledge",
    "explanation": "CMLL T (Chameleon) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U R' U' R' F R F'",
    "condition": "Right corners Yellow-up, Left corners point Front/Back; adjacent colors on Left top, opposite on Right side.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_rbar",
    "title": "T2: Right-Facing Sledge",
    "explanation": "CMLL T (Chameleon) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "L' U' L U L F' L' F",
    "condition": "Left corners Yellow-up, Right corners point Front/Back; left-hand mirror of T1.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_rows",
    "title": "T3: Double Bars / Rows",
    "explanation": "CMLL T (Chameleon) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R' F R2 U' R' U' R U R' F2",
    "condition": "Front corners Yellow-up, Back corners point Left/Right; matching bars on Back top row and Front side.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_fbar",
    "title": "T4: Front & Back Side Bars",
    "explanation": "CMLL T (Chameleon) • 9 moves — solves all 4 top corners in 1 look using wide r while preserving FB & SB.",
    "algorithm": "r' U r U2 R2 F R F' R",
    "condition": "Front corners Yellow-up, Back corners point Left/Right; matching color bars on BOTH Front and Back sides.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_bbar",
    "title": "T5: Front Top Bar",
    "explanation": "CMLL T (Chameleon) • 13 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U R' U' R U' R' U' R U R' F'",
    "condition": "Back corners Yellow-up, Front corners point Left/Right; matching bar on Front top row, opposite colors on Front/Back sides.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_t_cols",
    "title": "T6: Front Side Bar",
    "explanation": "CMLL T (Chameleon) • 11 moves — solves all 4 top corners in 1 look using wide r while preserving FB & SB.",
    "algorithm": "r2 D' r U r' D r2 U' r' U' r",
    "condition": "Back corners Yellow-up, Front corners point Left/Right; matching color bar on Front side, adjacent colors on Front top.",
    "group": "T",
    "setup": "T (Chameleon)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_best",
    "title": "L1: Best / Pure (2-Gen)",
    "explanation": "CMLL L (Bowtie) • 15 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U' R U R' U' R U R' U' R U' R'",
    "condition": "UBL and UFR Yellow-up; Front-Left yellow faces Left, Back-Right yellow faces Back. Pure R/U trigger.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_mir",
    "title": "L2: Mirror (Sledge)",
    "explanation": "CMLL L (Bowtie) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R2 F R F' R U2 R'",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; opposite side colors on Front and Right.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_fcom",
    "title": "L3: Front Commutator",
    "explanation": "CMLL L (Bowtie) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R D R' U2 R D' R2",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; matching diagonal top colors on UFL and UBR.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_bcom",
    "title": "L4: Back Commutator (Wide)",
    "explanation": "CMLL L (Bowtie) • 8 moves — solves all 4 top corners in 1 look using wide r while preserving FB & SB.",
    "algorithm": "F R' F' r U R U' r'",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; matching side colors on Front-Right and UFL-top.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_diag",
    "title": "L5: Diagonal (Fast 9-Move)",
    "explanation": "CMLL L (Bowtie) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R U' R' U' R U R' F'",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; opposite colors on UFL-top and UBR-top.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_l_side",
    "title": "L6: Side Commutator",
    "explanation": "CMLL L (Bowtie) • 9 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R' U2 R' D' R U2 R' D R2",
    "condition": "UBR and UFL Yellow-up; UFR yellow faces Right, UBL yellow faces Back; matching diagonal top colors on UFR and UBL.",
    "group": "L",
    "setup": "L (Bowtie)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_lbar",
    "title": "S1: Classic Sune",
    "explanation": "CMLL S (Sune) • 7 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U R' U R U2 R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UFR-top and UFL-Front (opposite on UBL-top and UBR-top).",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_x",
    "title": "S2: Left Sledge Sune",
    "explanation": "CMLL S (Sune) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "L' U2 L U2 L F' L' F",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UFL-Front and UFR-Right.",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_fsl",
    "title": "S3: Forward Slash",
    "explanation": "CMLL S (Sune) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F R' F' R U2 R U2 R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UFL-Front and UBR-Back.",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_bsl",
    "title": "S4: Back Slash",
    "explanation": "CMLL S (Sune) • 15 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U R' U' R' F R F' R U R' U R U2 R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UBL-top and UFR-Right.",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_cols",
    "title": "S5: Columns",
    "explanation": "CMLL S (Sune) • 11 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U R' U R' F R F' R U2 R'",
    "condition": "UBR Yellow-up, UBL yellow faces Back; matching colors on UFR-Front and UFR-top pair via sledge-Sune.",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_s_rows",
    "title": "S6: Niklas (7-Move)",
    "explanation": "CMLL S (Sune) • 7 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U' L' U R' U' L",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UBL-top and UFR-Right with opposite UBR-top.",
    "group": "S",
    "setup": "S (Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_rbar",
    "title": "AS1: Classic Anti-Sune",
    "explanation": "CMLL AS (Anti-Sune) • 7 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U' R U' R'",
    "condition": "UBR Yellow-up, UFR yellow faces Right; classic 7-move Anti-Sune corner solve.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_x",
    "title": "AS2: Right Sledge Anti-Sune",
    "explanation": "CMLL AS (Anti-Sune) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U2 R' F R F'",
    "condition": "UFR Yellow-up, UFL yellow faces Front; fast 8-move R/U + sledgehammer trigger.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_bsl",
    "title": "AS3: Back Slash",
    "explanation": "CMLL AS (Anti-Sune) • 8 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "F' L F L' U2 L' U2 L",
    "condition": "UFR Yellow-up, UFL yellow faces Front; left-hand mirror of S3 Forward Slash.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_fsl",
    "title": "AS4: Forward Slash",
    "explanation": "CMLL AS (Anti-Sune) • 15 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R U2 R' U' R U' R' F R' F' R U R U' R'",
    "condition": "UFL Yellow-up, UFR yellow faces Right; Anti-Sune flowing directly into OLL 37 Mounted Fish.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_cols",
    "title": "AS5: Columns",
    "explanation": "CMLL AS (Anti-Sune) • 12 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "R' U' R U' R' U R' F R F' U R",
    "condition": "UFL Yellow-up, UFR yellow faces Right; back-sune + sledgehammer combination.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  },
  {
    "id": "roux-cmll_as_rows",
    "title": "AS6: Left Niklas (7-Move)",
    "explanation": "CMLL AS (Anti-Sune) • 7 moves — solves all 4 top corners in 1 look while preserving FB & SB.",
    "algorithm": "L' U R U' L U R'",
    "condition": "UFR Yellow-up, UFL yellow faces Front; mirror 7-move Niklas corner cycle.",
    "group": "AS",
    "setup": "AS (Anti-Sune)",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Blocks Intact"
  }
];

export const ROUX_LSE_SUBPHASES: RouxLseSubphase[] = [
  {
    "id": "lse_4a_eo",
    "title": "4a: Edge Orientation (EO — 6 Cases)",
    "description": "Orient all 6 edges so every top/bottom sticker on the M-slice and U-layer is Yellow or White.",
    "lessons": [
      {
        "id": "roux-lse_eo_arrow",
        "title": "Arrow (3 Top + 1 Bottom Bad)",
        "explanation": "4a: EO • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U M' U' M' U M'",
        "condition": "4 bad edges forming an Arrow: 3 on top (UB, UL, UF) and 1 on bottom (DB). Core Roux EO trigger.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_eo_2adj",
        "title": "2 Adjacent Bad (Top)",
        "explanation": "4a: EO • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U M' U2 M' U M'",
        "condition": "2 adjacent bad edges on top (UB and UL). Converts into Arrow and finishes EO cleanly.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_eo_2opp",
        "title": "2 Opposite Bad (Top)",
        "explanation": "4a: EO • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U M U' M' U' M",
        "condition": "2 opposite bad edges on top (UB and UF). Fast 7-move M/U orientation sequence.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_eo_4top",
        "title": "4 Bad Edges (All on Top)",
        "explanation": "4a: EO • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U2 M' U2 M' U M'",
        "condition": "All 4 top edges (UB, UL, UR, UF) are flipped while DF and DB are oriented.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_eo_2top_2bot",
        "title": "4 Bad Edges (2 Top + 2 Bottom)",
        "explanation": "4a: EO • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U2 M' U2 M U' M",
        "condition": "UL and UR are flipped on top while BOTH DF and DB are flipped on bottom.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_eo_6bad",
        "title": "6 Bad Edges (All 6 Flipped)",
        "explanation": "4a: EO • 9 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "R U' r' U' M' U r U r'",
        "condition": "All 6 LSE edges are misoriented. Fast 9-move wide-r + M' Roux shortcut.",
        "group": "4a: EO",
        "setup": "4a: EO",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      }
    ]
  },
  {
    "id": "lse_4b_ulur",
    "title": "4b: UL & UR Edges (4 Cases)",
    "description": "Solve the Upper-Left (Yellow-Orange) and Upper-Right (Yellow-Red) edges while keeping all 6 edges oriented.",
    "lessons": [
      {
        "id": "roux-lse_ulur_bot_opp",
        "title": "Both UL & UR on Bottom (DF & DB)",
        "explanation": "4b: UL/UR • 4 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "U M2 U' M2",
        "condition": "UL sits at DF and UR sits at DB. Bring both to the top layer with M2 and align cleanly.",
        "group": "4b: UL/UR",
        "setup": "4b: UL/UR",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ulur_1top_1bot",
        "title": "1 Solved on Top + 1 on Bottom",
        "explanation": "4b: UL/UR • 5 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "U M' U2 M U'",
        "condition": "UL is already in place at UL while UR sits at DF. Insert UR in 5 moves.",
        "group": "4b: UL/UR",
        "setup": "4b: UL/UR",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ulur_swapped",
        "title": "UL & UR Swapped Across Top",
        "explanation": "4b: UL/UR • 3 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M2 U2 M2",
        "condition": "UL and UR sit opposite each other on top in swapped slots. Drop, U2, and lift.",
        "group": "4b: UL/UR",
        "setup": "4b: UL/UR",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ulur_split_m",
        "title": "1 at Front-Top (UF) + 1 at Back-Bottom (DB)",
        "explanation": "4b: UL/UR • 7 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U2 M U M2 U' M2",
        "condition": "UL sits at UF and UR sits at DB. Pair both into the bottom M-slice and lift together.",
        "group": "4b: UL/UR",
        "setup": "4b: UL/UR",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      }
    ]
  },
  {
    "id": "lse_4c_ep",
    "title": "4c: Edge Permutation — Last 4 Edges (4 Cases)",
    "description": "Permute the final 4 M-slice edges (UF, UB, DF, DB) using only M and U2 moves to complete the cube.",
    "lessons": [
      {
        "id": "roux-lse_ep_3cycle_fwd",
        "title": "4c: 3-Edge Cycle (Forward)",
        "explanation": "4c: EP • 4 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "U2 M' U2 M",
        "condition": "DB edge is solved; UF, UB, and DF cycle forward along the M-slice.",
        "group": "4c: EP",
        "setup": "4c: EP",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ep_3cycle_bwd",
        "title": "4c: 3-Edge Cycle (Backward)",
        "explanation": "4c: EP • 4 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "U2 M U2 M'",
        "condition": "DF edge is solved; UF, UB, and DB cycle backward along the M-slice.",
        "group": "4c: EP",
        "setup": "4c: EP",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ep_double_swap",
        "title": "4c: Horizontal Opposite Swap",
        "explanation": "4c: EP • 4 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M2 U2 M2 U2",
        "condition": "UF swaps with UB on top AND DF swaps with DB on bottom.",
        "group": "4c: EP",
        "setup": "4c: EP",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      },
      {
        "id": "roux-lse_ep_dots",
        "title": "4c: Vertical Dots Swap",
        "explanation": "4c: EP • 5 moves — pure M/U manipulation keeping FB, SB, and top corners solved.",
        "algorithm": "M' U2 M2 U2 M'",
        "condition": "UF swaps vertically with DF AND UB swaps vertically with DB (checkerboard dots).",
        "group": "4c: EP",
        "setup": "4c: EP",
        "cubeOrientation": "yellow-top",
        "orientation": "Yellow on top • <M, U>"
      }
    ]
  }
];

export const ROUX_LSE_LESSONS: Lesson[] = ROUX_LSE_SUBPHASES.flatMap((sp) => sp.lessons);
