import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X, HelpCircle, Compass, Timer, Scan, Box, Users, MessageSquare,
  ChevronLeft, ChevronRight, Check, Sparkles, Camera
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useDeviceProfile } from '@/hooks/useDeviceProfile';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { api } from '@/utils/api';
import {
  CAMERA_PERMISSION_TIPS,
  GUIDE_SECTIONS,
  OPEN_GUIDE_EVENT,
  WELCOME_SLIDES,
  getGuideSeenStorageKey,
  getGuideTabForPath,
  type GuideDeviceView,
  type GuideMode,
  type GuideTabId,
  type OpenGuideEventDetail
} from '@/data/howToUseGuide';
import { clsx } from 'clsx';

const TAB_ICONS: Record<GuideTabId, typeof Compass> = {
  navigation: Compass,
  timer: Timer,
  scanner: Scan,
  solver: Box,
  multiplayer: Users,
  community: MessageSquare
};

const BLOCKED_AUTO_OPEN_PREFIXES = [
  '/admin',
  '/login',
  '/signup',
  '/privacy',
  '/terms',
  '/forgot-password',
  '/onboarding'
];

export function HowToUseModal() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const { isDarkMode } = useTheme();
  const location = useLocation();
  const device = useDeviceProfile();
  const prefersReducedMotion = usePrefersReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<GuideMode>('guide');
  const [activeTab, setActiveTab] = useState<GuideTabId>('navigation');
  const [slideIndex, setSlideIndex] = useState(0);

  const timerActiveRef = useRef(false);
  const checkedUserIdRef = useRef<string | null>(null);
  const hasAutoOpenedRef = useRef(false);

  const storageKey = useMemo(() => getGuideSeenStorageKey(user?._id), [user?._id]);

  // Silently adapt instructions to the active device profile
  const activeView: GuideDeviceView = device.inputMode === 'touch' ? 'touch' : 'desktop';

  // Theme-aware frosted modal surface using Cubora's native CSS vars (all 5 themes incl. Light Mode)
  const modalSurfaceStyle = useMemo<React.CSSProperties>(() => {
    const baseVar = isDarkMode ? 'var(--surface)' : 'var(--background)';
    return {
      backgroundColor: `color-mix(in srgb, ${baseVar} 92%, transparent)`,
      borderColor: 'color-mix(in srgb, var(--text-primary) 12%, transparent)',
      backdropFilter: 'blur(20px) saturate(140%)',
      WebkitBackdropFilter: 'blur(20px) saturate(140%)'
    };
  }, [isDarkMode]);

  const markWelcomeSeen = useCallback(async () => {
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // ignore storage errors
    }
    if (!user?._id || user.isAdmin) return;
    try {
      await api.put('/settings', {
        hasSeenGuide: true,
        guidesSeen: ['welcome']
      });
    } catch {
      // non-blocking; localStorage mirror prevents re-pop on reload
    }
  }, [storageKey, user?._id, user?.isAdmin]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    if (mode === 'welcome') {
      void markWelcomeSeen();
    }
  }, [mode, markWelcomeSeen]);

  const handleSwitchToFullGuide = useCallback(() => {
    void markWelcomeSeen();
    setActiveTab(WELCOME_SLIDES[slideIndex]?.tab || getGuideTabForPath(location.pathname));
    setMode('guide');
  }, [markWelcomeSeen, slideIndex, location.pathname]);

  // Track active timer/race flag from PracticeSession & LiveRaceArena
  useEffect(() => {
    const onTimerActive = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      timerActiveRef.current = Boolean(detail?.active);
    };
    window.addEventListener('cubora_timer_active', onTimerActive as EventListener);
    return () => window.removeEventListener('cubora_timer_active', onTimerActive as EventListener);
  }, []);

  // Listen for explicit open triggers (Navbar ?, Settings Replay, inline page hints)
  useEffect(() => {
    const onOpenGuide = (e: Event) => {
      const detail = (e as CustomEvent<OpenGuideEventDetail>).detail;
      const nextMode: GuideMode = detail?.mode === 'welcome' ? 'welcome' : 'guide';
      const nextTab: GuideTabId = detail?.tab || getGuideTabForPath(location.pathname);

      setMode(nextMode);
      setActiveTab(nextTab);
      setSlideIndex(0);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_GUIDE_EVENT, onOpenGuide as EventListener);
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, onOpenGuide as EventListener);
  }, [location.pathname]);

  // Block background Spacebar / timer activation & lock scroll while modal is open
  useEffect(() => {
    if (!isOpen) {
      delete document.body.dataset.guideOpen;
      return;
    }

    document.body.dataset.guideOpen = 'true';
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      delete document.body.dataset.guideOpen;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, handleClose]);

  // First-time Welcome auto-open (strictly gated & persisted across reload)
  useEffect(() => {
    if (isAuthLoading || !user?._id) return;
    if (user.needsOnboarding || !user.avatar || user.isAdmin) return;
    if (timerActiveRef.current) return;
    if (hasAutoOpenedRef.current) return;

    const path = (location.pathname || '').toLowerCase();
    if (BLOCKED_AUTO_OPEN_PREFIXES.some((prefix) => path.startsWith(prefix))) {
      return;
    }

    if (checkedUserIdRef.current === user._id) return;

    try {
      if (localStorage.getItem(storageKey) === 'true') {
        checkedUserIdRef.current = user._id;
        return;
      }
    } catch {
      // fall through to API check
    }

    checkedUserIdRef.current = user._id;
    let cancelled = false;

    api
      .get('/settings')
      .then((res) => {
        if (cancelled) return;
        const alreadySeen = Boolean(res.data?.data?.hasSeenGuide);
        if (alreadySeen) {
          try {
            localStorage.setItem(storageKey, 'true');
          } catch {
            // ignore
          }
          return;
        }
        // Re-check all guards right before opening (route or timer might have changed during fetch)
        const currentPath = (window.location.pathname || '').toLowerCase();
        if (
          timerActiveRef.current ||
          BLOCKED_AUTO_OPEN_PREFIXES.some((prefix) => currentPath.startsWith(prefix))
        ) {
          return;
        }
        hasAutoOpenedRef.current = true;
        setMode('welcome');
        setSlideIndex(0);
        setIsOpen(true);
      })
      .catch(() => {
        // Silent failure: never disrupt user flow or double-pop on transient errors
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, user?._id, user?.needsOnboarding, user?.avatar, user?.isAdmin, location.pathname, storageKey]);

  const currentSection = useMemo(
    () => GUIDE_SECTIONS.find((s) => s.id === activeTab) || GUIDE_SECTIONS[0],
    [activeTab]
  );

  const currentSlide = WELCOME_SLIDES[slideIndex] || WELCOME_SLIDES[0];
  const isLastSlide = slideIndex >= WELCOME_SLIDES.length - 1;
  const SlideIcon = TAB_ICONS[currentSlide.tab] || Sparkles;
  const cameraTip = CAMERA_PERMISSION_TIPS[device.platform];

  const backdropTransition = prefersReducedMotion ? { duration: 0 } : { duration: 0.18 };
  const panelTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'welcome' ? 'Quick Start Welcome Guide' : 'How to Use Cubora'}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={backdropTransition}
            onClick={handleClose}
            className={clsx(
              'fixed inset-0',
              isDarkMode ? 'bg-black/65' : 'bg-slate-900/35',
              'backdrop-blur-sm'
            )}
          />

          {/* Modal Card */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={panelTransition}
            style={modalSurfaceStyle}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[680px] max-h-[90dvh] rounded-2xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl theme-tint-bg theme-tint-border border flex items-center justify-center shrink-0">
                  {mode === 'welcome' ? (
                    <Sparkles className="w-4 h-4 text-primary" />
                  ) : (
                    <HelpCircle className="w-4 h-4 text-primary" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight truncate">
                    {mode === 'welcome' ? 'Welcome to Cubora' : 'How to Use Cubora'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400 truncate">
                    {mode === 'welcome'
                      ? 'Quick start tailored to your device'
                      : 'Controls & tips for every module'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close guide"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Guide Tabs Strip (3x2 grid on mobile, single flush 6-col row on sm+) */}
            {mode === 'guide' && (
              <div className="shrink-0 px-4 py-2.5 sm:px-6 border-b border-slate-200/60 dark:border-white/[0.06]">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {GUIDE_SECTIONS.map((sec) => {
                    const Icon = TAB_ICONS[sec.id];
                    const active = sec.id === activeTab;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setActiveTab(sec.id)}
                        className={clsx(
                          'inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1.5 rounded-xl text-[10.5px] sm:text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap min-w-0',
                          active
                            ? 'bg-primary/12 border-primary/35 text-primary'
                            : 'bg-slate-100/70 dark:bg-white/[0.03] border-slate-200/60 dark:border-white/[0.07] text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span>{sec.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-5 pb-4 sm:px-6 sm:pt-5 sm:pb-5">
              {mode === 'welcome' ? (
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center shrink-0 mt-0.5">
                      <SlideIcon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-primary block">
                        {currentSlide.eyebrow}
                      </span>
                      <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5">
                        {currentSlide.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {currentSlide.bullets[activeView].map((line, idx) => (
                      <div
                        key={`${currentSlide.id}-${activeView}-${idx}`}
                        className="rounded-xl p-3.5 bg-slate-100/70 dark:bg-white/[0.035] border border-slate-200/70 dark:border-white/[0.08] flex items-start gap-3"
                      >
                        <span className="w-5 h-5 rounded-full bg-primary/15 text-primary font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-200 leading-relaxed">
                          {line}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    {WELCOME_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`Go to slide ${idx + 1}`}
                        onClick={() => setSlideIndex(idx)}
                        className={clsx(
                          'h-1.5 rounded-full transition-all cursor-pointer',
                          idx === slideIndex
                            ? 'w-6 bg-primary'
                            : 'w-1.5 bg-slate-300 dark:bg-white/20 hover:bg-slate-400 dark:hover:bg-white/35'
                        )}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5">
                  <div>
                    <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                      {currentSection.headline}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                      {currentSection.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {currentSection.cards[activeView].map((card, idx) => (
                      <div
                        key={`${currentSection.id}-${activeView}-${idx}`}
                        className="rounded-xl p-3.5 sm:p-4 bg-slate-100/70 dark:bg-white/[0.035] border border-slate-200/70 dark:border-white/[0.08] flex flex-col gap-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {card.title}
                          </h4>
                          {card.badge && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-primary/12 border border-primary/25 text-primary whitespace-nowrap">
                              {card.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                          {card.body}
                        </p>
                      </div>
                    ))}

                    {currentSection.sharedCards?.map((card, idx) => (
                      <div
                        key={`${currentSection.id}-shared-${idx}`}
                        className="rounded-xl p-3.5 sm:p-4 bg-slate-100/70 dark:bg-white/[0.035] border border-slate-200/70 dark:border-white/[0.08] flex flex-col gap-1.5"
                      >
                        <h4 className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white">
                          {card.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                          {card.body}
                        </p>
                      </div>
                    ))}

                    {currentSection.id === 'scanner' && (
                      <div className="rounded-xl p-3.5 sm:p-4 bg-amber-500/[0.07] border border-amber-500/25 flex items-start gap-2.5">
                        <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <h4 className="font-semibold text-xs text-amber-800 dark:text-amber-300">
                            {cameraTip.title}
                          </h4>
                          <p className="text-xs text-slate-700 dark:text-gray-200 mt-0.5 leading-relaxed">
                            {cameraTip.tip}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
              {mode === 'welcome' ? (
                <>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white px-2 py-1.5 transition-colors cursor-pointer"
                  >
                    Skip
                  </button>

                  <div className="flex items-center gap-2">
                    {slideIndex > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                        className="!w-auto h-9 px-3 text-xs font-semibold rounded-xl gap-1"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </Button>
                    )}

                    {isLastSlide ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleSwitchToFullGuide}
                          className="!w-auto h-9 px-3 text-xs font-semibold rounded-xl hidden sm:inline-flex"
                        >
                          Full Guide
                        </Button>
                        <Button
                          type="button"
                          variant="glow"
                          size="sm"
                          onClick={handleClose}
                          className="!w-auto h-9 px-4 text-xs font-bold rounded-xl gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Got It</span>
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="glow"
                        size="sm"
                        onClick={() => setSlideIndex((i) => Math.min(WELCOME_SLIDES.length - 1, i + 1))}
                        className="!w-auto h-9 px-4 text-xs font-bold rounded-xl gap-1"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSlideIndex(0);
                      setMode('welcome');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-[11px] font-semibold text-primary hover:bg-primary/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>Quick Start Tour</span>
                  </button>
                  <Button
                    type="button"
                    variant="glow"
                    size="sm"
                    onClick={handleClose}
                    className="!w-auto h-9 px-4 text-xs font-bold rounded-xl ml-auto"
                  >
                    Done
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
