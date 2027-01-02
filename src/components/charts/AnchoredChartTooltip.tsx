import {
  useRef,
  useEffect,
  useCallback,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export interface ChartTooltipAnchor {
  index: number;
  x: number;
  y: number;
  containerW: number;
  containerH: number;
  seriesKey?: string;
}

export interface ChartTooltipChannel {
  getAnchor: () => ChartTooltipAnchor | null;
  subscribe: (listener: () => void) => () => void;
}

const TAP_MAX_DISTANCE_PX = 8;
const TOOLTIP_WIDTH = 196;

export function measureElementCenter(
  el: Element | null | undefined,
  container: HTMLElement | null | undefined
): { x: number; y: number } | null {
  if (!el || !container) return null;
  const rect = el.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    x: rect.left + rect.width / 2 - cRect.left,
    y: rect.top + rect.height / 2 - cRect.top
  };
}

export function measureBarAnchor(
  el: Element | null | undefined,
  container: HTMLElement | null | undefined
): { x: number; y: number } | null {
  if (!el || !container) return null;
  const rect = el.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  const rawX = rect.right - cRect.left;
  return {
    x: Math.max(16, Math.min(rawX, cRect.width - 16)),
    y: rect.top + rect.height / 2 - cRect.top
  };
}

export function parseRechartsIndex(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 ? num : null;
}

function applyDotVisualState(el: Element, active: boolean) {
  const rAttr = el.getAttribute(active ? 'data-active-r' : 'data-base-r');
  if (rAttr) el.setAttribute('r', rAttr);

  const strokeAttr = el.getAttribute(active ? 'data-active-stroke' : 'data-base-stroke');
  if (strokeAttr) {
    el.setAttribute('stroke', strokeAttr);
  } else {
    el.removeAttribute('stroke');
  }

  const swAttr = el.getAttribute(active ? 'data-active-sw' : 'data-base-sw');
  if (swAttr) el.setAttribute('stroke-width', swAttr);

  const filterAttr = el.getAttribute(active ? 'data-active-filter' : 'data-base-filter');
  const htmlEl = el as SVGElement;
  if (filterAttr !== null) {
    htmlEl.style.filter = filterAttr;
  }
}

function syncVisualHighlights(container: HTMLElement | null, prevIdx: number | null, nextIdx: number | null) {
  if (!container || prevIdx === nextIdx) return;

  if (prevIdx !== null) {
    container
      .querySelectorAll(`[data-chart-dot-index="${prevIdx}"] [data-dot-visual="true"]`)
      .forEach((el) => applyDotVisualState(el, false));
  }
  if (nextIdx !== null) {
    container
      .querySelectorAll(`[data-chart-dot-index="${nextIdx}"] [data-dot-visual="true"]`)
      .forEach((el) => applyDotVisualState(el, true));
  }

  // Bar charts dim non-active phase bars cleanly via direct attribute updates (no React re-render)
  const bars = container.querySelectorAll('[data-bar-visual="true"]');
  if (bars.length > 0) {
    bars.forEach((bar) => {
      const hitParent = bar.closest('[data-chart-dot-index]');
      const barIdx = hitParent ? Number(hitParent.getAttribute('data-chart-dot-index')) : NaN;
      const baseOpacity = bar.getAttribute('data-base-opacity') || '0.72';
      if (nextIdx === null) {
        bar.setAttribute('opacity', baseOpacity);
      } else {
        bar.setAttribute('opacity', barIdx === nextIdx ? '0.95' : '0.38');
      }
    });
  }
}

interface UseAnchoredChartTooltipOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  isTouchPrimary: boolean;
  isDraggingRef?: RefObject<boolean>;
}

export function useAnchoredChartTooltip({
  containerRef,
  isTouchPrimary,
  isDraggingRef
}: UseAnchoredChartTooltipOptions) {
  const anchorRef = useRef<ChartTooltipAnchor | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const outsideCleanupRef = useRef<(() => void) | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; pointerType: string } | null>(null);
  const dragMovedRef = useRef(false);
  const lastTapHandledAtRef = useRef(0);
  const lastPointerTypeRef = useRef<string>(isTouchPrimary ? 'touch' : 'mouse');

  const notify = useCallback(() => {
    listenersRef.current.forEach((fn) => fn());
  }, []);

  const detachOutsideListener = useCallback(() => {
    if (outsideCleanupRef.current) {
      outsideCleanupRef.current();
      outsideCleanupRef.current = null;
    }
  }, []);

  const updateAnchor = useCallback(
    (next: ChartTooltipAnchor | null) => {
      const prev = anchorRef.current;
      if (prev === next) return;
      if (
        prev &&
        next &&
        prev.index === next.index &&
        prev.seriesKey === next.seriesKey &&
        Math.abs(prev.x - next.x) < 1 &&
        Math.abs(prev.y - next.y) < 1 &&
        prev.containerW === next.containerW &&
        prev.containerH === next.containerH
      ) {
        return;
      }

      syncVisualHighlights(containerRef.current, prev?.index ?? null, next?.index ?? null);
      anchorRef.current = next;

      if (next && !outsideCleanupRef.current) {
        const handleOutside = (e: PointerEvent) => {
          const container = containerRef.current;
          if (!container) return;
          if (e.target instanceof Node && !container.contains(e.target)) {
            syncVisualHighlights(container, anchorRef.current?.index ?? null, null);
            anchorRef.current = null;
            detachOutsideListener();
            notify();
          }
        };
        document.addEventListener('pointerdown', handleOutside, true);
        outsideCleanupRef.current = () => document.removeEventListener('pointerdown', handleOutside, true);
      } else if (!next) {
        detachOutsideListener();
      }

      notify();
    },
    [containerRef, detachOutsideListener, notify]
  );

  useEffect(() => {
    return () => detachOutsideListener();
  }, [detachOutsideListener]);

  const clear = useCallback(() => {
    if (anchorRef.current !== null) {
      updateAnchor(null);
    }
  }, [updateAnchor]);

  const setFromElement = useCallback(
    (index: number, el: Element | null | undefined, seriesKey?: string, useBarAnchor = false) => {
      const container = containerRef.current;
      const coords = useBarAnchor
        ? measureBarAnchor(el, container)
        : measureElementCenter(el, container);
      if (!coords || !container) return;
      updateAnchor({
        index,
        x: coords.x,
        y: coords.y,
        containerW: container.clientWidth || 320,
        containerH: container.clientHeight || 260,
        seriesKey
      });
    },
    [containerRef, updateAnchor]
  );

  const toggleFromElement = useCallback(
    (index: number, el: Element | null | undefined, seriesKey?: string, useBarAnchor = false) => {
      const prev = anchorRef.current;
      if (prev && prev.index === index && prev.seriesKey === seriesKey) {
        updateAnchor(null);
        return;
      }
      setFromElement(index, el, seriesKey, useBarAnchor);
    },
    [setFromElement, updateAnchor]
  );

  const activateIndex = useCallback(
    (index: number, seriesKey?: string, preferredEl?: Element | null) => {
      const container = containerRef.current;
      if (!container) return;
      const target =
        preferredEl ??
        container.querySelector(`[data-chart-primary="true"][data-chart-dot-index="${index}"]`) ??
        container.querySelector(`[data-chart-dot-index="${index}"]`);
      if (!target) return;
      setFromElement(index, target, seriesKey);
    },
    [containerRef, setFromElement]
  );

  const handleDotPointerDown = useCallback(
    (e: ReactPointerEvent<Element>) => {
      lastPointerTypeRef.current = e.pointerType || (isTouchPrimary ? 'touch' : 'mouse');
      dragMovedRef.current = false;
      pointerDownRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerType: lastPointerTypeRef.current
      };
    },
    [isTouchPrimary]
  );

  const handleDotPointerUp = useCallback(
    (e: ReactPointerEvent<Element>, index: number, seriesKey?: string, useBarAnchor = false) => {
      const start = pointerDownRef.current;
      pointerDownRef.current = null;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dragMovedRef.current || Math.hypot(dx, dy) > TAP_MAX_DISTANCE_PX) return;

      const isTouchEvent = start.pointerType === 'touch' || start.pointerType === 'pen' || isTouchPrimary;
      if (!isTouchEvent) return;

      lastTapHandledAtRef.current = Date.now();
      toggleFromElement(index, e.currentTarget, seriesKey, useBarAnchor);
    },
    [isTouchPrimary, toggleFromElement]
  );

  const handleDotClick = useCallback(
    (e: ReactMouseEvent<Element>, index: number, seriesKey?: string, useBarAnchor = false) => {
      if (Date.now() - lastTapHandledAtRef.current < 450) return;
      if (dragMovedRef.current) {
        dragMovedRef.current = false;
        return;
      }
      const isTouchMode = isTouchPrimary || lastPointerTypeRef.current === 'touch' || lastPointerTypeRef.current === 'pen';
      if (!isTouchMode) return;
      lastTapHandledAtRef.current = Date.now();
      toggleFromElement(index, e.currentTarget, seriesKey, useBarAnchor);
    },
    [isTouchPrimary, toggleFromElement]
  );

  const handleChartMouseMove = useCallback(
    (rawIndex: unknown) => {
      if (
        isTouchPrimary ||
        isDraggingRef?.current ||
        lastPointerTypeRef.current === 'touch' ||
        lastPointerTypeRef.current === 'pen'
      ) {
        return;
      }
      const idx = parseRechartsIndex(rawIndex);
      if (idx === null) return;
      activateIndex(idx);
    },
    [isTouchPrimary, isDraggingRef, activateIndex]
  );

  const handleChartMouseLeave = useCallback(() => {
    if (isTouchPrimary) return;
    clear();
  }, [isTouchPrimary, clear]);

  const handleContainerPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerDownRef.current && !dragMovedRef.current) {
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
      if (Math.hypot(dx, dy) > TAP_MAX_DISTANCE_PX) {
        dragMovedRef.current = true;
      }
    }
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      lastPointerTypeRef.current = 'mouse';
    }
  }, []);

  const handleContainerPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      lastPointerTypeRef.current = e.pointerType || (isTouchPrimary ? 'touch' : 'mouse');
      dragMovedRef.current = false;
      pointerDownRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerType: lastPointerTypeRef.current
      };
      if (!anchorRef.current) return;
      const isTouchEvent = lastPointerTypeRef.current === 'touch' || lastPointerTypeRef.current === 'pen' || isTouchPrimary;
      if (!isTouchEvent) return;
      const target = e.target as Element | null;
      if (target && !target.closest('[data-chart-dot-hit="true"]')) {
        clear();
      }
    },
    [isTouchPrimary, clear]
  );

  const channel = useMemo<ChartTooltipChannel>(
    () => ({
      getAnchor: () => anchorRef.current,
      subscribe: (listener: () => void) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      }
    }),
    []
  );

  return {
    channel,
    clear,
    handleDotPointerDown,
    handleDotPointerUp,
    handleDotClick,
    handleChartMouseMove,
    handleChartMouseLeave,
    handleContainerPointerDown,
    handleContainerPointerMove
  };
}

interface AnchoredChartTooltipProps {
  channel: ChartTooltipChannel;
  getTooltipKey: (anchor: ChartTooltipAnchor) => string | number;
  renderContent: (anchor: ChartTooltipAnchor) => ReactNode;
  gap?: number;
}

export function AnchoredChartTooltip({
  channel,
  getTooltipKey,
  renderContent,
  gap = 12
}: AnchoredChartTooltipProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const anchor = useSyncExternalStore(channel.subscribe, channel.getAnchor, () => null);

  const content = anchor ? renderContent(anchor) : null;
  const shouldShow = Boolean(anchor && content);

  const containerW = anchor?.containerW || 320;
  const containerH = anchor?.containerH || 260;

  let motionStyle: React.CSSProperties = {
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: 40,
    width: `${TOOLTIP_WIDTH}px`,
    maxWidth: Math.max(TOOLTIP_WIDTH, containerW - 8),
    willChange: 'transform, opacity'
  };
  let placeAbove = false;

  if (anchor) {
    placeAbove = anchor.y > containerH * 0.44;
    const rawLeft = anchor.x - TOOLTIP_WIDTH / 2;
    const leftPx = Math.max(4, Math.min(rawLeft, Math.max(4, containerW - TOOLTIP_WIDTH - 4)));
    const originXPx = Math.max(12, Math.min(anchor.x - leftPx, TOOLTIP_WIDTH - 12));
    const originY = placeAbove ? `calc(100% + ${gap}px)` : `-${gap}px`;

    motionStyle = {
      ...motionStyle,
      left: leftPx,
      ...(placeAbove
        ? { bottom: Math.max(8, containerH - anchor.y + gap) }
        : { top: Math.max(8, anchor.y + gap) }),
      transformOrigin: `${originXPx}px ${originY}`
    };
  }

  const offsetY = placeAbove ? 8 : -8;
  const exitOffsetY = placeAbove ? 6 : -6;

  return (
    <AnimatePresence>
      {shouldShow && anchor && (
        <motion.div
          key={getTooltipKey(anchor)}
          aria-live="polite"
          style={motionStyle}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.78, y: offsetY }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.14 } }
              : { opacity: 0, scale: 0.84, y: exitOffsetY, transition: { duration: 0.22, ease: [0.4, 0, 0.2, 1] } }
          }
          transition={{ duration: prefersReducedMotion ? 0.14 : 0.32, ease: [0.16, 1, 0.3, 1] }}
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
