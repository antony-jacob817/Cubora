import { useState, useEffect } from 'react';

export type NavMode = 'mobile-radial' | 'desktop-sidebar';
export type InputMode = 'touch' | 'keyboard';
export type DevicePlatform = 'ios' | 'android' | 'desktop';

export interface DeviceProfile {
  isTouchPrimary: boolean;
  hasTouch: boolean;
  isCompactNav: boolean;
  navMode: NavMode;
  inputMode: InputMode;
  platform: DevicePlatform;
}

function detectPlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  if (/iPad|iPhone|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

function computeDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      isTouchPrimary: false,
      hasTouch: false,
      isCompactNav: false,
      navMode: 'desktop-sidebar',
      inputMode: 'keyboard',
      platform: 'desktop'
    };
  }

  const isTouchPrimary = window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = isTouchPrimary || (navigator.maxTouchPoints || 0) > 0;
  const isCompactNav = window.innerWidth < 1024;

  return {
    isTouchPrimary,
    hasTouch,
    isCompactNav,
    navMode: isCompactNav ? 'mobile-radial' : 'desktop-sidebar',
    inputMode: isTouchPrimary ? 'touch' : 'keyboard',
    platform: detectPlatform()
  };
}

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => computeDeviceProfile());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const coarseQuery = window.matchMedia('(pointer: coarse)');
    let rafId = 0;

    const update = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = computeDeviceProfile();
        setProfile((prev) =>
          prev.isTouchPrimary === next.isTouchPrimary &&
          prev.hasTouch === next.hasTouch &&
          prev.isCompactNav === next.isCompactNav &&
          prev.navMode === next.navMode &&
          prev.inputMode === next.inputMode &&
          prev.platform === next.platform
            ? prev
            : next
        );
      });
    };

    update();
    window.addEventListener('resize', update, { passive: true });
    if (typeof coarseQuery.addEventListener === 'function') {
      coarseQuery.addEventListener('change', update);
    } else if (typeof coarseQuery.addListener === 'function') {
      coarseQuery.addListener(update);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', update);
      if (typeof coarseQuery.removeEventListener === 'function') {
        coarseQuery.removeEventListener('change', update);
      } else if (typeof coarseQuery.removeListener === 'function') {
        coarseQuery.removeListener(update);
      }
    };
  }, []);

  return profile;
}
