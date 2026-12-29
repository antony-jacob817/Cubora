import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Scan, GraduationCap, Timer,
  BrainCircuit, Users, BarChart2, MessageSquare, Settings,
  LayoutGrid, X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { clsx } from 'clsx';

type FabSide = 'right' | 'left';

interface RotaryItem {
  name: string;
  path: string;
  icon: typeof LayoutDashboard;
}

interface RouteTransitionState {
  item: RotaryItem;
  originX: number;
  originY: number;
  phase: 'init' | 'expanding' | 'fading';
}

// Exact 9-route sidebar order (do not reorder)
const ROTARY_ITEMS: RotaryItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Scanner', path: '/scanner', icon: Scan },
  { name: 'Learn', path: '/learn', icon: GraduationCap },
  { name: 'Practice', path: '/practice', icon: Timer },
  { name: 'AI Coach', path: '/coach', icon: BrainCircuit },
  { name: 'Multiplayer', path: '/multiplayer', icon: Users },
  { name: 'Analytics', path: '/analytics', icon: BarChart2 },
  { name: 'Community', path: '/community', icon: MessageSquare },
  { name: 'Settings', path: '/settings', icon: Settings }
];

const ROUTE_COUNT = ROTARY_ITEMS.length;
const STORAGE_KEY = 'cubora_fab_side';

// Balanced compact 92px ring band (36° pitch = 33.5° wedge + 2.5° clean gap)
const SLOT_STEP_DEG = 36;
const WEDGE_SPAN_DEG = 33.5;
const SLOT_OFFSETS = [-2, -1, 0, 1, 2] as const;
const R_INNER = 56;
const R_OUTER = 148;
const R_MID = 102;
const R_CONTENT = 108; // Slight outward shift for focal icon + label padding
const CR_OUTER = 12;
const CR_INNER = 9;

const FRICTION = 0.92;
const MIN_STOP_VEL = 0.08;
const TAP_TRAVEL_PX = 8;
const TAP_ANGLE_DEG = 5;
const FAB_DRAG_THRESHOLD_PX = 10;
const FLICK_VELOCITY_PX_MS = 0.35;
const EDGE_MARGIN_PX = 16;
const FAB_SIZE_PX = 48;
const OPEN_DURATION_MS = 260;
const CLOSE_DURATION_MS = 180;
const OPEN_SPIN_OFFSET_DEG = 14;
const LANDSCAPE_SCALE = 0.86;

function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number) {
  return (rad * 180) / Math.PI;
}

function polar(r: number, deg: number) {
  const rad = degToRad(deg);
  return { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
}

function shortestAngularDiff(aDeg: number, bDeg: number): number {
  let d = ((aDeg - bDeg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

function wrapRouteIndex(idx: number): number {
  return ((idx % ROUTE_COUNT) + ROUTE_COUNT) % ROUTE_COUNT;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Piecewise opacity/scale curve across focal (0°), flanking (±36°),
 * peeking stepper (±72°), and exiting (>72°) wedges.
 */
function computeWedgePresence(absOffsetDeg: number): { opacity: number; scale: number } {
  if (absOffsetDeg <= SLOT_STEP_DEG) {
    const t = absOffsetDeg / SLOT_STEP_DEG;
    return {
      opacity: 1 - t * 0.08, // 1.00 -> 0.92
      scale: 1 - t * 0.02    // 1.00 -> 0.98
    };
  }
  if (absOffsetDeg <= SLOT_STEP_DEG * 2) {
    const t = (absOffsetDeg - SLOT_STEP_DEG) / SLOT_STEP_DEG;
    return {
      opacity: 0.92 - t * 0.52, // 0.92 -> 0.40
      scale: 0.98 - t * 0.08    // 0.98 -> 0.90
    };
  }
  if (absOffsetDeg <= SLOT_STEP_DEG * 2 + 18) {
    const t = (absOffsetDeg - SLOT_STEP_DEG * 2) / 18;
    return {
      opacity: Math.max(0, 0.40 * (1 - t)),
      scale: 0.90 - t * 0.04
    };
  }
  return { opacity: 0, scale: 0.86 };
}

/**
 * Generates a rounded annular sector wedge centered at 0° around (shiftX, shiftY).
 */
function buildCenteredRoundedWedgePath(shiftX = 0, shiftY = 0): string {
  const halfSpan = WEDGE_SPAN_DEG / 2;
  const a1 = -halfSpan;
  const a2 = halfSpan;

  const crOutDeg = radToDeg(CR_OUTER / R_OUTER);
  const crInDeg = radToDeg(CR_INNER / R_INNER);

  const pOuterArcStart = polar(R_OUTER, a1 + crOutDeg);
  const pOuterArcEnd = polar(R_OUTER, a2 - crOutDeg);
  const pOuterCornerEnd = polar(R_OUTER, a2);
  const pSideEndTop = polar(R_OUTER - CR_OUTER, a2);

  const pSideEndBottom = polar(R_INNER + CR_INNER, a2);
  const pInnerCornerEnd = polar(R_INNER, a2);
  const pInnerArcEnd = polar(R_INNER, a2 - crInDeg);
  const pInnerArcStart = polar(R_INNER, a1 + crInDeg);
  const pInnerCornerStart = polar(R_INNER, a1);
  const pSideStartBottom = polar(R_INNER + CR_INNER, a1);

  const pSideStartTop = polar(R_OUTER - CR_OUTER, a1);
  const pOuterCornerStart = polar(R_OUTER, a1);

  const fmt = (p: { x: number; y: number }) =>
    `${(p.x - shiftX).toFixed(2)} ${(p.y - shiftY).toFixed(2)}`;

  return [
    `M ${fmt(pOuterArcStart)}`,
    `A ${R_OUTER} ${R_OUTER} 0 0 1 ${fmt(pOuterArcEnd)}`,
    `Q ${fmt(pOuterCornerEnd)} ${fmt(pSideEndTop)}`,
    `L ${fmt(pSideEndBottom)}`,
    `Q ${fmt(pInnerCornerEnd)} ${fmt(pInnerArcEnd)}`,
    `A ${R_INNER} ${R_INNER} 0 0 0 ${fmt(pInnerArcStart)}`,
    `Q ${fmt(pInnerCornerStart)} ${fmt(pSideStartBottom)}`,
    `L ${fmt(pSideStartTop)}`,
    `Q ${fmt(pOuterCornerStart)} ${fmt(pOuterArcStart)}`,
    'Z'
  ].join(' ');
}

function buildInnerAccentBarPath(): string {
  const halfSpan = 8.5;
  const r = R_INNER + 4;
  const pStart = polar(r, -halfSpan);
  const pEnd = polar(r, halfSpan);
  return `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} A ${r} ${r} 0 0 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`;
}

function FocalLabel({ text }: { text: string }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span
      style={{
        opacity: entered ? 1 : 0,
        transform: entered ? 'translate3d(0, 0, 0)' : 'translate3d(0, 2px, 0)',
        transition: 'opacity 150ms ease-out, transform 150ms ease-out'
      }}
      className="mt-1 text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap will-change-[opacity,transform]"
    >
      {text}
    </span>
  );
}

// Local bounding box for frosted glass backdrop-filter wedge elements (exact clipPath coords)
const WEDGE_HALF_H = Math.ceil(R_OUTER * Math.sin(degToRad(WEDGE_SPAN_DEG / 2))) + 2;
const WEDGE_BOX_LEFT = Math.floor(R_INNER * Math.cos(degToRad(WEDGE_SPAN_DEG / 2))) - 2;
const WEDGE_BOX_W = R_OUTER + 2 - WEDGE_BOX_LEFT;
const WEDGE_BOX_H = WEDGE_HALF_H * 2;
const BASE_WEDGE_PATH = buildCenteredRoundedWedgePath(0, 0);
const CLIP_WEDGE_PATH = buildCenteredRoundedWedgePath(WEDGE_BOX_LEFT, -WEDGE_HALF_H);
const INNER_ACCENT_BAR_PATH = buildInnerAccentBarPath();
const WEDGE_CLIP_ID = 'cubora-compact-wedge-clip';

function getInitialSide(): FabSide {
  if (typeof window === 'undefined') return 'right';
  try {
    return localStorage.getItem(STORAGE_KEY) === 'left' ? 'left' : 'right';
  } catch {
    return 'right';
  }
}

export const MobileRadialMenu = memo(function MobileRadialMenu() {
  const { user } = useAuth();
  const { isDarkMode, accent } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [side, setSide] = useState<FabSide>(getInitialSide);
  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [timerActive, setTimerActive] = useState(false);
  const [baseStep, setBaseStep] = useState(0);
  const [pressedPath, setPressedPath] = useState<string | null>(null);
  const [isShortViewport, setIsShortViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < 440 : false
  );
  const [transition, setTransition] = useState<RouteTransitionState | null>(null);

  // Refs for locked 60 FPS virtualized rotation, glass alignment, inertia, and drag
  const fabRef = useRef<HTMLButtonElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const wedgeGlassRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wedgeStrokeRefs = useRef<Record<string, SVGGElement | null>>({});
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const ringRafRef = useRef<number | null>(null);
  const wheelSnapTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const fabSnapTimerRef = useRef<number | null>(null);
  const transitionRef = useRef<RouteTransitionState | null>(null);
  const transitionRafRef = useRef<number | null>(null);
  const transitionNavTimerRef = useRef<number | null>(null);
  const transitionFadeTimerRef = useRef<number | null>(null);
  const transitionDoneTimerRef = useRef<number | null>(null);

  const spinDegRef = useRef<number>(0);
  const wheelVelRef = useRef<number>(0);
  const baseStepRef = useRef<number>(0);
  const activeBaseIndexRef = useRef<number>(0);
  const isSpinningRef = useRef<boolean>(false);
  const spinStartXRef = useRef<number>(0);
  const spinStartYRef = useRef<number>(0);
  const spinLastAngleRef = useRef<number>(0);
  const spinLastTimeRef = useRef<number>(0);
  const spinTravelDegRef = useRef<number>(0);
  const spinTravelPxRef = useRef<number>(0);
  const isOpenRef = useRef<boolean>(false);
  const sideRef = useRef<FabSide>(side);

  // FAB horizontal slide drag refs
  const fabDragActiveRef = useRef<boolean>(false);
  const fabPointerIdRef = useRef<number | null>(null);
  const fabStartXRef = useRef<number>(0);
  const fabLastXRef = useRef<number>(0);
  const fabLastTimeRef = useRef<number>(0);
  const fabVxRef = useRef<number>(0);
  const fabIsSlideModeRef = useRef<boolean>(false);
  const fabSuppressClickRef = useRef<boolean>(false);

  const activeRouteIndex = Math.max(
    0,
    ROTARY_ITEMS.findIndex(
      (item) =>
        location.pathname === item.path ||
        (item.path === '/dashboard' && location.pathname === '/')
    )
  );

  const visibleSlots = useMemo(() => {
    const anchor = activeBaseIndexRef.current;
    return SLOT_OFFSETS.map((offset) => {
      const virtualStep = baseStep + offset;
      const routeIdx = wrapRouteIndex(anchor + virtualStep);
      return {
        offset,
        virtualStep,
        routeIdx,
        item: ROTARY_ITEMS[routeIdx]
      };
    });
  }, [baseStep, isRendered]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    sideRef.current = side;
  }, [side]);

  useEffect(() => {
    const onResize = () => setIsShortViewport(window.innerHeight < 440);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const stopRingLoop = useCallback(() => {
    if (ringRafRef.current !== null) {
      cancelAnimationFrame(ringRafRef.current);
      ringRafRef.current = null;
    }
    if (wheelSnapTimerRef.current !== null) {
      window.clearTimeout(wheelSnapTimerRef.current);
      wheelSnapTimerRef.current = null;
    }
  }, []);

  // Direct DOM rotation + upright counter-positioning + smooth angular fade
  const applyWheelPositions = useCallback((spinDeg: number) => {
    const focal = sideRef.current === 'right' ? 225 : 315;
    const anchor = activeBaseIndexRef.current;
    const centerStep = baseStepRef.current;

    for (let i = 0; i < SLOT_OFFSETS.length; i++) {
      const offset = SLOT_OFFSETS[i];
      const virtualStep = centerStep + offset;
      const item = ROTARY_ITEMS[wrapRouteIndex(anchor + virtualStep)];
      const worldDeg = focal + spinDeg + virtualStep * SLOT_STEP_DEG;
      const absDist = Math.abs(worldDeg - focal);
      const { opacity, scale } = computeWedgePresence(absDist);

      const glassEl = wedgeGlassRefs.current[item.path];
      if (glassEl) {
        glassEl.style.transform = `rotate(${worldDeg.toFixed(2)}deg) translate(${R_MID}px, 0) scale(${scale.toFixed(3)}) translate(${-R_MID}px, 0)`;
        glassEl.style.opacity = opacity.toFixed(3);
      }

      const strokeEl = wedgeStrokeRefs.current[item.path];
      if (strokeEl) {
        strokeEl.setAttribute(
          'transform',
          `rotate(${worldDeg.toFixed(2)}) translate(${R_MID} 0) scale(${scale.toFixed(3)}) translate(${-R_MID} 0)`
        );
        strokeEl.style.opacity = opacity.toFixed(3);
      }

      const lEl = labelRefs.current[item.path];
      if (lEl) {
        const focalBlend = Math.max(0, 1 - absDist / SLOT_STEP_DEG);
        const contentRadius = R_MID + (R_CONTENT - R_MID) * focalBlend;
        const p = polar(contentRadius, worldDeg);
        lEl.style.transform = `translate3d(calc(-50% + ${p.x.toFixed(1)}px), calc(-50% + ${p.y.toFixed(1)}px), 0) scale(${scale.toFixed(3)})`;
        lEl.style.opacity = opacity.toFixed(3);
      }
    }
  }, []);

  const setSpinDeg = useCallback(
    (nextSpinDeg: number) => {
      spinDegRef.current = nextSpinDeg;
      const nearestStep = Math.round(-nextSpinDeg / SLOT_STEP_DEG);
      if (nearestStep !== baseStepRef.current) {
        baseStepRef.current = nearestStep;
        setBaseStep(nearestStep);
      }
      applyWheelPositions(nextSpinDeg);
    },
    [applyWheelPositions]
  );

  useLayoutEffect(() => {
    if (isRendered) {
      applyWheelPositions(spinDegRef.current);
    }
  }, [isRendered, baseStep, side, applyWheelPositions]);

  // Animate smoothly to a target detent angle (used by open settle & edge wedge taps)
  const animateToAngle = useCallback(
    (targetAngle: number, durationMs = 240) => {
      stopRingLoop();
      const startAngle = spinDegRef.current;
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const nextAngle = startAngle + (targetAngle - startAngle) * easeOutCubic(progress);
        setSpinDeg(progress >= 1 ? targetAngle : nextAngle);
        if (progress < 1) {
          ringRafRef.current = requestAnimationFrame(tick);
        } else {
          ringRafRef.current = null;
        }
      };

      ringRafRef.current = requestAnimationFrame(tick);
    },
    [setSpinDeg, stopRingLoop]
  );

  const openMenu = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    activeBaseIndexRef.current = activeRouteIndex;
    spinDegRef.current = OPEN_SPIN_OFFSET_DEG;
    baseStepRef.current = 0;
    wheelVelRef.current = 0;
    setBaseStep(0);
    setPressedPath(null);
    setIsClosing(false);
    setIsRendered(true);
    requestAnimationFrame(() => {
      applyWheelPositions(OPEN_SPIN_OFFSET_DEG);
      setIsOpen(true);
      animateToAngle(0, OPEN_DURATION_MS);
    });
  }, [activeRouteIndex, applyWheelPositions, animateToAngle]);

  const closeMenu = useCallback(() => {
    if (!isRendered && !isOpenRef.current) return;
    stopRingLoop();
    isOpenRef.current = false;
    setIsOpen(false);
    setIsClosing(true);
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsRendered(false);
      setIsClosing(false);
      setPressedPath(null);
      closeTimerRef.current = null;
    }, CLOSE_DURATION_MS);
  }, [isRendered, stopRingLoop]);

  const runMomentumOrSnap = useCallback(
    (initialVelDegPerFrame: number) => {
      stopRingLoop();
      wheelVelRef.current = initialVelDegPerFrame;

      const step = () => {
        let angle = spinDegRef.current;
        let vel = wheelVelRef.current;

        if (Math.abs(vel) >= MIN_STOP_VEL) {
          angle += vel;
          vel *= FRICTION;
          wheelVelRef.current = vel;
          setSpinDeg(angle);
          ringRafRef.current = requestAnimationFrame(step);
          return;
        }

        const target = Math.round(angle / SLOT_STEP_DEG) * SLOT_STEP_DEG;
        const rem = target - angle;
        if (Math.abs(rem) < 0.12) {
          wheelVelRef.current = 0;
          setSpinDeg(target);
          ringRafRef.current = null;
          return;
        }
        wheelVelRef.current = 0;
        setSpinDeg(angle + rem * 0.22);
        ringRafRef.current = requestAnimationFrame(step);
      };

      ringRafRef.current = requestAnimationFrame(step);
    },
    [setSpinDeg, stopRingLoop]
  );

  // Timer-safe auto-hide listener
  useEffect(() => {
    const onTimerEvent = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      setTimerActive(active);
      if (active) closeMenu();
    };
    window.addEventListener('cubora_timer_active', onTimerEvent);
    return () => window.removeEventListener('cubora_timer_active', onTimerEvent);
  }, [closeMenu]);

  // Unified close across route changes
  useEffect(() => {
    if (isOpenRef.current) closeMenu();
  }, [location.pathname, closeMenu]);

  // Escape key close + background scroll lock while open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    const prevBody = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const mainEl = document.querySelector('main');
    const prevMain = mainEl ? mainEl.style.overflow : '';
    if (mainEl) mainEl.style.overflow = 'hidden';

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevBody;
      if (mainEl) mainEl.style.overflow = prevMain;
    };
  }, [isOpen, closeMenu]);

  const clearTransitionTimers = useCallback(() => {
    if (transitionRafRef.current !== null) {
      cancelAnimationFrame(transitionRafRef.current);
      transitionRafRef.current = null;
    }
    if (transitionNavTimerRef.current !== null) {
      window.clearTimeout(transitionNavTimerRef.current);
      transitionNavTimerRef.current = null;
    }
    if (transitionFadeTimerRef.current !== null) {
      window.clearTimeout(transitionFadeTimerRef.current);
      transitionFadeTimerRef.current = null;
    }
    if (transitionDoneTimerRef.current !== null) {
      window.clearTimeout(transitionDoneTimerRef.current);
      transitionDoneTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRingLoop();
      clearTransitionTimers();
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (fabSnapTimerRef.current !== null) window.clearTimeout(fabSnapTimerRef.current);
    };
  }, [stopRingLoop, clearTransitionTimers]);

  // --- WHEEL SPIN / TAP HANDLERS ---

  const getPivot = useCallback(() => {
    const rect = fabRef.current?.getBoundingClientRect();
    if (!rect) {
      return {
        x: sideRef.current === 'right' ? window.innerWidth - 40 : 40,
        y: window.innerHeight - 40
      };
    }
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, []);

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!isOpenRef.current || isClosing) return;
    stopRingLoop();
    const pivot = getPivot();
    const angle = radToDeg(Math.atan2(e.clientY - pivot.y, e.clientX - pivot.x));
    isSpinningRef.current = true;
    spinStartXRef.current = e.clientX;
    spinStartYRef.current = e.clientY;
    spinLastAngleRef.current = angle;
    spinLastTimeRef.current = performance.now();
    spinTravelDegRef.current = 0;
    spinTravelPxRef.current = 0;
    wheelVelRef.current = 0;

    const hitPath = (e.target as HTMLElement | null)
      ?.closest('[data-wedge-path]')
      ?.getAttribute('data-wedge-path');
    setPressedPath(hitPath || null);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isSpinningRef.current || !isOpenRef.current) return;
    const pivot = getPivot();
    const angle = radToDeg(Math.atan2(e.clientY - pivot.y, e.clientX - pivot.x));
    const delta = shortestAngularDiff(angle, spinLastAngleRef.current);
    const now = performance.now();
    const dt = Math.max(1, now - spinLastTimeRef.current);

    spinLastAngleRef.current = angle;
    spinLastTimeRef.current = now;
    spinTravelDegRef.current += Math.abs(delta);
    spinTravelPxRef.current = Math.max(
      spinTravelPxRef.current,
      Math.hypot(e.clientX - spinStartXRef.current, e.clientY - spinStartYRef.current)
    );

    if (spinTravelPxRef.current >= TAP_TRAVEL_PX) {
      setPressedPath(null);
    }

    wheelVelRef.current = (delta / dt) * 16.67;
    setSpinDeg(spinDegRef.current + delta);
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!isSpinningRef.current) return;
    isSpinningRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const isTap =
      spinTravelPxRef.current < TAP_TRAVEL_PX && spinTravelDegRef.current < TAP_ANGLE_DEG;

    if (isTap) {
      const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const wedgeEl = targetEl?.closest('[data-wedge-path]') as HTMLElement | null;
      const path = wedgeEl?.getAttribute('data-wedge-path');
      const offsetAttr = wedgeEl?.getAttribute('data-wedge-offset');
      const offset = offsetAttr !== null && offsetAttr !== undefined ? Number(offsetAttr) : 0;

      if (wedgeEl && (offset === -2 || offset === 2)) {
        // Faded edge wedges act as interactive 1-slot steppers
        setPressedPath(null);
        const currentDetent = Math.round(spinDegRef.current / SLOT_STEP_DEG) * SLOT_STEP_DEG;
        const target = offset === -2 ? currentDetent + SLOT_STEP_DEG : currentDetent - SLOT_STEP_DEG;
        animateToAngle(target, 220);
        return;
      }

      if (path) {
        if (transitionRef.current) return;
        const item = ROTARY_ITEMS.find((r) => r.path === path);
        const isSameRoute =
          location.pathname === path || (path === '/dashboard' && location.pathname === '/');

        if (!item || isSameRoute) {
          setPressedPath(path);
          closeMenu();
          return;
        }

        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReduced) {
          setPressedPath(path);
          closeMenu();
          navigate(path);
          return;
        }

        const rect = wedgeEl?.getBoundingClientRect();
        const originX = rect ? rect.left + rect.width / 2 : e.clientX;
        const originY = rect ? rect.top + rect.height / 2 : e.clientY;

        setPressedPath(path);
        clearTransitionTimers();
        const initial: RouteTransitionState = { item, originX, originY, phase: 'init' };
        transitionRef.current = initial;
        setTransition(initial);
        closeMenu();

        // Phase 1: double-rAF guarantees initial circle(32px) paints before expanding (0 -> 230ms)
        transitionRafRef.current = requestAnimationFrame(() => {
          transitionRafRef.current = requestAnimationFrame(() => {
            transitionRafRef.current = null;
            const expanding: RouteTransitionState = { item, originX, originY, phase: 'expanding' };
            transitionRef.current = expanding;
            setTransition(expanding);
          });
        });

        // Phase 2: silent route swap while viewport is cleanly covered (~230ms)
        transitionNavTimerRef.current = window.setTimeout(() => {
          transitionNavTimerRef.current = null;
          navigate(item.path);
        }, 230);

        // Phase 3: fade overlay cleanly out to reveal new page (260 -> 430ms)
        transitionFadeTimerRef.current = window.setTimeout(() => {
          transitionFadeTimerRef.current = null;
          const fading: RouteTransitionState = { item, originX, originY, phase: 'fading' };
          transitionRef.current = fading;
          setTransition(fading);
        }, 260);

        transitionDoneTimerRef.current = window.setTimeout(() => {
          transitionDoneTimerRef.current = null;
          transitionRef.current = null;
          setTransition(null);
        }, 440);
        return;
      }

      setPressedPath(null);
      closeMenu();
      return;
    }

    setPressedPath(null);
    runMomentumOrSnap(wheelVelRef.current);
  };

  const handleMouseWheel = (e: React.WheelEvent<HTMLElement>) => {
    if (!isOpenRef.current || isClosing) return;
    stopRingLoop();
    setSpinDeg(spinDegRef.current + e.deltaY * 0.28);
    wheelSnapTimerRef.current = window.setTimeout(() => {
      runMomentumOrSnap(0);
    }, 110);
  };

  // --- SLIDEABLE CORNER FAB (bottom-left ↔ bottom-right) ---

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (timerActive) return;
    fabSuppressClickRef.current = false;
    if (isOpenRef.current) return;

    fabDragActiveRef.current = true;
    fabIsSlideModeRef.current = false;
    fabPointerIdRef.current = e.pointerId;
    fabStartXRef.current = e.clientX;
    fabLastXRef.current = e.clientX;
    fabLastTimeRef.current = performance.now();
    fabVxRef.current = 0;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fabDragActiveRef.current || fabPointerIdRef.current !== e.pointerId) return;
    const fab = fabRef.current;
    if (!fab) return;

    const maxTravel = Math.max(0, window.innerWidth - EDGE_MARGIN_PX * 2 - FAB_SIZE_PX);
    const rawDx = e.clientX - fabStartXRef.current;
    const now = performance.now();
    const dt = Math.max(1, now - fabLastTimeRef.current);
    fabVxRef.current = (e.clientX - fabLastXRef.current) / dt;
    fabLastXRef.current = e.clientX;
    fabLastTimeRef.current = now;

    if (!fabIsSlideModeRef.current && Math.abs(rawDx) >= FAB_DRAG_THRESHOLD_PX) {
      fabIsSlideModeRef.current = true;
      fab.style.transition = 'none';
      if (ghostRef.current) ghostRef.current.style.opacity = '0.55';
    }

    if (fabIsSlideModeRef.current) {
      const clampedDx =
        sideRef.current === 'right'
          ? Math.max(-maxTravel, Math.min(0, rawDx))
          : Math.max(0, Math.min(maxTravel, rawDx));
      fab.style.transform = `translate3d(${clampedDx.toFixed(1)}px, 0, 0) scale(1.06)`;
    }
  };

  const handleFabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fabDragActiveRef.current || fabPointerIdRef.current !== e.pointerId) return;
    fabDragActiveRef.current = false;
    fabPointerIdRef.current = null;

    const fab = fabRef.current;
    if (fab) {
      try {
        fab.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (ghostRef.current) ghostRef.current.style.opacity = '0';

    if (!fabIsSlideModeRef.current) {
      if (fab) fab.style.transform = '';
      return;
    }

    fabSuppressClickRef.current = true;
    const currentSide = sideRef.current;
    const maxTravel = Math.max(0, window.innerWidth - EDGE_MARGIN_PX * 2 - FAB_SIZE_PX);
    const rawDx = e.clientX - fabStartXRef.current;
    const vx = fabVxRef.current;

    const shouldSwitch =
      currentSide === 'right'
        ? rawDx < -maxTravel / 2 || vx < -FLICK_VELOCITY_PX_MS
        : rawDx > maxTravel / 2 || vx > FLICK_VELOCITY_PX_MS;

    if (fab) {
      fab.style.transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)';
      if (shouldSwitch) {
        const targetX = currentSide === 'right' ? -maxTravel : maxTravel;
        fab.style.transform = `translate3d(${targetX}px, 0, 0) scale(1)`;
        const nextSide: FabSide = currentSide === 'right' ? 'left' : 'right';
        if (fabSnapTimerRef.current !== null) window.clearTimeout(fabSnapTimerRef.current);
        fabSnapTimerRef.current = window.setTimeout(() => {
          setSide(nextSide);
          try {
            localStorage.setItem(STORAGE_KEY, nextSide);
          } catch {
            // ignore
          }
          if (fabRef.current) {
            fabRef.current.style.transition = 'none';
            fabRef.current.style.transform = '';
          }
          fabSnapTimerRef.current = null;
        }, 340);
      } else {
        fab.style.transform = 'translate3d(0, 0, 0) scale(1)';
        if (fabSnapTimerRef.current !== null) window.clearTimeout(fabSnapTimerRef.current);
        fabSnapTimerRef.current = window.setTimeout(() => {
          if (fabRef.current) {
            fabRef.current.style.transition = '';
            fabRef.current.style.transform = '';
          }
          fabSnapTimerRef.current = null;
        }, 340);
      }
    }
  };

  // Never render for admin accounts or during SSR
  if (user?.isAdmin || typeof document === 'undefined') return null;

  const isRight = side === 'right';
  const wheelScale = isShortViewport ? LANDSCAPE_SCALE : 1;
  const svgSize = R_OUTER * 2 + 24;
  const svgHalf = R_OUTER + 12;

  // Match Sidebar.tsx active/inactive button color scheme strictly via src/index.css tokens
  const cardBase = isDarkMode ? 'var(--surface)' : 'var(--background)';
  const sideGlassFill = `color-mix(in srgb, ${cardBase} 62%, transparent)`;
  const sideGlassBorder = 'color-mix(in srgb, var(--text-primary) 10%, transparent)';
  const focalGlassFill = `color-mix(in srgb, var(--primary) 12%, color-mix(in srgb, ${cardBase} 74%, transparent))`;
  const focalGlassBorder =
    'color-mix(in srgb, var(--primary) 30%, color-mix(in srgb, var(--text-primary) 55%, transparent))';
  const focalContentColor =
    isDarkMode && accent === 'matte-black'
      ? 'var(--cube-reflection)'
      : isDarkMode && (accent === 'blue' || accent === 'purple' || accent === 'graphite')
        ? 'var(--tertiary)'
        : 'var(--primary)';

  const openCloseTransition = isOpen
    ? `opacity ${OPEN_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : `opacity ${CLOSE_DURATION_MS}ms cubic-bezier(0.4, 0, 1, 1)`;

  const portalContent = (
    <div className="lg:hidden">
      {/* Opposite Corner Drop-Target Ghost Ring (Visible While Sliding FAB) */}
      <div
        ref={ghostRef}
        aria-hidden="true"
        style={{
          bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          opacity: 0,
          borderColor: 'color-mix(in srgb, var(--text-primary) 24%, transparent)'
        }}
        className={clsx(
          'fixed z-40 w-12 h-12 rounded-full border-2 border-dashed pointer-events-none transition-opacity duration-200',
          isRight ? 'left-4' : 'right-4'
        )}
      />

      {/* Top-Level Portal Overlay (outside any transform/filter/backdrop-filter ancestor) */}
      {isRendered && (
        <div
          className={clsx(
            'fixed inset-0 z-40 overflow-hidden touch-none select-none',
            isOpen && !isClosing ? 'pointer-events-auto' : 'pointer-events-none'
          )}
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerUp}
          onPointerCancel={handleWheelPointerUp}
          onWheel={handleMouseWheel}
        >
          {/* Subtle Airy Page Backdrop (slight blur, keeps dashboard softly visible) */}
          <div
            aria-hidden="true"
            style={{
              opacity: isOpen ? 1 : 0,
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              transition: openCloseTransition
            }}
            className={clsx(
              'fixed inset-0 will-change-[opacity]',
              isDarkMode ? 'bg-black/[0.22]' : 'bg-white/[0.18]'
            )}
          />

          {/* Compact Dial Container — transform only so child backdrop-blur is never trapped */}
          <div
            style={{
              bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
              transform: isOpen
                ? `scale(${wheelScale})`
                : `scale(${(0.32 * wheelScale).toFixed(3)})`,
              transformOrigin: 'center center',
              transition: isOpen
                ? `transform ${OPEN_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
                : `transform ${CLOSE_DURATION_MS}ms cubic-bezier(0.4, 0, 1, 1)`
            }}
            className={clsx(
              'fixed w-12 h-12 will-change-transform',
              isRight ? 'right-4' : 'left-4'
            )}
          >
            {/* True Frosted Glass Wedge Layer (clipped per-wedge backdrop-filter) */}
            <div
              aria-hidden="true"
              style={{
                opacity: isOpen ? 1 : 0,
                transition: openCloseTransition
              }}
              className="absolute left-1/2 top-1/2 w-0 h-0 pointer-events-none"
            >
              {visibleSlots.map(({ offset, item }) => {
                const isFocal = offset === 0;
                const isPressed = pressedPath === item.path;
                const isHighlighted = isFocal || isPressed;

                return (
                  <div
                    key={item.path}
                    ref={(el) => {
                      wedgeGlassRefs.current[item.path] = el;
                    }}
                    style={{
                      left: WEDGE_BOX_LEFT,
                      top: -WEDGE_HALF_H,
                      width: WEDGE_BOX_W,
                      height: WEDGE_BOX_H,
                      transformOrigin: `${-WEDGE_BOX_LEFT}px ${WEDGE_HALF_H}px`,
                      clipPath: `url(#${WEDGE_CLIP_ID})`,
                      WebkitClipPath: `url(#${WEDGE_CLIP_ID})`,
                      backgroundColor: isHighlighted ? focalGlassFill : sideGlassFill,
                      backdropFilter: 'blur(16px) saturate(140%)',
                      WebkitBackdropFilter: 'blur(16px) saturate(140%)'
                    }}
                    className="absolute will-change-transform transition-[background-color] duration-150"
                  />
                );
              })}
            </div>

            {/* SVG Clip Path Definition + Sidebar-Matched Borders + Glowing Inner Active Bar */}
            <svg
              aria-label="Mobile navigation wheel"
              width={svgSize}
              height={svgSize}
              viewBox={`${-svgHalf} ${-svgHalf} ${svgSize} ${svgSize}`}
              style={{
                opacity: isOpen ? 1 : 0,
                transition: openCloseTransition
              }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-visible"
            >
              <defs>
                <clipPath id={WEDGE_CLIP_ID} clipPathUnits="userSpaceOnUse">
                  <path d={CLIP_WEDGE_PATH} />
                </clipPath>
              </defs>

              {visibleSlots.map(({ offset, item }) => {
                const isFocal = offset === 0;
                const isPressed = pressedPath === item.path;
                const isHighlighted = isFocal || isPressed;

                return (
                  <g
                    key={item.path}
                    ref={(el) => {
                      wedgeStrokeRefs.current[item.path] = el;
                    }}
                    data-wedge-path={item.path}
                    data-wedge-offset={offset}
                    className="cursor-pointer will-change-transform"
                  >
                    <path
                      d={BASE_WEDGE_PATH}
                      fill="transparent"
                      stroke={isHighlighted ? focalGlassBorder : sideGlassBorder}
                      strokeWidth="1"
                      pointerEvents="all"
                      style={
                        isHighlighted
                          ? { filter: 'drop-shadow(0 2px 10px var(--accent-glow-intense))' }
                          : undefined
                      }
                      className="transition-[stroke] duration-150"
                    />
                    {isFocal && (
                      <path
                        d={INNER_ACCENT_BAR_PATH}
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        pointerEvents="none"
                        style={{ filter: 'drop-shadow(0 0 8px var(--primary))' }}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Upright Content: Center Icon+Label, Real Route Icons on All Flanking & Edge Wedges */}
            <div
              style={{
                opacity: isOpen ? 1 : 0,
                transition: openCloseTransition
              }}
              className="absolute left-1/2 top-1/2 w-0 h-0 pointer-events-none"
            >
              {visibleSlots.map(({ offset, item }) => {
                const Icon = item.icon;
                const isFocal = offset === 0;
                const isPressed = pressedPath === item.path;

                return (
                  <div
                    key={item.path}
                    ref={(el) => {
                      labelRefs.current[item.path] = el;
                    }}
                    style={{
                      color: isFocal || isPressed ? focalContentColor : 'var(--text-secondary)',
                      transform: 'translate3d(-50%, -50%, 0)'
                    }}
                    className="absolute left-0 top-0 flex flex-col items-center justify-center pointer-events-none select-none will-change-transform transition-colors duration-150"
                  >
                    <Icon
                      className={isFocal ? 'w-[17px] h-[17px] shrink-0' : 'w-[19px] h-[19px] shrink-0'}
                      strokeWidth={isFocal ? 2 : 1.85}
                    />
                    {isFocal && <FocalLabel text={item.name} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Compact 48px Frosted Glass Slideable Corner FAB */}
      <button
        ref={fabRef}
        type="button"
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={handleFabPointerUp}
        onPointerCancel={handleFabPointerUp}
        onClick={() => {
          if (fabSuppressClickRef.current) {
            fabSuppressClickRef.current = false;
            return;
          }
          if (timerActive) return;
          if (isOpen) closeMenu();
          else openMenu();
        }}
        style={{
          bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          backgroundColor: `color-mix(in srgb, ${cardBase} 68%, transparent)`,
          borderColor: isOpen
            ? focalGlassBorder
            : 'color-mix(in srgb, var(--text-primary) 16%, transparent)',
          color: isOpen ? focalContentColor : 'var(--text-primary)',
          backdropFilter: 'blur(12px) saturate(140%)',
          WebkitBackdropFilter: 'blur(12px) saturate(140%)'
        }}
        aria-label={isOpen ? 'Close navigation wheel' : 'Open navigation wheel'}
        aria-expanded={isOpen}
        className={clsx(
          'fixed z-50 w-12 h-12 rounded-full flex items-center justify-center border shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-none select-none',
          'transition-[opacity,border-color,color,background-color,transform] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform active:scale-95',
          isRight ? 'right-4' : 'left-4',
          timerActive
            ? 'opacity-0 pointer-events-none scale-75'
            : 'opacity-100 pointer-events-auto scale-100 cursor-pointer'
        )}
      >
        <span className="relative w-5 h-5 flex items-center justify-center">
          <LayoutGrid
            className={clsx(
              'w-[18px] h-[18px] absolute transition-all duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isOpen ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
            )}
          />
          <X
            className={clsx(
              'w-[18px] h-[18px] absolute transition-all duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
            )}
          />
        </span>
      </button>

      {/* Expanding Card-to-Page Iris Transition Overlay */}
      {transition && (() => {
        const TransitionIcon = transition.item.icon;
        const isExpanding = transition.phase === 'expanding';
        const isFading = transition.phase === 'fading';
        const isCovered = isExpanding || isFading;
        const { originX, originY } = transition;
        return (
          <div
            aria-hidden="true"
            style={{
              backgroundColor: 'var(--background)',
              backgroundImage: `radial-gradient(circle at ${originX.toFixed(1)}px ${originY.toFixed(1)}px, var(--accent-glow-intense), transparent 62%)`,
              clipPath: isCovered
                ? `circle(150vmax at ${originX.toFixed(1)}px ${originY.toFixed(1)}px)`
                : `circle(32px at ${originX.toFixed(1)}px ${originY.toFixed(1)}px)`,
              WebkitClipPath: isCovered
                ? `circle(150vmax at ${originX.toFixed(1)}px ${originY.toFixed(1)}px)`
                : `circle(32px at ${originX.toFixed(1)}px ${originY.toFixed(1)}px)`,
              opacity: isFading ? 0 : 1,
              transform: isFading ? 'scale(1.03)' : 'scale(1)',
              transition: isFading
                ? 'opacity 170ms ease-out, transform 170ms ease-out'
                : 'clip-path 230ms cubic-bezier(0.22, 1, 0.36, 1), -webkit-clip-path 230ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'clip-path, opacity, transform'
            }}
            className={clsx(
              'fixed inset-0 z-[70] flex items-center justify-center',
              isFading ? 'pointer-events-none' : 'pointer-events-auto'
            )}
          >
            <div
              style={{
                opacity: isExpanding ? 1 : 0,
                transform: isExpanding ? 'scale(1)' : 'scale(0.9)',
                transition: 'opacity 160ms ease-out, transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                willChange: 'opacity, transform'
              }}
              className="flex flex-col items-center gap-3 select-none"
            >
              <div
                style={{
                  backgroundColor: focalGlassFill,
                  borderColor: focalGlassBorder,
                  color: focalContentColor,
                  boxShadow: '0 8px 30px var(--accent-glow-intense)'
                }}
                className="w-[72px] h-[72px] rounded-2xl border flex items-center justify-center"
              >
                <TransitionIcon className="w-10 h-10" strokeWidth={1.8} />
              </div>
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {transition.item.name}
              </span>
            </div>
          </div>
        );
      })()}
    </div>
  );

  return createPortal(portalContent, document.body);
});
