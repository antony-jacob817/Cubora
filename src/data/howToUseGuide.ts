import type { DevicePlatform } from '@/hooks/useDeviceProfile';

export type GuideTabId =
  | 'navigation'
  | 'timer'
  | 'scanner'
  | 'solver'
  | 'multiplayer'
  | 'community';

export type GuideMode = 'welcome' | 'guide';
export type GuideDeviceView = 'touch' | 'desktop';
export type GuideDeviceOverride = 'auto' | GuideDeviceView;

export interface OpenGuideEventDetail {
  tab?: GuideTabId;
  mode?: GuideMode;
}

export const OPEN_GUIDE_EVENT = 'cubora:open-guide';

export function openHowToUseGuide(detail?: OpenGuideEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<OpenGuideEventDetail>(OPEN_GUIDE_EVENT, { detail }));
}

export function getGuideSeenStorageKey(userId?: string | null): string {
  return `cubora_guide_seen_${userId || 'guest'}`;
}

export function getGuideTabForPath(pathname: string): GuideTabId {
  const path = (pathname || '').toLowerCase();
  if (path.startsWith('/practice')) return 'timer';
  if (path.startsWith('/scanner') || path.startsWith('/correction')) return 'scanner';
  if (path.startsWith('/solver')) return 'solver';
  if (path.startsWith('/multiplayer')) return 'multiplayer';
  if (path.startsWith('/community')) return 'community';
  return 'navigation';
}

export interface GuideCardItem {
  title: string;
  body: string;
  badge?: string;
}

export interface GuideSection {
  id: GuideTabId;
  label: string;
  shortLabel: string;
  headline: string;
  subtitle: string;
  cards: Record<GuideDeviceView, GuideCardItem[]>;
  sharedCards?: GuideCardItem[];
}

export const CAMERA_PERMISSION_TIPS: Record<DevicePlatform, { title: string; tip: string }> = {
  ios: {
    title: 'iOS Camera Permission',
    tip: 'Safari: tap the AA / page icon in the address bar -> Website Settings -> Camera -> Allow, then refresh.'
  },
  android: {
    title: 'Android Camera Permission',
    tip: 'Chrome: tap the lock / tune icon next to the URL -> Permissions -> Camera -> Allow, then reload.'
  },
  desktop: {
    title: 'Desktop Camera Permission',
    tip: 'Click the camera / site-info icon in your browser address bar, set Camera to Allow, and retry scanning.'
  }
};

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'navigation',
    label: 'Navigation',
    shortLabel: 'Nav',
    headline: 'Move Across Cubora',
    subtitle: 'Jump seamlessly between all 9 speedcubing modules on any screen size.',
    cards: {
      touch: [
        {
          title: 'Corner Radial Menu',
          badge: 'Corner Button',
          body: 'Tap the round corner button to open or close the menu. Drag or flick it horizontally to dock bottom-left or bottom-right.'
        },
        {
          title: 'Spin & Select Routes',
          body: 'Spin or drag the wheel across the 9 modules. Tap the focal or adjacent wedges to navigate, tap dimmed outer wedges to step 1 slot, or tap the backdrop to close.'
        },
        {
          title: 'Auto-Hide During Solves',
          body: 'The corner radial button automatically hides while you are inspecting or actively solving in Practice or Multiplayer so you never mis-tap it.'
        }
      ],
      desktop: [
        {
          title: 'Expandable Sidebar',
          badge: 'Sidebar',
          body: 'Hover over the left Sidebar to expand route labels and switch between Dashboard, Scanner, Learn, Practice, AI Coach, Multiplayer, Analytics, Community, and Settings.'
        },
        {
          title: 'Top Header Controls',
          body: 'Use the top header for Notifications, Help (?), Light/Dark theme switching, and your Profile menu.'
        },
        {
          title: 'Keyboard-First Workflow',
          body: 'Open any page with a click and keep your hands on the keyboard during timed sessions—Spacebar is reserved for the timer in Practice and Multiplayer.'
        }
      ]
    }
  },
  {
    id: 'timer',
    label: 'Timer',
    shortLabel: 'Timer',
    headline: 'Precision Practice Timer',
    subtitle: 'WCA-compliant inspection timing, phase splits, and clean session tracking in Practice.',
    cards: {
      touch: [
        {
          title: 'Start & Inspection (Touch Pad)',
          badge: '550ms / 300ms',
          body: 'With WCA Inspection ON, touch & hold the timer pad for 550ms to begin the 15s countdown (audio cues at 8s/12s, +2 at 15s, DNF at 17s), then hold 300ms until READY and release. With Inspection OFF, hold 300ms and release.'
        },
        {
          title: 'Stop & Phase Splits',
          body: 'Tap anywhere on the timer pad to stop the solve. When Phase Tracking is ON, each tap logs the current split and advances until the final phase stops the clock.'
        }
      ],
      desktop: [
        {
          title: 'Spacebar Only (Mouse Disabled)',
          badge: '550ms / 300ms',
          body: 'Mouse clicks on the timer area are intentionally disabled on desktop. With WCA Inspection ON, hold Spacebar 550ms to start the 15s countdown (8s/12s cues, +2 at 15s, DNF at 17s), then hold 300ms until READY and release. With Inspection OFF, hold 300ms and release.'
        },
        {
          title: 'Stop & Phase Splits',
          body: 'Tap Spacebar to stop your solve. With Phase Tracking ON, tap Spacebar at each phase boundary to capture splits automatically.'
        }
      ]
    },
    sharedCards: [
      {
        title: 'Timer Toolbar Controls',
        body: 'Toggle Voice Alerts, Manual Entry, or Phase Tracking right from the timer stage, switch methods (CFOP, Simplified CFOP, Roux, ZZ, Beginner), step Prev/Next/New scrambles with preview, and mark post-solve +2 or DNF.'
      }
    ]
  },
  {
    id: 'scanner',
    label: 'Scanner',
    shortLabel: 'Scan',
    headline: 'Cube Scanner & Color Calibration',
    subtitle: 'Capture all 6 faces accurately and fix glare before generating a 3D solution.',
    cards: {
      touch: [
        {
          title: 'Capture Order & Lighting',
          badge: '6 Faces',
          body: 'Hold the cube in bright, even lighting without harsh glare. Scan in order: F (Green, White top) -> R (Red) -> B (Blue) -> L (Orange) -> U (White) -> D (Yellow). Switch cameras or redo the previous face anytime.'
        },
        {
          title: 'Calibrate Colors',
          body: 'Center stickers are locked. Tap a swatch in the W Y G B R O brush bar, then tap any mismatched sticker until all 6 colors show 9/9 before tapping Commit Configurations.'
        }
      ],
      desktop: [
        {
          title: 'Capture Order & Lighting',
          badge: '6 Faces',
          body: 'Position your cube in front of the webcam under even lighting without glare. Follow the exact order: F (Green, White top) -> R (Red) -> B (Blue) -> L (Orange) -> U (White) -> D (Yellow). Redo any face or switch cameras anytime.'
        },
        {
          title: 'Calibrate Colors',
          body: 'Center stickers stay locked. Select a color in the W Y G B R O brush bar and click mismatched stickers until every color hits 9/9, then click Commit Configurations.'
        }
      ]
    }
  },
  {
    id: 'solver',
    label: '3D Solver',
    shortLabel: 'Solver',
    headline: 'Interactive 3D Solution Playback',
    subtitle: 'Step through every optimal move clearly in 3D Solver.',
    cards: {
      touch: [
        {
          title: 'Playback Controls',
          body: 'Use Play/Pause, Prev/Next move buttons, and the Speed slider in the playback bar to learn every sequence at your own pace.'
        },
        {
          title: 'Orbit View (Locked Moves)',
          body: 'Drag with one finger to orbit 360 degrees around the cube. Zoom, pan, and manual layer twisting are locked during playback to keep animations accurate. Tap <- Calibration to adjust stickers.'
        }
      ],
      desktop: [
        {
          title: 'Playback Controls',
          body: 'Use Play/Pause, Prev/Next move buttons, and the Speed control to inspect transitions move by move.'
        },
        {
          title: 'Orbit View (Locked Moves)',
          body: 'Click and drag to orbit 360 degrees. Zoom, pan, and manual layer twisting are intentionally locked during solver playback so animations remain accurate. Click <- Calibration to fix any sticker.'
        }
      ]
    }
  },
  {
    id: 'multiplayer',
    label: 'Multiplayer',
    shortLabel: 'Arena',
    headline: 'Real-Time Multiplayer Arena',
    subtitle: 'Head-to-head races with synchronized WCA scrambles and Elo ratings in Multiplayer.',
    cards: {
      touch: [
        {
          title: 'Ranked 1v1 & Private Rooms',
          body: 'Ranked 1v1 is Best of 3, Elo-rated, with forced 15s WCA inspection (an Elo-matched Ghost unlocks after 8s if no human is queued). Private Rooms support Bo1/Bo3/Bo5 with a 6-character code or invite link.'
        },
        {
          title: 'Touch Timer in Live Races',
          badge: '300ms Hold',
          body: 'Touch & hold the race pad for 300ms until READY, release to solve, and tap to stop. The corner radial menu auto-hides while inspecting and solving.'
        }
      ],
      desktop: [
        {
          title: 'Ranked 1v1 & Private Rooms',
          body: 'Ranked 1v1 is Best of 3, Elo-rated, with forced 15s WCA inspection (an Elo-matched Ghost unlocks after 8s if the queue is empty). Private Rooms support Bo1/Bo3/Bo5 via a 6-character code or invite URL.'
        },
        {
          title: 'Spacebar Timer in Live Races',
          badge: '300ms Hold',
          body: 'Hold Spacebar for 300ms until READY, release to solve, and tap Spacebar to stop. Mouse clicks inside the race pad are disabled on desktop.'
        }
      ]
    }
  },
  {
    id: 'community',
    label: 'Community',
    shortLabel: 'Community',
    headline: 'Community, Challenges & WCA',
    subtitle: 'Share verified solves, learn algorithms, and verify official rankings.',
    cards: {
      touch: [
        {
          title: 'Verified Feed & Daily Challenges',
          body: 'Share verified solves with phase splits and algorithms, browse PBs, and track Daily Challenges right inside Community.'
        },
        {
          title: 'WCA Verification & Safety',
          body: 'Link your WCA account in Settings for verified badges and official competition PBs. Use the Report flag on any post or comment if content breaks guidelines—submissions are also auto-screened.'
        }
      ],
      desktop: [
        {
          title: 'Verified Feed & Daily Challenges',
          body: 'Post verified solves with phase splits, share algorithms with 3D previews, filter by method or PB status, and track Daily Challenges in Community.'
        },
        {
          title: 'WCA Verification & Safety',
          body: 'Connect your WCA profile in Settings to showcase official competition PBs and your verified badge. Use the Report flag button on any post or comment that breaks guidelines—submissions are also auto-screened.'
        }
      ]
    }
  }
];

export interface WelcomeSlide {
  id: 'nav' | 'timer' | 'scan' | 'arena';
  tab: GuideTabId;
  eyebrow: string;
  title: string;
  bullets: Record<GuideDeviceView, string[]>;
}

export const WELCOME_SLIDES: WelcomeSlide[] = [
  {
    id: 'nav',
    tab: 'navigation',
    eyebrow: 'Step 1 of 4 • Navigation',
    title: 'Getting Around Cubora',
    bullets: {
      touch: [
        'Tap the round corner button to open or close navigation across all 9 modules.',
        'Drag or flick the corner button horizontally to dock it bottom-left or bottom-right.',
        'Spin the wheel and tap the focal or adjacent wedge to jump straight to any page.'
      ],
      desktop: [
        'Hover the left Sidebar to expand labels across all 9 speedcubing modules.',
        'Use the top header for Notifications, Help (?), Theme switching, and your Profile.',
        'Your keyboard stays free for Spacebar timing inside Practice and Multiplayer.'
      ]
    }
  },
  {
    id: 'timer',
    tab: 'timer',
    eyebrow: 'Step 2 of 4 • Practice Timer',
    title: 'Built for WCA Precision',
    bullets: {
      touch: [
        'Touch & hold the timer pad for 550ms to start 15s inspection (when ON), then hold 300ms and release to start.',
        'Tap the pad to stop (or record splits when Phase Tracking is ON).',
        'Switch methods, toggle Voice Alerts or Manual Entry, and apply +2 / DNF right after each solve.'
      ],
      desktop: [
        'Spacebar only (mouse clicks on the timer area are disabled): hold 550ms for 15s inspection (when ON), then hold 300ms until READY and release.',
        'Tap Spacebar to stop (or log phase splits when Phase Tracking is ON).',
        'Audio cues fire at 8s & 12s, with auto +2 at 15s and DNF at 17s.'
      ]
    }
  },
  {
    id: 'scan',
    tab: 'scanner',
    eyebrow: 'Step 3 of 4 • Scan & 3D Solve',
    title: 'From Real Cube to Optimal Solution',
    bullets: {
      touch: [
        'Scan faces under even lighting in order: F -> R -> B -> L -> U -> D (White top, Green front).',
        'Fix any glare in Color Calibration until every color hits 9/9 (centers stay locked).',
        'In 3D Solver, drag to orbit 360° and use Play/Pause, Prev/Next, and Speed (layer twisting/zoom stay locked).'
      ],
      desktop: [
        'Hold your cube in even lighting and scan faces in order: F -> R -> B -> L -> U -> D.',
        'In Color Calibration, pick a W Y G B R O swatch and click stickers until all 6 colors read 9/9.',
        'In 3D Solver, drag to orbit 360° with Play/Pause, Prev/Next, and Speed controls (zoom/pan/twisting locked).'
      ]
    }
  },
  {
    id: 'arena',
    tab: 'multiplayer',
    eyebrow: 'Step 4 of 4 • Compete & Connect',
    title: 'Race Live & Share Progress',
    bullets: {
      touch: [
        'Jump into Ranked 1v1 (Bo3, forced 15s inspection, Ghost fallback after 8s) or Private Rooms (Bo1/Bo3/Bo5).',
        'The corner radial button hides automatically while inspecting or solving.',
        'Link WCA in Settings for verified badges & PBs, and tap ? anytime to reopen this guide.'
      ],
      desktop: [
        'Compete in Ranked 1v1 (Bo3, Elo-rated, forced 15s inspection) or invite friends via Private Rooms (Bo1/Bo3/Bo5).',
        'Share verified solves and algorithms in Community; use the Report flag if anything breaks guidelines.',
        'Connect WCA in Settings for verified badges & PBs, and click ? anytime for help.'
      ]
    }
  }
];
