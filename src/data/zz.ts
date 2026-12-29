import type { Lesson, SolvePhase } from './academy';

export interface ZzEoRecognitionRule {
  reference: string;
  goodEdgeCheck: string;
  flipRule: string;
}

export interface ZzRoadmapStep {
  order: number;
  phaseRef: string;
  title: string;
  priorityTag: string;
  why: string;
  recommendedOrder: string;
}

export const ZZ_EO_RECOGNITION_RULE: ZzEoRecognitionRule = {
  "reference": "Hold Yellow on Top (U), White on Bottom (D), Green on Front (F), Blue on Back (B).",
  "goodEdgeCheck": "Look at the U/D sticker of edges in the U/D layers (or the F/B sticker for E-slice edges). An edge is GOOD if that sticker is Yellow/White, OR if it is Green/Blue on an edge that has no Yellow/White.",
  "flipRule": "U, D, R, L, F2, and B2 moves ALWAYS preserve Edge Orientation. Only quarter turns of F (F/F') or B (B/B') flip the 4 edges on that face."
};

export const ZZ_MASTERY_ROADMAP: ZzRoadmapStep[] = [
  {
    "order": 1,
    "phaseRef": "phase_1_eoline",
    "title": "EOline (Edge Orientation + DF/DB Line)",
    "priorityTag": "Master First",
    "why": "Orienting all 12 edges during inspection is ZZ's superpower—it permanently removes cube rotations and guarantees a solved Yellow Cross after F2L.",
    "recommendedOrder": "Practice pure EO first (count 2, 4, 6, or 8 bad edges, group 4 onto F or B, flip with a quarter turn) -> then add DF and DB line placement."
  },
  {
    "order": 2,
    "phaseRef": "phase_2_zzf2l",
    "title": "Rotationless ZZF2L (Pure <R, U, L>)",
    "priorityTag": "Master Second",
    "why": "Because every edge is already oriented, both 1x2x3 side blocks solve using ONLY R, U, and L moves—zero F, B, D moves and zero cube rotations.",
    "recommendedOrder": "Build the Left 1x2x3 block first (DL edge + BL/FL pairs) -> then finish the Right 1x2x3 block with pure R/U ergonomics."
  },
  {
    "order": 3,
    "phaseRef": "phase_3_ll",
    "title": "2-Look Bridge: OCLL (7) + PLL (21)",
    "priorityTag": "Master Third",
    "why": "Because EOline always lands you on a solved Yellow Cross, you skip edge-OLL completely and start with 7 easy OCLL triggers + PLL.",
    "recommendedOrder": "Drill the 7 Cross-OLLs (Sune, Anti-Sune, H, Pi, U, T, L) paired with your existing PLLs before adding full COLL."
  },
  {
    "order": 4,
    "phaseRef": "phase_3_ll",
    "title": "Full COLL (40 Cases) + EPLL (4 Cases)",
    "priorityTag": "Master Fourth",
    "why": "COLL solves corner orientation and corner permutation simultaneously while keeping the Yellow Cross intact, guaranteeing a blazing-fast 4-case EPLL (Ua, Ub, H, Z) or EPLL skip.",
    "recommendedOrder": "Learn H (4) -> T (6) -> U (6) -> L (6) -> Pi (6) first; Sune (6) and Anti-Sune (6) are optional for last (and form the foundation for ZBLL)."
  }
];

export const ZZ_MASTER_PHASES: SolvePhase[] = [
  {
    "phase": "Phase 1: EOline (Orient All 12 Edges + DF/DB Line)",
    "orientationLabel": "Yellow on top • Green on Front",
    "cubeOrientation": "yellow-top",
    "explanation": "All 8 bad edges are cleared in 5 moves: flip the Front 4 (F), shift line edges into place (R' U'), flip the Back 4 (B), and align the DF/DB line with D2. Every edge on the cube is now oriented!",
    "tipTitle": "Zero Bad Edges",
    "tipText": "Once EOline is done, you never need F, B, D moves or cube rotations for the entire First Two Layers.",
    "moves": "F R' U' B D2"
  },
  {
    "phase": "Phase 2: Rotationless ZZF2L (Pure <R, U, L>)",
    "orientationLabel": "Yellow on top • Pure <R, U, L> Moves Only",
    "cubeOrientation": "yellow-top",
    "explanation": "Build the Left 1x2x3 block (L2 for DL, U L U' L' for BL, U' L' U L for FL), then build the Right 1x2x3 block (R2 for DR, U' R' U R for BR, U R U' R' for FR). Notice the Yellow Cross is automatically solved when F2L finishes!",
    "tipTitle": "Pure <R, U, L>",
    "tipText": "Zero cube rotations and zero F/B/D moves—pure <R, U, L> turning keeps your Yellow Cross pre-solved.",
    "moves": "L2 U L U' L' U' L' U L R2 U' R' U R U R U' R'"
  },
  {
    "phase": "Phase 3: Last Layer (COLL T3 → EPLL Ua)",
    "orientationLabel": "Yellow on top • Yellow Cross Preserved",
    "cubeOrientation": "yellow-top",
    "explanation": "With the Yellow Cross already formed, execute COLL T3 (r U R' U' r' F R F') to solve all 4 top corners without flipping any edges, then finish the last 3 edges with Ua-Perm (R U' R U R U R U' R' U' R2)!",
    "tipTitle": "Cross Preserved",
    "tipText": "COLL always preserves the Yellow Cross, guaranteeing one of just 4 fast EPLL cases (or an EPLL skip).",
    "moves": "r U R' U' r' F R F' R U' R U R U R U' R' U' R2"
  }
];

export const ZZ_MASTER_ALGORITHM: string = ZZ_MASTER_PHASES.map((p) => p.moves).join(' ');

export const ZZ_EOLINE_LESSONS: Lesson[] = [
  {
    "id": "zz-eoline_4bad_front",
    "title": "4 Bad Edges on Front (1-Move EO)",
    "explanation": "EOline • 1 move — orients bad edges with F/B quarter turns while keeping Yellow on top and Green on Front.",
    "algorithm": "F",
    "condition": "All 4 bad edges (UF, FR, DF, FL) sit on the Front face. One quarter turn F orients all 4 instantly.",
    "group": "EOline",
    "setup": "EOline",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Green Front"
  },
  {
    "id": "zz-eoline_4bad_back",
    "title": "4 Bad Edges on Back (1-Move EO)",
    "explanation": "EOline • 1 move — orients bad edges with F/B quarter turns while keeping Yellow on top and Green on Front.",
    "algorithm": "B",
    "condition": "All 4 bad edges (UB, BR, DB, BL) sit on the Back face. One quarter turn B orients all 4 instantly.",
    "group": "EOline",
    "setup": "EOline",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Green Front"
  },
  {
    "id": "zz-eoline_2bad_setup",
    "title": "2 Bad Edges Conversion (2 → 4 → 0)",
    "explanation": "EOline • 4 moves — orients bad edges with F/B quarter turns while keeping Yellow on top and Green on Front.",
    "algorithm": "F U' R' F",
    "condition": "2 bad edges (UL, FL): put 1 bad edge on F, turn F to create 4 bad edges (3 new + 1 remaining), move the 4th onto F with U' R', then flip all 4 with F.",
    "group": "EOline",
    "setup": "EOline",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Green Front"
  },
  {
    "id": "zz-eoline_eo_plus_dfdb",
    "title": "Full EO + DF/DB Line Placement",
    "explanation": "EOline • 5 moves — orients bad edges with F/B quarter turns while keeping Yellow on top and Green on Front.",
    "algorithm": "F R' U' B D2",
    "condition": "8 bad edges split across Front and Back. Flip Front 4 (F), shift line edges with R' U', flip Back 4 (B), and align DF/DB with D2.",
    "group": "EOline",
    "setup": "EOline",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Green Front"
  }
];

export const ZZ_F2L_LESSONS: Lesson[] = [
  {
    "id": "zz-zzf2l_dl_anchor",
    "title": "Left Block: DL Edge Line-Up",
    "explanation": "ZZF2L (Left Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U' L2 U L2",
    "condition": "Pre-oriented White-Orange (DL) edge sits in the top layer; drop it directly into DL using pure <L, U> moves.",
    "group": "Left Block",
    "setup": "Left Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_fl_pair",
    "title": "Left Block: Front-Left Pair Insert",
    "explanation": "ZZF2L (Left Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U' L' U L",
    "condition": "Paired DFL corner and pre-oriented FL edge sit on top; slot into Front-Left with zero rotations.",
    "group": "Left Block",
    "setup": "Left Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_bl_pair",
    "title": "Left Block: Back-Left Pair Insert",
    "explanation": "ZZF2L (Left Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U L U' L'",
    "condition": "Paired DBL corner and pre-oriented BL edge sit on top; slot into Back-Left with pure <L, U>.",
    "group": "Left Block",
    "setup": "Left Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_fl_white_up",
    "title": "Left Block: White-Up Pair & Insert",
    "explanation": "ZZF2L (Left Block) • 7 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "L' U2 L U L' U' L",
    "condition": "DFL corner has White facing UP while its pre-oriented edge sits at UL; pair and insert with pure <L, U>.",
    "group": "Left Block",
    "setup": "Left Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_dr_anchor",
    "title": "Right Block: DR Edge Line-Up",
    "explanation": "ZZF2L (Right Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U R2 U' R2",
    "condition": "Pre-oriented White-Red (DR) edge sits in the top layer; drop it directly into DR using pure <R, U> moves.",
    "group": "Right Block",
    "setup": "Right Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_fr_pair",
    "title": "Right Block: Front-Right Pair Insert",
    "explanation": "ZZF2L (Right Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U R U' R'",
    "condition": "Paired DFR corner and pre-oriented FR edge sit on top; slot into Front-Right with pure <R, U>.",
    "group": "Right Block",
    "setup": "Right Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_br_pair",
    "title": "Right Block: Back-Right Pair Insert",
    "explanation": "ZZF2L (Right Block) • 4 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "U' R' U R",
    "condition": "Paired DBR corner and pre-oriented BR edge sit on top; slot into Back-Right with pure <R, U>.",
    "group": "Right Block",
    "setup": "Right Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  },
  {
    "id": "zz-zzf2l_fr_white_up",
    "title": "Right Block: White-Up Pair & Insert",
    "explanation": "ZZF2L (Right Block) • 7 moves — pure <R, U, L> insert preserving EOline and keeping 0 bad edges.",
    "algorithm": "R U2 R' U' R U R'",
    "condition": "DFR corner has White facing UP while its pre-oriented edge sits at UR; pair and insert with pure <R, U>.",
    "group": "Right Block",
    "setup": "Right Block",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • <R, U, L>"
  }
];

export const ZZ_COLL_LESSONS: Lesson[] = [
  {
    "id": "zz-coll_h_1",
    "title": "H1: Columns (2-Gen)",
    "explanation": "COLL H • 11 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R' U' R U R' U' R U' R'",
    "condition": "Yellow headlights on Front and Back; matching color columns on Left and Right top.",
    "group": "H",
    "setup": "H Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_h_2",
    "title": "H2: Rows (Triple Sexy)",
    "explanation": "COLL H • 14 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "F R U R' U' R U R' U' R U R' U' F'",
    "condition": "Yellow headlights on Front and Back; matching color bars on Front top, Back top, Left side, and Right side.",
    "group": "H",
    "setup": "H Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_h_3",
    "title": "H3: Front Bar",
    "explanation": "COLL H • 11 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U R' U R U L' U R' U' L",
    "condition": "Yellow headlights on Left and Right; matching color bar on Front top and Back side.",
    "group": "H",
    "setup": "H Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_h_4",
    "title": "H4: Back Bar",
    "explanation": "COLL H • 14 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "F R U' R' U R U2 R' U' R U R' U' F'",
    "condition": "Yellow headlights on Front and Back; matching color bar on Front top, opposite colors on Back top.",
    "group": "H",
    "setup": "H Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_1",
    "title": "Pi1: Columns (2-Gen)",
    "explanation": "COLL Pi • 9 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R2 U' R2 U' R2 U2 R",
    "condition": "Yellow headlights on Left; matching color bar on Left top column and opposite colors on Right top.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_2",
    "title": "Pi2: Forward Slash",
    "explanation": "COLL Pi • 12 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' F2 R U2 R U2 R' F2 U' R U' R'",
    "condition": "Yellow headlights on Front; matching color bar on Back top row and opposite colors on Front top.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_3",
    "title": "Pi3: Back Slash",
    "explanation": "COLL Pi • 14 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' U' F' R U R' U' R' F R2 U2 R' U2 R",
    "condition": "Yellow headlights on Left; diagonal slash across UBR-UFL with adjacent colors on Right side.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_4",
    "title": "Pi4: Rows",
    "explanation": "COLL Pi • 15 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U R' U' R' F R2 U R' U' R U R' U' F'",
    "condition": "Yellow headlights on Left; matching color bar on Right top column and opposite colors on Left top.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_5",
    "title": "Pi5: Left Bar (R/U/L)",
    "explanation": "COLL Pi • 11 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "L' U R U' L U' R' U' R U' R'",
    "condition": "Yellow headlights on Front; matching color bars on BOTH Back top and Front top rows.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_pi_6",
    "title": "Pi6: Right Bar",
    "explanation": "COLL Pi • 14 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U D' R U R' D R2 U' R' U' R2 U2 R",
    "condition": "Yellow headlights on Right; matching color bar on Left side and X-checkerboard pattern on top.",
    "group": "Pi",
    "setup": "Pi Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_1",
    "title": "U1: Columns (2-Gen)",
    "explanation": "COLL U • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' U' R U' R' U2 R2 U R' U R U2 R'",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; matching color bar on Front side.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_2",
    "title": "U2: Rows (Double Bars)",
    "explanation": "COLL U • 19 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' F R U' R' U' R U R' F' R U R' U' R' F R F' R",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; matching bars on BOTH Back top row and Front side.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_3",
    "title": "U3: Forward Bar (Commutator)",
    "explanation": "COLL U • 9 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R2 D R' U2 R D' R' U2 R'",
    "condition": "Yellow headlights on Front, Back corners Yellow-up; opposite colors on UFL-top and UBR-Back.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_4",
    "title": "U4: Back Bar (Commutator)",
    "explanation": "COLL U • 9 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R2 D' R U2 R' D R U2 R",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; inverse 9-move commutator of U3.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_5",
    "title": "U5: Forward Slash",
    "explanation": "COLL U • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "F R U' R' U R U R' U R U' R' F'",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; opposite colors on Front side and adjacent on Back top.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_u_6",
    "title": "U6: Back Slash",
    "explanation": "COLL U • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' U2 R F U' R' U' R U F'",
    "condition": "Yellow headlights on Back, Front corners Yellow-up; matching bar on Back top row, opposite colors on Front side.",
    "group": "U",
    "setup": "U Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_1",
    "title": "T1: Columns (2-Gen)",
    "explanation": "COLL T • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R' U' R U' R2 U2 R U R' U R",
    "condition": "Front corners Yellow-up, Back corners point Left/Right; matching bars on Front side and Back top.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_2",
    "title": "T2: Rows (R/U/L)",
    "explanation": "COLL T • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' U R U2 R' L' U R U' L",
    "condition": "Back corners Yellow-up, Front corners point Left/Right; opposite colors on Front top, matching bar on Front side.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_3",
    "title": "T3: Left Bar (Wide)",
    "explanation": "COLL T • 8 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "r U R' U' r' F R F'",
    "condition": "Right corners Yellow-up, Left corners point Front/Back; fast 8-move wide-r Chameleon trigger.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_4",
    "title": "T4: Right Bar (Wide Mirror)",
    "explanation": "COLL T • 8 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "l' U' L U l F' L' F",
    "condition": "Left corners Yellow-up, Right corners point Front/Back; left-hand mirror of T3.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_5",
    "title": "T5: Front Bar (Wide Commutator)",
    "explanation": "COLL T • 11 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "R' U R2 D r' U2 r D' R2 U' R",
    "condition": "Front corners Yellow-up, Back corners point Left/Right; matching color bars on BOTH Front and Back sides.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_t_6",
    "title": "T6: Back Bar",
    "explanation": "COLL T • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "F R U R' U' R U' R' U' R U R' F'",
    "condition": "Back corners Yellow-up, Front corners point Left/Right; matching bar on Front top row, opposite colors on Back side.",
    "group": "T",
    "setup": "T Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_1",
    "title": "L1: Pure (2-Gen)",
    "explanation": "COLL L • 15 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R' U' R U R' U' R U R' U' R U' R'",
    "condition": "UBL and UFR Yellow-up; Front-Left yellow faces Left, Back-Right yellow faces Back. Pure R/U trigger.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_2",
    "title": "L2: Mirror (Commutator)",
    "explanation": "COLL L • 9 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R' U2 R' D' R U2 R' D R2",
    "condition": "UBR and UFL Yellow-up; matching diagonal top colors on UFR and UBL.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_3",
    "title": "L3: Front Bar (Commutator)",
    "explanation": "COLL L • 9 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R D R' U2 R D' R2",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; matching diagonal top colors on UFL and UBR.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_4",
    "title": "L4: Right Bar (Wide Bowtie)",
    "explanation": "COLL L • 8 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "F' r U R' U' r' F R",
    "condition": "UBR and UFL Yellow-up; UFR yellow faces Front, UBL yellow faces Left. Fast 8-move wide-r trigger.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_5",
    "title": "L5: Left Bar (Wide Mirror)",
    "explanation": "COLL L • 8 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "F R' F' r U R U' r'",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right. Fast 8-move inverse of L4.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_l_6",
    "title": "L6: Diagonal (Wide Sledge)",
    "explanation": "COLL L • 9 moves — solves all 4 top corners in 1 look using wide turns while preserving the Yellow Cross.",
    "algorithm": "r U2 R2 F R F' R U2 r'",
    "condition": "UBL and UFR Yellow-up; UFL yellow faces Front, UBR yellow faces Right; opposite colors on UFL-top and UBR-top.",
    "group": "L",
    "setup": "L Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_1",
    "title": "S1: Classic Sune (2-Gen)",
    "explanation": "COLL Sune • 7 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U R' U R U2 R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UFR-top and UFL-Front.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_2",
    "title": "S2: Niklas (7-Move)",
    "explanation": "COLL Sune • 7 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U' L' U R' U' L",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UBL-top and UFR-Right with opposite UBR-top.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_3",
    "title": "S3: Opposite (Commutator)",
    "explanation": "COLL Sune • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U R' U R U' R D R' U' R D' R2",
    "condition": "UFL Yellow-up, UFR yellow faces Front; opposite colors on UBL-top and UFR-Right.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_4",
    "title": "S4: Forward Slash",
    "explanation": "COLL Sune • 15 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U R' F' R U R' U R U2 R' F R U' R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UBL-top and UFR-Right with adjacent UBR-top.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_5",
    "title": "S5: Back Slash (R/U/L)",
    "explanation": "COLL Sune • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "L' R U R' U' L U2 R U2 R'",
    "condition": "UFL Yellow-up, UFR yellow faces Front; matching colors on UFL-Front and UFR-Right. Pure <R, U, L>.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_s_6",
    "title": "S6: Columns (R/U/L)",
    "explanation": "COLL Sune • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "L' U2 L U2 R U' L' U L R'",
    "condition": "UBR Yellow-up, UBL yellow faces Back; fast 10-move pure <R, U, L> Sune COLL.",
    "group": "Sune",
    "setup": "Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_1",
    "title": "AS1: Classic Anti-Sune (2-Gen)",
    "explanation": "COLL Anti-Sune • 7 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R' U' R U' R'",
    "condition": "UBR Yellow-up, UFR yellow faces Right; classic 7-move Anti-Sune corner solve.",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_2",
    "title": "AS2: Left Niklas (7-Move)",
    "explanation": "COLL Anti-Sune • 7 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "L' U R U' L U R'",
    "condition": "UFR Yellow-up, UFL yellow faces Front; mirror 7-move Niklas corner cycle.",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_3",
    "title": "AS3: Opposite (Commutator)",
    "explanation": "COLL Anti-Sune • 13 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R2 D R' U R D' R' U R' U' R U' R'",
    "condition": "UFR Yellow-up, UFL yellow faces Front; inverse commutator of S3.",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_4",
    "title": "AS4: Forward Slash",
    "explanation": "COLL Anti-Sune • 15 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "L' U' L F L' U' L U' L' U2 L F' L' U L",
    "condition": "UFR Yellow-up, UFL yellow faces Front; left-hand mirror of S4 (no B moves).",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_5",
    "title": "AS5: Back Slash (R/U/L)",
    "explanation": "COLL Anti-Sune • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R U2 R' U2 L' U R U' R' L",
    "condition": "UFL Yellow-up, UFR yellow faces Right; fast 10-move pure <R, U, L> Anti-Sune COLL.",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  },
  {
    "id": "zz-coll_as_6",
    "title": "AS6: Columns (R/U/L)",
    "explanation": "COLL Anti-Sune • 10 moves — solves all 4 top corners in 1 look while preserving the Yellow Cross.",
    "algorithm": "R L' U' L U R' U2 L' U2 L",
    "condition": "UFR Yellow-up, UFL yellow faces Front; mirror of S5 using pure <R, U, L>.",
    "group": "Anti-Sune",
    "setup": "Anti-Sune Set",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Cross Intact"
  }
];

export const ZZ_EPLL_LESSONS: Lesson[] = [
  {
    "id": "zz-epll_ua",
    "title": "Ua Perm (3-Edge Counter-Clockwise)",
    "explanation": "EPLL • 11 moves — cycles the final top-layer edges to solve the cube with zero AUF drift.",
    "algorithm": "R U' R U R U R U' R' U' R2",
    "condition": "Solved 3-sticker bar at Back; remaining 3 edges cycle counter-clockwise (F → R → L).",
    "group": "EPLL",
    "setup": "EPLL",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Corners Solved"
  },
  {
    "id": "zz-epll_ub",
    "title": "Ub Perm (3-Edge Clockwise)",
    "explanation": "EPLL • 11 moves — cycles the final top-layer edges to solve the cube with zero AUF drift.",
    "algorithm": "R2 U R U R' U' R' U' R' U R'",
    "condition": "Solved 3-sticker bar at Back; remaining 3 edges cycle clockwise (F → L → R).",
    "group": "EPLL",
    "setup": "EPLL",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Corners Solved"
  },
  {
    "id": "zz-epll_h",
    "title": "H Perm (Opposite Edge Swap)",
    "explanation": "EPLL • 7 moves — cycles the final top-layer edges to solve the cube with zero AUF drift.",
    "algorithm": "M2 U M2 U2 M2 U M2",
    "condition": "No solved bar; opposite edges swap across the center (F ↔ B and L ↔ R).",
    "group": "EPLL",
    "setup": "EPLL",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Corners Solved"
  },
  {
    "id": "zz-epll_z",
    "title": "Z Perm (Adjacent Edge Swap)",
    "explanation": "EPLL • 10 moves — cycles the final top-layer edges to solve the cube with zero AUF drift.",
    "algorithm": "M' U M2 U M2 U M' U2 M2 U'",
    "condition": "No solved bar; adjacent edges swap in pairs (F ↔ L and R ↔ B) with zero AUF drift.",
    "group": "EPLL",
    "setup": "EPLL",
    "cubeOrientation": "yellow-top",
    "orientation": "Yellow on top • Corners Solved"
  }
];
