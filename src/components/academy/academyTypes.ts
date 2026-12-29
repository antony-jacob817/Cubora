import {
  BEGINNER_7_PHASES,
  SIMPLIFIED_CFOP_F2L_TROUBLESHOOTING,
  getOrientationBadge,
  subCaseToLesson,
  type Course,
  type Lesson
} from '@/data/academy';

export interface AcademyFilterOption {
  key: string;
  label: string;
  count: number;
}

export interface AcademyPhaseModel {
  id: string;
  phaseNumber: number;
  shortLabel: string;
  title: string;
  goal: string;
  orientationLabel: string;
  procedureSteps?: string[];
  calloutTitle?: string;
  calloutText?: string;
  lessons: Lesson[];
  filterOptions?: AcademyFilterOption[];
  showFilterPills?: boolean;
}

export interface AcademyCourseMeta {
  pills: string[];
  flowChips: string[];
  exampleMovesLabel?: string;
}

export function getCourseMeta(course: Course): AcademyCourseMeta {
  switch (course.id) {
    case 'beginner':
      return {
        pills: ['Fundamentals', '7 Phases', '13 Core Drills'],
        flowChips: ['White Cross', '1st Layer', '2nd Layer', 'Yellow Cross', 'Edges', 'Corners', 'Orient']
      };
    case 'simplified-cfop':
      return {
        pills: ['Intermediate', '4 Phases', '33 Drills'],
        flowChips: ['Bottom Cross', 'Intuitive F2L', '2-Look OLL', '2-Look PLL']
      };
    case 'cfop':
      return {
        pills: ['Advanced', '4 Phases', '119 Algs'],
        flowChips: ['6-Move Cross', 'Rotationless F2L', '1-Look OLL', '1-Look PLL'],
        exampleMovesLabel: '46 Moves'
      };
    case 'roux':
      return {
        pills: ['Pro', '4 Phases', '42 CMLL'],
        flowChips: ['First Block', 'Second Block', '1-Look CMLL', 'LSE <M, U>'],
        exampleMovesLabel: '40 Moves'
      };
    case 'zz':
      return {
        pills: ['Expert', '3 Phases', '40 COLL'],
        flowChips: ['EOline', 'Pure <R, U, L> ZZF2L', 'COLL → EPLL'],
        exampleMovesLabel: '42 Moves'
      };
    default:
      return {
        pills: [course.badge, `${Math.max(1, course.modules.length - 1)} Modules`],
        flowChips: course.modules.slice(1, 5).map(m => m.title)
      };
  }
}

function buildFilterOptions(
  lessons: Lesson[],
  labelFor: (group: string, lesson?: Lesson) => string
): AcademyFilterOption[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const lesson of lessons) {
    const key = lesson.group || 'General';
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        label: labelFor(key, lesson),
        count: 1
      });
    }
  }
  return [
    { key: 'All', label: 'All', count: lessons.length },
    ...Array.from(counts.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      count: v.count
    }))
  ];
}

function tagLessonsGroup(lessons: Lesson[], groupKey: string, setupBadge: string): Lesson[] {
  return lessons.map(l => ({ ...l, group: groupKey, setup: setupBadge }));
}

const COLL_FULL_NAMES: Record<string, string> = {
  H: 'H — Double Headlights',
  Pi: 'Pi — Wheel',
  U: 'U — Headlights',
  T: 'T — Chameleon',
  L: 'L — Bowtie',
  Sune: 'Sune',
  'Anti-Sune': 'Anti-Sune'
};

export function buildCoursePhases(course: Course): AcademyPhaseModel[] {
  const byId = (id: string) => course.modules.find(m => m.id === id);

  if (course.id === 'beginner') {
    const shortLabels = [
      'White Cross',
      '1st Layer',
      '2nd Layer',
      'Yellow Cross',
      'Align Edges',
      'Pos Corners',
      'Orient Corners'
    ];
    return BEGINNER_7_PHASES.map((phase, idx) => ({
      id: phase.id,
      phaseNumber: phase.step_number,
      shortLabel: shortLabels[idx] || phase.name,
      title: phase.name,
      goal: phase.goal,
      orientationLabel: getOrientationBadge(phase.cubeOrientation, phase.step_number === 7),
      procedureSteps: phase.standard_procedure,
      calloutTitle: phase.filter_rule ? 'Filter Rule' : undefined,
      calloutText: phase.filter_rule,
      lessons: phase.sub_cases.map(sc => subCaseToLesson(sc, phase)),
      showFilterPills: false
    }));
  }

  if (course.id === 'simplified-cfop') {
    const cross = byId('simplified-cross-bottom')?.lessons || [];
    const f2lBasic = tagLessonsGroup(byId('simplified-f2l-basic')?.lessons || [], '2A', '2A: Basic Insertions');
    const f2lPair = tagLessonsGroup(byId('simplified-f2l-pairing')?.lessons || [], '2B', '2B: Core Pairing');
    const f2lTrap = tagLessonsGroup(byId('simplified-f2l-trapped')?.lessons || [], '2C', '2C: Trapped & Slot');
    const f2lAll = [...f2lBasic, ...f2lPair, ...f2lTrap];

    const ollEo = tagLessonsGroup(byId('simplified-2-look-oll-eo')?.lessons || [], '3A', '3A: Edge Orientation');
    const ollCo = tagLessonsGroup(byId('simplified-2-look-oll-co')?.lessons || [], '3B', '3B: Corner Orientation');
    const ollAll = [...ollEo, ...ollCo];

    const pllCp = tagLessonsGroup(byId('simplified-2-look-pll-cp')?.lessons || [], '4A', '4A: Corner Permutation');
    const pllEp = tagLessonsGroup(byId('simplified-2-look-pll-ep')?.lessons || [], '4B', '4B: Edge Permutation');
    const pllAll = [...pllCp, ...pllEp];

    return [
      {
        id: 'scfop-cross',
        phaseNumber: 1,
        shortLabel: 'Cross',
        title: 'Cross on the Bottom',
        goal: 'Form a 4-edge white cross directly on the bottom layer matching all side centers without flipping the cube.',
        orientationLabel: 'Yellow on top • White on bottom',
        lessons: cross.map(l => ({ ...l, setup: l.setup || 'Cross Trick' })),
        showFilterPills: false
      },
      {
        id: 'scfop-f2l',
        phaseNumber: 2,
        shortLabel: 'F2L',
        title: 'Intuitive F2L (First Two Layers)',
        goal: 'Pair each bottom corner with its matching middle edge in the top layer and insert both together across 14 core cases.',
        orientationLabel: 'Yellow on top • White on bottom',
        calloutTitle: 'Stuck-Piece Rule',
        calloutText: SIMPLIFIED_CFOP_F2L_TROUBLESHOOTING,
        lessons: f2lAll,
        filterOptions: buildFilterOptions(f2lAll, (g, l) => l?.setup || g),
        showFilterPills: true
      },
      {
        id: 'scfop-oll',
        phaseNumber: 3,
        shortLabel: 'OLL',
        title: '2-Look OLL (Orientation of the Last Layer)',
        goal: 'Orient the entire top yellow face in two looks: first form the yellow cross (3 cases), then orient all corners (7 cases).',
        orientationLabel: 'Yellow on top',
        lessons: ollAll,
        filterOptions: buildFilterOptions(ollAll, (g, l) => l?.setup || g),
        showFilterPills: true
      },
      {
        id: 'scfop-pll',
        phaseNumber: 4,
        shortLabel: 'PLL',
        title: '2-Look PLL (Permutation of the Last Layer)',
        goal: 'Finish the cube in two looks: solve all 4 corners first (2 cases), then cycle the remaining edges (4 cases).',
        orientationLabel: 'Yellow on top',
        lessons: pllAll,
        filterOptions: buildFilterOptions(pllAll, (g, l) => l?.setup || g),
        showFilterPills: true
      }
    ];
  }

  if (course.id === 'cfop') {
    const cross = byId('cfop-cross-advanced')?.lessons || [];
    const f2l = byId('cfop-f2l-all')?.lessons || [];
    const oll = byId('cfop-oll-all')?.lessons || [];
    const pll = byId('cfop-pll-all')?.lessons || [];

    return [
      {
        id: 'cfop-cross',
        phaseNumber: 1,
        shortLabel: 'Cross',
        title: 'Advanced Cross (8 Moves or Fewer)',
        goal: 'Plan all 4 white cross edges during inspection using relative insertions, bad-edge chains, and X-Cross preservation.',
        orientationLabel: 'Yellow on top • White on bottom',
        lessons: cross,
        showFilterPills: false
      },
      {
        id: 'cfop-f2l',
        phaseNumber: 2,
        shortLabel: 'F2L',
        title: 'Full F2L (41 Cases)',
        goal: 'All 41 canonical Front-Right F2L cases across 7 subphases — preserving the White Cross and all 3 other slots cleanly.',
        orientationLabel: 'Yellow on top • FR Slot',
        lessons: f2l,
        filterOptions: buildFilterOptions(f2l, (g, l) => l?.setup || g),
        showFilterPills: true
      },
      {
        id: 'cfop-oll',
        phaseNumber: 3,
        shortLabel: 'OLL',
        title: 'Full OLL (57 Cases)',
        goal: 'Orient all 8 top-layer pieces yellow-side up in 1 look across 15 shape families — verified for zero F2L breaks.',
        orientationLabel: 'Yellow on top',
        lessons: oll,
        filterOptions: buildFilterOptions(oll, g => g),
        showFilterPills: true
      },
      {
        id: 'cfop-pll',
        phaseNumber: 4,
        shortLabel: 'PLL',
        title: 'Full PLL (21 Cases)',
        goal: 'Permute all top-layer corners and edges in 1 look to finish the cube — rotation-balanced so Yellow stays on top.',
        orientationLabel: 'Yellow on top',
        lessons: pll,
        filterOptions: buildFilterOptions(pll, g => g),
        showFilterPills: true
      }
    ];
  }

  if (course.id === 'roux') {
    const fb = byId('roux-first-block')?.lessons || [];
    const sb = byId('roux-second-block')?.lessons || [];
    const cmll = byId('roux-cmll-all')?.lessons || [];
    const lseEo = byId('roux-lse-4a-eo')?.lessons || [];
    const lseUlUr = byId('roux-lse-4b-ulur')?.lessons || [];
    const lseEp = byId('roux-lse-4c-ep')?.lessons || [];
    const lseAll = [...lseEo, ...lseUlUr, ...lseEp];

    return [
      {
        id: 'roux-fb',
        phaseNumber: 1,
        shortLabel: 'First Block',
        title: 'First Block (Left 1×2×3)',
        goal: 'Build a 1×2×3 block on the Left side around the Orange center using unrestricted, efficient moves.',
        orientationLabel: 'Yellow on top • Orange Left',
        lessons: fb,
        showFilterPills: false
      },
      {
        id: 'roux-sb',
        phaseNumber: 2,
        shortLabel: 'Second Block',
        title: 'Second Block (Right 1×2×3)',
        goal: 'Build the Right 1×2×3 block using strictly R, r, U, and M moves so the First Block stays 100% intact.',
        orientationLabel: 'Yellow on top • FB Intact',
        lessons: sb,
        showFilterPills: false
      },
      {
        id: 'roux-cmll',
        phaseNumber: 3,
        shortLabel: 'CMLL',
        title: 'CMLL — Corners of Last Layer (42 Cases)',
        goal: 'Orient and permute all 4 top-layer corners in 1 look across 8 sets while preserving both 1×2×3 blocks.',
        orientationLabel: 'Yellow on top • Blocks Intact',
        lessons: cmll,
        filterOptions: buildFilterOptions(cmll, (g, l) =>
          l?.setup ? l.setup.replace(/^([A-Za-z]+)\s*\((.+)\)$/, '$1 — $2') : g
        ),
        showFilterPills: true
      },
      {
        id: 'roux-lse',
        phaseNumber: 4,
        shortLabel: 'LSE',
        title: 'LSE — Last Six Edges (14 Cases)',
        goal: 'Solve all 6 remaining edges in 3 intuitive substeps (EO → UL/UR → EP) using pure <M, U> moves.',
        orientationLabel: 'Yellow on top • Pure <M, U>',
        lessons: lseAll,
        filterOptions: buildFilterOptions(lseAll, g => {
          if (g === '4a: EO') return '4a: Edge Orientation';
          if (g === '4b: UL/UR') return '4b: UL & UR Edges';
          if (g === '4c: EP') return '4c: Edge Permutation';
          return g;
        }),
        showFilterPills: true
      }
    ];
  }

  if (course.id === 'zz') {
    const eoline = byId('zz-eoline-module')?.lessons || [];
    const zzf2l = byId('zz-f2l-blocks')?.lessons || [];
    const coll = byId('zz-coll-all')?.lessons || [];
    const epll = byId('zz-epll-all')?.lessons || [];
    const llAll = [...coll, ...epll];

    return [
      {
        id: 'zz-eoline',
        phaseNumber: 1,
        shortLabel: 'EOline',
        title: 'EOline (Edge Orientation + Line)',
        goal: 'Orient all 12 edges with F/B quarter turns while placing the White-Green (DF) and White-Blue (DB) bottom line.',
        orientationLabel: 'Yellow on top • Green Front',
        lessons: eoline,
        showFilterPills: false
      },
      {
        id: 'zz-f2l',
        phaseNumber: 2,
        shortLabel: 'ZZF2L',
        title: 'ZZF2L — Rotationless Side Blocks (8 Drills)',
        goal: 'Build both 1×2×3 side blocks using strictly R, U, and L moves — zero F, B, D moves and zero cube rotations.',
        orientationLabel: 'Yellow on top • Pure <R, U, L>',
        lessons: zzf2l,
        filterOptions: buildFilterOptions(zzf2l, g => g),
        showFilterPills: true
      },
      {
        id: 'zz-ll',
        phaseNumber: 3,
        shortLabel: 'Last Layer',
        title: 'Last Layer — COLL (40) + EPLL (4)',
        goal: 'Solve all 4 corners while keeping the pre-solved Yellow Cross intact, then finish with one of 4 fast edge-only EPLLs.',
        orientationLabel: 'Yellow on top • Cross Intact',
        lessons: llAll,
        filterOptions: buildFilterOptions(llAll, g => {
          if (g === 'EPLL') return 'EPLL — Edges Only';
          return COLL_FULL_NAMES[g] || g;
        }),
        showFilterPills: true
      }
    ];
  }

  return course.modules.map((mod, idx) => ({
    id: mod.id,
    phaseNumber: idx + 1,
    shortLabel: mod.title.length > 16 ? `Module ${idx + 1}` : mod.title,
    title: mod.title,
    goal: mod.description,
    orientationLabel: 'Yellow on top',
    lessons: mod.lessons,
    showFilterPills: false
  }));
}
