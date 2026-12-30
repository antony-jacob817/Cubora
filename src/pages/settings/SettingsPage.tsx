import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import {
  Bolt, Timer, Palette, Shield,
  Check, Loader2, LogOut, ChevronRight, ChevronDown,
  Trash2, AlertTriangle, X, Key, ShieldCheck,
  RefreshCw, ExternalLink, Link2, Unlink, MailCheck, HelpCircle
} from 'lucide-react';
import { openHowToUseGuide } from '@/data/howToUseGuide';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { PageTransition } from '@/components/animations/PageTransition';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type Theme, type Accent } from '@/context/ThemeContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, type ApiError } from '@/utils/api';
import { evaluatePassword } from '@/utils/passwordPolicy';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { clsx } from 'clsx';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }
};

interface UserSettings {
  preferredMethod: string;
  theme: string;
  timerInspection: boolean;
  smartCubeConnected: boolean;
  accent?: string;
  hasSeenGuide?: boolean;
  guidesSeen?: string[];
}

const METHODS = ['Beginner', 'Simplified CFOP', 'CFOP', 'Roux', 'ZZ'];
const COMING_SOON_PUZZLES = [
  '2×2×2 Cube',
  '4×4×4 Cube',
  '5×5×5 Cube',
  'Pyraminx',
  'Megaminx',
  '3×3×3 One-Handed',
  '3×3×3 Blindfolded',
  'Skewb',
  'Square-1',
  'Clock',
  '6×6×6 Cube',
  '7×7×7 Cube'
];
const THEMES = ['dark', 'light', 'system'];

export default function SettingsPage() {
  const { user, logout, refetchUser } = useAuth();
  const { theme: activeTheme, setTheme: setActiveTheme, accent: activeAccent, setAccent: setActiveAccent } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [wcaBanner, setWcaBanner] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [isLinkingWca, setIsLinkingWca] = useState(false);
  const [isSyncingWca, setIsSyncingWca] = useState(false);
  const [isUnlinkingWca, setIsUnlinkingWca] = useState(false);
  const [confirmUnlinkWca, setConfirmUnlinkWca] = useState(false);

  const [googleBanner, setGoogleBanner] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);
  const [isUnlinkingGoogle, setIsUnlinkingGoogle] = useState(false);
  const [confirmUnlinkGoogle, setConfirmUnlinkGoogle] = useState(false);

  const [isCubeDropdownOpen, setIsCubeDropdownOpen] = useState(false);
  const [cubeMessage, setCubeMessage] = useState<string | null>(null);
  const [smartCubeMessage, setSmartCubeMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<{
    preferredMethod: string;
    timerInspection: boolean;
    theme: Theme;
    accent: Accent;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Staged states for appearances
  const [stagedTheme, setStagedTheme] = useState<Theme>(activeTheme);
  const [stagedAccent, setStagedAccent] = useState<Accent>(activeAccent);

  useEffect(() => {
    setStagedTheme(activeTheme);
  }, [activeTheme]);

  useEffect(() => {
    setStagedAccent(activeAccent);
  }, [activeAccent]);

  // Derive staged dark mode
  const isStagedDark = stagedTheme === 'system'
    ? (typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true)
    : stagedTheme === 'dark';

  // Account deletion states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Change password states
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Handle ?wca=linked / ?wca_error=... and ?google=linked / ?google_error=... redirect feedback
  useEffect(() => {
    const wcaStatus = searchParams.get('wca');
    const wcaError = searchParams.get('wca_error');
    const googleStatus = searchParams.get('google');
    const googleError = searchParams.get('google_error');

    let changed = false;
    const next = new URLSearchParams(searchParams);

    if (wcaStatus === 'linked') {
      setWcaBanner({ kind: 'success', message: 'Your WCA account is now linked and verified.' });
      refetchUser();
      next.delete('wca');
      changed = true;
    } else if (wcaError) {
      const msg =
        wcaError === 'already_linked'
          ? 'This WCA account or email is already linked to another Cubora profile.'
          : wcaError;
      setWcaBanner({ kind: 'error', message: msg });
      next.delete('wca_error');
      changed = true;
    }

    if (googleStatus === 'linked') {
      setGoogleBanner({ kind: 'success', message: 'Your Google account is now linked for one-click sign-in.' });
      refetchUser();
      next.delete('google');
      changed = true;
    } else if (googleError) {
      const msg =
        googleError === 'already_linked'
          ? 'This Google account is already linked to another Cubora profile.'
          : googleError === 'email_in_use'
            ? 'That Google email belongs to a different Cubora account.'
            : googleError;
      setGoogleBanner({ kind: 'error', message: msg });
      next.delete('google_error');
      changed = true;
    }

    if (changed) {
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, refetchUser]);

  // Fetch settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.get('/settings');
        const data = res.data;
        if (data.success) {
          setSettings(data.data);
          const loadedTheme = (data.data.theme as Theme) || activeTheme;
          const loadedAccent = (data.data.accent as Accent) || activeAccent;
          if (data.data.theme) {
            setStagedTheme(loadedTheme);
          }
          if (data.data.accent) {
            setStagedAccent(loadedAccent);
          }
          setSavedSnapshot({
            preferredMethod: data.data.preferredMethod,
            timerInspection: Boolean(data.data.timerInspection),
            theme: loadedTheme,
            accent: loadedAccent
          });
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleLinkGoogle = async () => {
    if (isLinkingGoogle) return;
    setIsLinkingGoogle(true);
    setGoogleBanner(null);
    try {
      const res = await api.post('/auth/google/link-url');
      if (res.data?.success && res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setGoogleBanner({ kind: 'error', message: res.data?.error || 'Could not start Google linking.' });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setGoogleBanner({ kind: 'error', message: apiErr.message || 'Google linking is unavailable right now.' });
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (isUnlinkingGoogle) return;
    setIsUnlinkingGoogle(true);
    setGoogleBanner(null);
    try {
      const res = await api.delete('/auth/google/unlink');
      if (res.data?.success) {
        setConfirmUnlinkGoogle(false);
        await refetchUser();
        setGoogleBanner({ kind: 'success', message: 'Google account unlinked.' });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setGoogleBanner({ kind: 'error', message: apiErr.message || 'Could not unlink Google account.' });
      setConfirmUnlinkGoogle(false);
    } finally {
      setIsUnlinkingGoogle(false);
    }
  };

  const handleLinkWca = async () => {
    if (isLinkingWca) return;
    setIsLinkingWca(true);
    setWcaBanner(null);
    try {
      const res = await api.post('/auth/wca/link-url');
      if (res.data?.success && res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setWcaBanner({ kind: 'error', message: res.data?.error || 'Could not start WCA linking.' });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setWcaBanner({ kind: 'error', message: apiErr.message || 'WCA linking is unavailable right now.' });
    } finally {
      setIsLinkingWca(false);
    }
  };

  const handleSyncWca = async () => {
    if (isSyncingWca) return;
    setIsSyncingWca(true);
    setWcaBanner(null);
    try {
      const res = await api.post('/auth/wca/sync');
      if (res.data?.success) {
        await refetchUser();
        setWcaBanner({ kind: 'success', message: 'Official WCA 3x3 stats synced successfully.' });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setWcaBanner({ kind: 'error', message: apiErr.message || 'Failed to sync WCA stats.' });
    } finally {
      setIsSyncingWca(false);
    }
  };

  const handleUnlinkWca = async () => {
    if (isUnlinkingWca) return;
    setIsUnlinkingWca(true);
    setWcaBanner(null);
    try {
      const res = await api.delete('/auth/wca/unlink');
      if (res.data?.success) {
        setConfirmUnlinkWca(false);
        await refetchUser();
        setWcaBanner({ kind: 'success', message: 'WCA account unlinked.' });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setWcaBanner({ kind: 'error', message: apiErr.message || 'Could not unlink WCA account.' });
      setConfirmUnlinkWca(false);
    } finally {
      setIsUnlinkingWca(false);
    }
  };

  const handleSave = async (e?: React.MouseEvent<HTMLButtonElement>) => {
    if (!settings || isSaving) return;
    const rect = e?.currentTarget.getBoundingClientRect();
    const origin = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : undefined;
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      const res = await api.put('/settings', {
        ...settings,
        theme: stagedTheme,
        accent: stagedAccent
      });
      const data = res.data;

      await refetchUser();

      if (data.success) {
        setSettings(data.data);
        setSavedSnapshot({
          preferredMethod: data.data.preferredMethod,
          timerInspection: Boolean(data.data.timerInspection),
          theme: (data.data.theme as Theme) || stagedTheme,
          accent: (data.data.accent as Accent) || stagedAccent
        });
        setActiveTheme(stagedTheme, origin);
        setActiveAccent(stagedAccent);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const requiresDeletePassword = user?.hasPassword !== false;

  const handleDeleteAccount = async () => {
    if (requiresDeletePassword) {
      if (!deleteConfirmText) {
        setDeleteError('Please enter your current password to authorize deletion.');
        return;
      }
    } else if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Please type "DELETE" to authorize deletion.');
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const payload = requiresDeletePassword
        ? { currentPassword: deleteConfirmText }
        : { confirmText: deleteConfirmText.trim() };
      const res = await api.delete('/auth/delete', { data: payload });
      const data = res.data;
      if (data.success) {
        setIsDeleteModalOpen(false);
        setDeleteConfirmText('');
        logout();
        navigate('/');
      } else {
        setDeleteError(data.error || 'Failed to delete account.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setDeleteError(apiErr.message || 'A connection error occurred. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const isSettingInitialPassword = user?.hasPassword === false;

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!isSettingInitialPassword && !oldPassword) || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all required password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }
    const pwCheck = evaluatePassword(newPassword, {
      email: user?.email,
      username: user?.username,
      name: user?.name
    });
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.message);
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const payload = isSettingInitialPassword ? { newPassword } : { oldPassword, newPassword };
      const res = await api.put('/auth/change-password', payload);
      const data = res.data;
      if (data.success) {
        await refetchUser();
        setPasswordSuccess(
          isSettingInitialPassword
            ? 'Password set! You can now sign in with email or username too.'
            : 'Password updated successfully!'
        );
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setIsPasswordModalOpen(false), 1800);
      } else {
        setPasswordError(data.error || 'Failed to update password.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setPasswordError(apiErr.message || 'A network error occurred. Please try again.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const updateField = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    setSettings(prev => prev ? { ...prev, [key]: value } : prev);
  };

  const isDirty = useMemo(() => {
    if (!settings || !savedSnapshot) return false;
    return (
      settings.preferredMethod !== savedSnapshot.preferredMethod ||
      Boolean(settings.timerInspection) !== savedSnapshot.timerInspection ||
      stagedTheme !== savedSnapshot.theme ||
      stagedAccent !== savedSnapshot.accent
    );
  }, [settings, savedSnapshot, stagedTheme, stagedAccent]);

  if (isLoading) {
    return (
      <div className="w-full flex flex-col gap-5 sm:gap-6 px-1 sm:px-0">
        <div className="animate-pulse bg-slate-200 dark:bg-white/5 rounded-2xl h-10 w-48 mb-2" />
        <div className="animate-pulse bg-slate-200 dark:bg-white/5 rounded-2xl h-64 w-full" />
        <div className="animate-pulse bg-slate-200 dark:bg-white/5 rounded-2xl h-48 w-full" />
      </div>
    );
  }

  return (
    <PageTransition className="w-full flex flex-col gap-5 sm:gap-6 pb-12 min-h-[calc(100dvh-5rem)] px-1 sm:px-0 text-left">
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="flex flex-col gap-5 sm:gap-6 max-w-3xl w-full mx-auto">

        {/* --- ACTIONS HEADER PANEL --- */}
        <motion.div variants={itemVariants} className="flex flex-col gap-1 mb-1">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
              <Bolt className="w-7 h-7 sm:w-8 sm:h-8 text-primary shrink-0" /> Settings
            </h1>
            <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm mt-1 leading-relaxed">Manage your account, preferences, and timer configuration.</p>
          </div>
        </motion.div>



        {/* --- SECTION 1: CONNECTED ACCOUNTS & VERIFICATION --- */}
        <motion.div variants={itemVariants} className="glass-panel rounded-2xl overflow-hidden w-full">
          {/* Compact single-line header */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-900/[0.08] dark:border-[var(--border)] flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold leading-tight text-[var(--text-primary)] truncate">
                Connected Accounts
              </h2>
              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                Sign-in methods &amp; WCA verification
              </p>
            </div>
          </div>

          {(googleBanner || wcaBanner) && (
            <div className="px-4 pt-3.5 sm:px-5 space-y-2.5">
              {googleBanner && (
                <div
                  className={clsx(
                    'rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border',
                    googleBanner.kind === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-400'
                  )}
                >
                  <span>{googleBanner.message}</span>
                  <button
                    type="button"
                    onClick={() => setGoogleBanner(null)}
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    aria-label="Dismiss Google banner"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {wcaBanner && (
                <div
                  className={clsx(
                    'rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border',
                    wcaBanner.kind === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-400'
                  )}
                >
                  <span>{wcaBanner.message}</span>
                  <button
                    type="button"
                    onClick={() => setWcaBanner(null)}
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    aria-label="Dismiss banner"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3 clean divided rows — single-row alignment & calm action hierarchy */}
          <div className="divide-y divide-slate-900/[0.08] dark:divide-[var(--border)]">
            {/* Row 1 — Email */}
            <div className="p-4 sm:px-5 sm:py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl border border-slate-900/[0.08] dark:border-[var(--border)] bg-[var(--background)]/60 flex items-center justify-center shrink-0">
                    <MailCheck className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h4 className="text-sm font-semibold leading-tight text-[var(--text-primary)]">
                        Email
                      </h4>
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium leading-tight border shrink-0 whitespace-nowrap',
                          user?.emailVerified
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        )}
                      >
                        {user?.emailVerified ? (
                          <>
                            <Check className="w-2.5 h-2.5 shrink-0" /> Verified
                          </>
                        ) : (
                          'Unverified'
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 break-all sm:truncate">
                      {user?.email || 'No email on file'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2 — Google */}
            <div className="p-4 sm:px-5 sm:py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl border border-slate-900/[0.08] dark:border-[var(--border)] bg-[var(--background)]/60 flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h4 className="text-sm font-semibold leading-tight text-[var(--text-primary)]">
                        Google
                      </h4>
                      {user?.googleLinked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium leading-tight border shrink-0 whitespace-nowrap bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                          <Check className="w-2.5 h-2.5 shrink-0" /> Connected
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 break-words sm:truncate">
                      {user?.googleLinked ? 'One-click OAuth sign-in' : 'Not connected'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  {!user?.googleLinked ? (
                    <button
                      type="button"
                      onClick={handleLinkGoogle}
                      disabled={isLinkingGoogle}
                      className="h-8 px-3 rounded-lg border border-slate-900/10 dark:border-[var(--border)] bg-[var(--background)]/50 hover:bg-[var(--background)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isLinkingGoogle ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> Connecting...
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                          </svg>
                          <span>Connect</span>
                        </>
                      )}
                    </button>
                  ) : confirmUnlinkGoogle ? (
                    <>
                      <button
                        type="button"
                        onClick={handleUnlinkGoogle}
                        disabled={isUnlinkingGoogle}
                        className="h-8 px-2.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 transition-colors inline-flex items-center justify-center cursor-pointer"
                      >
                        {isUnlinkingGoogle ? 'Unlinking...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlinkGoogle(false)}
                        className="h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-slate-900/10 dark:border-[var(--border)] bg-transparent hover:bg-[var(--background)]/50 transition-colors inline-flex items-center justify-center cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={user?.hasPassword === false && !user?.wcaVerified}
                      title={
                        user?.hasPassword === false && !user?.wcaVerified
                          ? 'Set a password or link WCA first so you do not lose access.'
                          : 'Unlink Google account'
                      }
                      onClick={() => setConfirmUnlinkGoogle(true)}
                      className="h-8 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-slate-900/10 dark:border-[var(--border)] bg-transparent hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/35 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5 shrink-0" />
                      <span>Unlink</span>
                    </button>
                  )}
                </div>
              </div>
              {user?.googleLinked && user?.hasPassword === false && !user?.wcaVerified && (
                <p className="mt-2 pl-12 text-[11px] text-amber-600 dark:text-amber-400 sm:text-right sm:pl-0">
                  Set a password or link a verified WCA account before unlinking Google.
                </p>
              )}
            </div>

            {/* Row 3 — WCA */}
            <div className="p-4 sm:px-5 sm:py-4">
              <div
                className={clsx(
                  user?.wcaId
                    ? 'flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between'
                    : 'flex items-center justify-between gap-3'
                )}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl border border-slate-900/[0.08] dark:border-[var(--border)] bg-[var(--background)]/60 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h4 className="text-sm font-semibold leading-tight text-[var(--text-primary)]">
                        WCA
                      </h4>
                      {user?.wcaId && (
                        <a
                          href={`https://www.worldcubeassociation.org/persons/${encodeURIComponent(user.wcaId)}`}
                          target="_blank"
                          rel="noreferrer"
                          title={user.wcaVerified ? `Verified WCA Competitor (${user.wcaId})` : `View WCA Profile (${user.wcaId})`}
                          className={clsx(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium leading-tight border shrink-0 whitespace-nowrap transition-colors',
                            user.wcaVerified
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-slate-200/60 dark:bg-white/10 text-slate-700 dark:text-gray-200 border-slate-300/60 dark:border-white/15 hover:bg-slate-200 dark:hover:bg-white/15'
                          )}
                        >
                          {user.wcaVerified && <ShieldCheck className="w-2.5 h-2.5 shrink-0" />}
                          <span className="font-mono">{user.wcaId}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-80" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 break-words sm:truncate">
                      {user?.wcaId
                        ? `${user.wcaName || user.name}${user.wcaCountryIso2 ? ` • ${user.wcaCountryIso2.toUpperCase()}` : ''}`
                        : 'Not connected'}
                    </p>
                  </div>
                </div>

                <div
                  className={clsx(
                    'flex items-center gap-2 shrink-0 flex-wrap',
                    user?.wcaId && 'pl-12 sm:pl-0 sm:justify-end'
                  )}
                >
                  {!user?.wcaId ? (
                    <button
                      type="button"
                      onClick={handleLinkWca}
                      disabled={isLinkingWca}
                      className="h-8 px-3 rounded-lg border border-slate-900/10 dark:border-[var(--border)] bg-[var(--background)]/50 hover:bg-[var(--background)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isLinkingWca ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> Connecting...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>Connect</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleSyncWca}
                        disabled={isSyncingWca}
                        className="h-8 px-3 rounded-lg text-xs font-medium text-[var(--text-primary)] border border-slate-900/10 dark:border-[var(--border)] bg-[var(--background)]/50 hover:bg-[var(--background)] disabled:opacity-50 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className={clsx('w-3.5 h-3.5 shrink-0', isSyncingWca && 'animate-spin')} />
                        <span>{isSyncingWca ? 'Syncing...' : 'Sync PBs'}</span>
                      </button>

                      {confirmUnlinkWca ? (
                        <>
                          <button
                            type="button"
                            onClick={handleUnlinkWca}
                            disabled={isUnlinkingWca}
                            className="h-8 px-2.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 transition-colors inline-flex items-center justify-center cursor-pointer"
                          >
                            {isUnlinkingWca ? 'Unlinking...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUnlinkWca(false)}
                            className="h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-slate-900/10 dark:border-[var(--border)] bg-transparent hover:bg-[var(--background)]/50 transition-colors inline-flex items-center justify-center cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmUnlinkWca(true)}
                          className="h-8 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-slate-900/10 dark:border-[var(--border)] bg-transparent hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/35 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Unlink className="w-3.5 h-3.5 shrink-0" />
                          <span>Unlink</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* --- SECTION 2: CUBING PREFERENCES --- */}
        <motion.div variants={itemVariants} className="glass-panel p-4 sm:p-6 w-full">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0">
              <Bolt className="w-4 h-4 text-secondary" />
            </div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">Solving Target Preference</h2>
          </div>

          {/* NEW CUBE TYPE DROPDOWN */}
          <div className="w-full mb-6 relative">
            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2.5 block">Target Puzzle Size</label>
            <button
              type="button"
              onClick={() => setIsCubeDropdownOpen(!isCubeDropdownOpen)}
              className={clsx(
                "w-full px-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white transition-all min-h-[44px]",
                isCubeDropdownOpen ? "border-primary/50 shadow-[0_0_15px_var(--accent-glow)]" : "hover:bg-slate-100 dark:hover:bg-white/10"
              )}
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                3x3 Standard
              </div>
              <ChevronDown className={clsx("w-4 h-4 text-slate-500 transition-transform duration-300", isCubeDropdownOpen && "rotate-180")} />
            </button>

            {/* Absolute Positioned Dropdown Menu */}
            <AnimatePresence>
              {isCubeDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-[calc(100%+8px)] left-0 w-full max-h-72 overflow-y-auto bg-white dark:bg-[#181A1D] border border-slate-200 dark:border-white/10 rounded-xl shadow-xl z-50 py-1"
                >
                  {/* Active 3x3 Option */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCubeDropdownOpen(false);
                      setCubeMessage(null);
                    }}
                    className="w-full px-4 py-3 text-left flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white bg-primary/10"
                  >
                     <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                     3x3 Standard
                  </button>
                  
                  {/* Inactive Options */}
                  {COMING_SOON_PUZZLES.map(cube => (
                    <button
                      key={cube}
                      type="button"
                      onClick={() => {
                        setCubeMessage(`${cube} support is coming soon!`);
                        setIsCubeDropdownOpen(false);
                        setTimeout(() => setCubeMessage(null), 3000); // Clears message after 3 seconds
                      }}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-sm font-medium text-slate-500 dark:text-gray-400 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                         <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-gray-600 shrink-0"></span>
                         <span className="truncate">{cube}</span>
                      </div>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded shrink-0 whitespace-nowrap">Coming Soon</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Temporary Coming Soon Message Toast */}
            <AnimatePresence>
              {cubeMessage && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }} 
                  animate={{ opacity: 1, height: 'auto' }} 
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <p className="text-xs font-bold text-primary mt-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {cubeMessage}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* EXISTING TRACK METHOD GRID */}
          <div className="w-full">
            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2.5 block">Preferred Track Method</label>
            
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2 w-full">
              {METHODS.map((method, idx) => {
                const isLastOdd = METHODS.length % 2 === 1 && idx === METHODS.length - 1;
                const rem3 = METHODS.length % 3;
                const mdSpan =
                  rem3 === 2 && idx >= METHODS.length - 2
                    ? 'md:col-span-3'
                    : rem3 === 1 && idx === METHODS.length - 1
                      ? 'md:col-span-6'
                      : 'md:col-span-2';
                return (
                  <button
                    key={method}
                    onClick={() => updateField('preferredMethod', method)}
                    className={clsx(
                      'px-2 sm:px-4 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all border min-h-[44px] w-full',
                      isLastOdd ? 'col-span-2' : 'col-span-1',
                      mdSpan,
                      settings?.preferredMethod === method
                        ? 'bg-primary/20 text-primary border-primary/30 shadow-[0_0_15px_var(--accent-glow-intense)]'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-gray-400 border-slate-200 dark:border-white/10 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10'
                    )}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* --- SECTION 3: TIMER ARCHITECTURE CONFIGURATION --- */}
        <motion.div variants={itemVariants} className="glass-panel p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-tertiary/20 flex items-center justify-center">
              <Timer className="w-4 h-4 text-tertiary" />
            </div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">Timer Configuration</h2>
          </div>

          <div className="space-y-4">
            {/* Inspection Toggle */}
            <div className="flex items-center justify-between gap-4 p-4 bg-slate-50/50 dark:bg-white/[0.02] rounded-xl border border-slate-100 dark:border-white/5">
              <div>
                <h4 className="text-slate-900 dark:text-white text-sm font-bold">15-Second WCA Inspection</h4>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">Enable the 15-second inspection countdown before each solve.</p>
              </div>
              <button
                onClick={() => updateField('timerInspection', !settings?.timerInspection)}
                className={clsx(
                  "w-12 h-7 rounded-full transition-all duration-300 relative flex-shrink-0",
                  settings?.timerInspection ? "bg-primary shadow-[0_0_10px_rgba(59,130,246,0.4)]" : "bg-slate-200 dark:bg-white/10"
                )}
              >
                <div className={clsx(
                  "w-5 h-5 rounded-full bg-white absolute top-1 transition-all duration-300 shadow-md",
                  settings?.timerInspection ? "left-6" : "left-1"
                )} />
              </button>
            </div>

            {/* Smart Cube Toggle */}
            <div className="relative">
              <div className="flex items-center justify-between gap-4 p-4 bg-slate-50/50 dark:bg-white/[0.02] rounded-xl border border-slate-100 dark:border-white/5 opacity-80">
                <div>
                  <h4 className="text-slate-900 dark:text-white text-sm font-bold flex items-center gap-2">
                    Smart Cube Connection
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">Enable Bluetooth smart cube integration for automatic move tracking.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSmartCubeMessage('Bluetooth Smart Cube support is coming soon!');
                    setTimeout(() => setSmartCubeMessage(null), 3000);
                  }}
                  // Locked in the "off" visual state
                  className="w-12 h-7 rounded-full transition-all duration-300 relative flex-shrink-0 bg-slate-200 dark:bg-white/10"
                >
                  <div className="w-5 h-5 rounded-full bg-white absolute top-1 left-1 transition-all duration-300 shadow-md" />
                </button>
              </div>

              {/* Animated Coming Soon Message */}
              <AnimatePresence>
                {smartCubeMessage && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }} 
                    animate={{ opacity: 1, height: 'auto' }} 
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden px-1"
                  >
                    <p className="text-xs font-bold text-tertiary mt-2 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
                      {smartCubeMessage}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>

        {/* --- SECTION 4: COSMETIC RUNTIME APPEARANCE PREVIEW --- */}
        <motion.div variants={itemVariants} className="glass-panel p-4 sm:p-6 w-full">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-orange-500" />
            </div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">Workspace HUD Aesthetic</h2>
          </div>

          <div className="space-y-5 sm:space-y-6 w-full">
            {/* Live Dashboard Preview Grid Panel wrapper */}
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2.5 block">Fluid Theme Mock Preview</label>

              <div
                className={clsx(
                  "relative w-full h-[220px] rounded-2xl border overflow-hidden transition-all duration-500 shadow-md p-3 flex gap-2.5",
                  isStagedDark
                    ? "bg-[#111315] border-white/5 text-[#F5F7FA]"
                    : "bg-[#DCDFE2] border-white/40 text-[#0F172A]"
                )}
              >
                {/* Background AI Glow replication inside the miniature preview */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-30 transition-all duration-500"
                  style={{
                    background: isStagedDark
                      ? `radial-gradient(circle at 50% 30%, ${stagedAccent === 'blue' ? 'rgba(37, 99, 235, 0.4)' :
                        stagedAccent === 'purple' ? 'rgba(124, 58, 237, 0.4)' :
                          stagedAccent === 'graphite' ? 'rgba(113, 113, 122, 0.4)' :
                            'rgba(31, 41, 55, 0.5)'
                      } 0%, transparent 70%)`
                      : `radial-gradient(circle at 50% 30%, ${stagedAccent === 'blue' ? 'rgba(37, 99, 235, 0.25)' :
                        stagedAccent === 'purple' ? 'rgba(124, 58, 237, 0.25)' :
                          stagedAccent === 'graphite' ? 'rgba(113, 113, 122, 0.25)' :
                            'rgba(31, 41, 55, 0.3)'
                      } 0%, transparent 70%)`
                  }}
                />

                {/* Left Mini Sidebar */}
                <div
                  className={clsx(
                    "w-12 h-full rounded-xl border flex flex-col items-center py-2.5 gap-2.5 transition-all duration-300 relative z-10",
                    isStagedDark
                      ? "bg-[#181A1D]/80 border-white/5"
                      : "bg-[#F0F4F8]/35 border-white/40 backdrop-blur-md"
                  )}
                >
                  {/* Cubora Mini Logo */}
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold text-white shadow-sm transition-all duration-300"
                    style={{
                      background:
                        stagedAccent === 'blue' ? 'linear-gradient(135deg, #3B82F6, #1D4ED8)' :
                          stagedAccent === 'purple' ? 'linear-gradient(135deg, #8B5CF6, #6D28D9)' :
                            stagedAccent === 'graphite' ? 'linear-gradient(135deg, #a1a1aa, #3f3f46)' :
                              'linear-gradient(135deg, #4B5563, #111827)'
                    }}
                  >
                    C
                  </div>
                  {/* Sidebar Items */}
                  <div className="flex flex-col gap-1.5 w-full px-2 mt-2">
                    {[1, 2, 3, 4].map(idx => (
                      <div
                        key={idx}
                        className={clsx(
                          "h-5 rounded-md flex items-center justify-center transition-colors",
                          idx === 1
                            ? (stagedAccent === 'blue' ? "bg-blue-600/20 text-blue-500" :
                              stagedAccent === 'purple' ? "bg-purple-600/20 text-purple-500" :
                                stagedAccent === 'graphite' ? "bg-zinc-500/20 text-zinc-400" :
                                  "bg-slate-700/20 text-slate-400")
                            : "text-slate-400"
                        )}
                      >
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor: idx === 1
                              ? (stagedAccent === 'blue' ? "#3B82F6" :
                                stagedAccent === 'purple' ? "#8B5CF6" :
                                  stagedAccent === 'graphite' ? "#71717a" :
                                    "#4B5563")
                              : (isStagedDark ? "rgba(255,255,255,0.15)" : "rgba(15,23,42,0.15)")
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Area (Navbar + Grid) */}
                <div className="flex-1 h-full flex flex-col gap-2 relative z-10">
                  {/* Mini Navbar */}
                  <div
                    className={clsx(
                      "w-full h-8 rounded-lg border flex items-center justify-between px-3 transition-all duration-300",
                      isStagedDark
                        ? "bg-[#181A1D]/50 border-white/5"
                        : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <div className="w-10 h-2 rounded bg-slate-400/35" />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3.5 h-3.5 rounded-full bg-slate-400/20" />
                      <div className="w-3.5 h-3.5 rounded-full bg-slate-400/20" />
                      <div className="w-4 h-4 rounded-full bg-slate-400/35" />
                    </div>
                  </div>

                  {/* Mini Cards Grid */}
                  <div className="flex-1 overflow-hidden flex flex-col gap-2">
                    {/* Header line & Action */}
                    <div className="flex items-center justify-between px-1">
                      <div className="w-16 h-3 rounded bg-slate-500/40" />
                      <div
                        className="w-14 h-4 rounded-md shadow-sm transition-all duration-300"
                        style={{
                          background:
                            stagedAccent === 'blue' ? 'linear-gradient(135deg, #3B82F6, #1D4ED8)' :
                              stagedAccent === 'purple' ? 'linear-gradient(135deg, #8B5CF6, #6D28D9)' :
                                stagedAccent === 'graphite' ? 'linear-gradient(135deg, #a1a1aa, #3f3f46)' :
                                  'linear-gradient(135deg, #4B5563, #111827)'
                        }}
                      />
                    </div>

                    {/* Top Widgets Grid */}
                    <div className="grid grid-cols-3 gap-2">
                      {/* Solve Streak Card */}
                      <div
                        className={clsx(
                          "p-1.5 rounded-lg border flex flex-col gap-1 transition-all duration-300",
                          isStagedDark
                            ? "bg-[#181A1D]/60 border-white/5"
                            : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 rounded bg-orange-500/25 flex items-center justify-center">
                            <div className="w-1 h-1 bg-orange-500 rounded-full" />
                          </div>
                          <div className="w-6 h-1 rounded bg-slate-450/40" />
                        </div>
                        <div className="w-8 h-2 rounded bg-slate-400/50 mt-0.5" />
                      </div>

                      {/* Global Average Card */}
                      <div
                        className={clsx(
                          "p-1.5 rounded-lg border flex flex-col gap-1 transition-all duration-300",
                          isStagedDark
                            ? "bg-[#181A1D]/60 border-white/5"
                            : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <div
                            className="w-3 h-3 rounded flex items-center justify-center"
                            style={{
                              backgroundColor:
                                stagedAccent === 'blue' ? 'rgba(37, 99, 235, 0.2)' :
                                  stagedAccent === 'purple' ? 'rgba(124, 58, 237, 0.2)' :
                                    stagedAccent === 'graphite' ? 'rgba(113, 113, 122, 0.2)' :
                                      'rgba(75, 85, 99, 0.2)'
                            }}
                          >
                            <div
                              className="w-1 h-1 rounded-full"
                              style={{
                                backgroundColor:
                                  stagedAccent === 'blue' ? '#3B82F6' :
                                    stagedAccent === 'purple' ? '#8B5CF6' :
                                      stagedAccent === 'graphite' ? '#71717a' :
                                        '#4B5563'
                              }}
                            />
                          </div>
                          <div className="w-8 h-1 rounded bg-slate-450/40" />
                        </div>
                        <div className="w-6 h-2 rounded bg-slate-400/50 mt-0.5" />
                      </div>

                      {/* Daily Challenge Card */}
                      <div
                        className={clsx(
                          "p-1.5 rounded-lg border flex flex-col gap-1 transition-all duration-300",
                          isStagedDark
                            ? "bg-[#181A1D]/60 border-white/5"
                            : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 rounded bg-purple-500/20 flex items-center justify-center">
                            <div className="w-1 h-1 bg-purple-500 rounded-full" />
                          </div>
                          <div className="w-7 h-1 rounded bg-slate-450/40" />
                        </div>
                        <div className="w-9 h-2 rounded bg-slate-400/50 mt-0.5" />
                      </div>
                    </div>

                    {/* Bottom row cards: wide Performance Trend SVG graph & AI Coach */}
                    <div className="grid grid-cols-3 gap-2 flex-1 min-h-0">
                      {/* Trend Card with Real Accent SVG */}
                      <div
                        className={clsx(
                          "col-span-2 p-2 rounded-lg border flex flex-col gap-1.5 transition-all duration-300 min-h-0",
                          isStagedDark
                            ? "bg-[#181A1D]/60 border-white/5"
                            : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="w-16 h-1.5 rounded bg-slate-450/45" />
                          <div className="w-8 h-2 rounded bg-slate-400/20" />
                        </div>
                        {/* Interactive SVG Chart representing the stats */}
                        <div className="flex-1 w-full overflow-hidden relative min-h-0 mt-0.5">
                          <svg className="w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id={`previewGrad-${stagedAccent}`} x1="0" y1="0" x2="0" y2="1">
                                <stop
                                  offset="0%"
                                  stopColor={
                                    stagedAccent === 'blue' ? '#3B82F6' :
                                      stagedAccent === 'purple' ? '#8B5CF6' :
                                        stagedAccent === 'graphite' ? '#71717a' :
                                          '#4B5563'
                                  }
                                  stopOpacity="0.4"
                                />
                                <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                              </linearGradient>
                            </defs>
                            {/* Area fill */}
                            <path
                              d="M0,35 Q15,10 30,28 T60,8 T90,20 T100,12 L100,40 L0,40 Z"
                              fill={`url(#previewGrad-${stagedAccent})`}
                            />
                            {/* Line path */}
                            <path
                              d="M0,35 Q15,10 30,28 T60,8 T90,20 T100,12"
                              fill="none"
                              stroke={
                                stagedAccent === 'blue' ? '#3B82F6' :
                                  stagedAccent === 'purple' ? '#8B5CF6' :
                                    stagedAccent === 'graphite' ? '#71717a' :
                                      '#1F2937'
                              }
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      </div>

                      {/* AI Coach Mini Card */}
                      <div
                        className={clsx(
                          "p-2 rounded-lg border flex flex-col gap-1.5 transition-all duration-300 min-h-0",
                          isStagedDark
                            ? "bg-[#181A1D]/60 border-white/5"
                            : "bg-[#F0F4F8]/35 border-white/45 backdrop-blur-md"
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <div
                            className="w-3.5 h-3.5 rounded flex items-center justify-center text-[7px] text-white font-bold"
                            style={{
                              backgroundColor:
                                stagedAccent === 'blue' ? '#3B82F6' :
                                  stagedAccent === 'purple' ? '#8B5CF6' :
                                    stagedAccent === 'graphite' ? '#71717a' :
                                      '#1f2937'
                            }}
                          >
                            AI
                          </div>
                          <div className="w-10 h-1.5 rounded bg-slate-450/45" />
                        </div>
                        <div className="flex flex-col gap-1 mt-1">
                          <div className="w-full h-1 rounded bg-slate-400/25" />
                          <div className="w-full h-1 rounded bg-slate-400/25" />
                          <div
                            className="w-[85%] h-1 rounded transition-colors"
                            style={{
                              backgroundColor:
                                stagedAccent === 'blue' ? 'rgba(59, 130, 246, 0.4)' :
                                  stagedAccent === 'purple' ? 'rgba(139, 92, 246, 0.4)' :
                                    stagedAccent === 'graphite' ? 'rgba(113, 113, 122, 0.4)' :
                                      'rgba(75, 85, 99, 0.4)'
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Theme Selector Tab Button Row */}
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2.5 block">Theme Preset Node</label>
              <div className="flex gap-2 w-full">
                {THEMES.map(theme => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => setStagedTheme(theme as any)}
                    className={clsx(
                      "flex-1 px-3 py-2.5 rounded-xl text-xs font-bold capitalize transition-all border min-h-[44px]",
                      stagedTheme === theme
                        ? "bg-primary/20 text-primary border-primary/30 shadow-[0_0_15px_var(--accent-glow-intense)]"
                        : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-gray-500 border-slate-200 dark:border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10"
                    )}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </div>

            {/* Concentric-Ring Accent Color Selectors Grid */}
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3 block">HUD Runtime Accent Color</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
                {[
                  { id: 'graphite', name: 'Graphite', bg: 'bg-zinc-500', glow: 'shadow-[0_0_15px_rgba(113,113,122,0.4)]', ringColor: 'border-zinc-500' },
                  { id: 'blue', name: 'Electric Blue', bg: 'bg-blue-600', glow: 'shadow-[0_0_15px_rgba(37,99,235,0.4)]', ringColor: 'border-blue-600' },
                  { id: 'purple', name: 'Deep Purple', bg: 'bg-purple-600', glow: 'shadow-[0_0_15px_rgba(124,58,237,0.4)]', ringColor: 'border-purple-600' },
                  { id: 'matte-black', name: 'Matte Black', bg: 'bg-slate-800 dark:bg-black', glow: 'shadow-[0_0_15px_rgba(31,41,55,0.4)]', ringColor: 'border-slate-800 dark:border-white/40' }
                ].map((acc) => {
                  const isActive = stagedAccent === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setStagedAccent(acc.id as any)}
                      className={clsx(
                        "flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all duration-300 relative group min-h-[96px] w-full",
                        isActive
                          ? "bg-slate-100/50 dark:bg-white/5 border-slate-200 dark:border-white/20 scale-[1.02]"
                          : "bg-transparent border-transparent hover:border-slate-200 dark:hover:border-white/10 hover:bg-slate-100/30 dark:hover:bg-white/[0.02]"
                      )}
                    >
                      <div className={clsx(
                        "w-11 h-11 rounded-full border-2 flex items-center justify-center transition-all duration-300 relative shrink-0",
                        isActive ? `${acc.ringColor} ${acc.glow}` : "border-slate-200 dark:border-white/10 sm:group-hover:scale-105"
                      )}>
                        <div className={clsx("w-6 h-6 rounded-full transition-transform duration-300", acc.bg, isActive ? "scale-90" : "sm:group-hover:scale-95")} />
                        {isActive && (
                          <div className="absolute inset-0.5 rounded-full border border-dashed border-white/50 animate-[spin_8s_linear_infinite] pointer-events-none" />
                        )}
                      </div>
                      <span className={clsx("text-[11px] font-bold transition-colors truncate w-full text-center mt-1", isActive ? "text-slate-900 dark:text-white" : "text-slate-400 dark:text-gray-500 sm:group-hover:text-slate-600 sm:dark:group-hover:text-gray-300")}>
                        {acc.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>

        {/* --- HELP & GUIDE --- */}
        <motion.div variants={itemVariants} className="glass-panel p-4 sm:p-6 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
                <HelpCircle className="w-4 h-4 text-primary" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                  Help &amp; Quick Start
                </h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Review device-aware controls for timer, scanning, solver, and racing.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => openHowToUseGuide({ mode: 'welcome' })}
              className="!w-full sm:!w-auto h-9 px-4 text-xs font-semibold rounded-xl gap-1.5 shrink-0 justify-center"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Replay How-to-Use Guide</span>
            </Button>
          </div>
        </motion.div>

        {/* --- SECTION 5: ACCOUNT DELETION ZONE --- */}
        <motion.div variants={itemVariants} className="glass-panel p-4 sm:p-6 w-full">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-red-500" />
            </div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">Danger Configuration Matrix</h2>
          </div>

          <div className="space-y-2 w-full">
            <button
              onClick={() => {
                setOldPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPasswordError(null);
                setPasswordSuccess(null);
                setIsPasswordModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 bg-slate-50/50 dark:bg-white/[0.01] rounded-xl border border-slate-100 dark:border-white/5 sm:hover:bg-slate-100/50 sm:dark:hover:bg-white/5 transition-colors group min-h-[52px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Key className="w-5 h-5 text-primary shrink-0" />
                <span className="text-slate-900 dark:text-white text-xs sm:text-sm font-bold truncate">
                  {isSettingInitialPassword ? 'Set Password' : 'Change Password'}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-gray-500 sm:group-hover:text-slate-900 sm:dark:group-hover:text-white transition-colors shrink-0" />
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-between p-4 bg-slate-50/50 dark:bg-white/[0.01] rounded-xl border border-slate-100 dark:border-white/5 sm:hover:bg-slate-100/50 sm:dark:hover:bg-white/5 transition-colors group min-h-[52px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <LogOut className="w-5 h-5 text-red-400 shrink-0" />
                <span className="text-slate-900 dark:text-white text-xs sm:text-sm font-bold truncate">Terminate Session</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-gray-500 sm:group-hover:text-slate-900 sm:dark:group-hover:text-white transition-colors shrink-0" />
            </button>

            <button
              onClick={() => {
                setDeleteConfirmText('');
                setDeleteError(null);
                setIsDeleteModalOpen(true);
              }}
              className="w-full flex items-center justify-between p-4 bg-red-500/5 rounded-xl border border-red-500/10 sm:hover:bg-red-500/10 sm:hover:border-red-500/20 transition-colors group min-h-[52px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Trash2 className="w-5 h-5 text-red-500 shrink-0" />
                <span className="text-red-500 text-xs sm:text-sm font-bold truncate">Purge Account Permanently</span>
              </div>
              <ChevronRight className="w-4 h-4 text-red-500/50 sm:group-hover:text-red-500 transition-colors shrink-0" />
            </button>
          </div>
        </motion.div>

        {/* Sticky Unsaved Changes Bar — centered inside the cards column on desktop and mobile */}
        <AnimatePresence>
          {(isDirty || isSaving || saveSuccess) && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 z-40 w-full flex justify-center pointer-events-none"
            >
              <div className="pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2 w-auto max-w-full rounded-2xl bg-white/90 dark:bg-[#181A1D]/90 backdrop-blur-xl [-webkit-backdrop-filter:blur(24px)] border border-slate-200/80 dark:border-white/10 shadow-2xl shadow-black/20">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={clsx(
                      'w-2 h-2 rounded-full shrink-0',
                      saveSuccess && !isDirty ? 'bg-emerald-500' : 'bg-amber-500'
                    )}
                  />
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate">
                    {saveSuccess && !isDirty ? 'All changes saved' : 'Unsaved changes'}
                  </span>
                </div>
                <Button
                  variant="glow"
                  size="sm"
                  onClick={handleSave}
                  disabled={isSaving || (saveSuccess && !isDirty)}
                  className="!w-auto h-9 px-3.5 text-xs font-bold uppercase tracking-wider shrink-0 whitespace-nowrap"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : saveSuccess && !isDirty ? <Check className="w-3.5 h-3.5 shrink-0" /> : null}
                  {isSaving ? 'Saving...' : saveSuccess && !isDirty ? 'Saved!' : 'Save Changes'}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </motion.div>

      {/* Account Deletion Modal (Portal Attachment Shield) */}
      {createPortal(
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          className="max-w-md p-5 xs:p-6 sm:p-8 flex flex-col gap-5 sm:gap-6"
        >
          <button
            onClick={() => setIsDeleteModalOpen(false)}
            className="absolute top-4 right-3 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-655 dark:text-gray-500 dark:hover:text-white transition-colors z-10"
            aria-label="Close modal content"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 text-red-500 text-left">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/15 shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">Delete Account</h3>
              <p className="text-[11px] text-red-500 dark:text-red-400 font-mono tracking-wide">PERMANENT DESTRUCTION ACTION</p>
            </div>
          </div>

          <div className="text-xs sm:text-sm text-slate-600 dark:text-gray-400 space-y-2 text-left leading-relaxed">
            <p>Deleting your profile clears all historical solvers splits, AI coach roadmaps, verified session logs, community threads, and personalization settings.</p>
            <p className="text-xs font-bold text-slate-450 dark:text-gray-500 bg-black/5 dark:bg-white/[0.02] p-2 rounded-lg border border-slate-200 dark:border-white/5">
              {requiresDeletePassword ? (
                <>Enter your current account password below to authorize permanent deletion.</>
              ) : (
                <>Type <span className="text-red-500 font-mono font-bold select-all">DELETE</span> below to execute account termination. (Case-Sensitive)</>
              )}
            </p>
          </div>

          <div>
            {/* Text-base size configuration layout blocks forced safari zoom shunts */}
            <input
              type={requiresDeletePassword ? 'password' : 'text'}
              placeholder={requiresDeletePassword ? 'Enter your current password to confirm' : 'Type DELETE'}
              autoComplete={requiresDeletePassword ? 'current-password' : 'off'}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="w-full bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-base md:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-red-500 transition-colors placeholder-slate-400 dark:placeholder-gray-600 font-mono tracking-wider min-h-[44px]"
            />
          </div>

          {deleteError && (
            <div className="text-xs font-bold text-red-500 dark:text-red-400 bg-red-500/10 px-4 py-2.5 rounded-xl border border-red-500/10 text-left">
              {deleteError}
            </div>
          )}

          <div className="flex gap-3 mt-1 w-full">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteModalOpen(false)}
              className="flex-1 rounded-xl h-11 min-h-[44px] text-xs font-bold"
            >
              Cancel
            </Button>
            <button
              disabled={
                (requiresDeletePassword ? !deleteConfirmText : deleteConfirmText !== 'DELETE') ||
                isDeleting
              }
              onClick={handleDeleteAccount}
              className="flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-40 disabled:hover:bg-red-500 text-white rounded-xl h-11 min-h-[44px] text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
            >
              {isDeleting ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Purging...</>
              ) : (
                'Delete Forever'
              )}
            </button>
          </div>
        </Modal>,
        document.body
      )}

      {/* Change Password Modal */}
      {createPortal(
        <Modal
          isOpen={isPasswordModalOpen}
          onClose={() => setIsPasswordModalOpen(false)}
          className="max-w-md p-5 xs:p-6 sm:p-8 flex flex-col gap-5 sm:gap-6"
        >
          <button
            onClick={() => setIsPasswordModalOpen(false)}
            className="absolute top-4 right-3 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-white transition-colors z-10"
            aria-label="Close modal content"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 text-left">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/15 shrink-0">
              <Key className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                {isSettingInitialPassword ? 'Set Password' : 'Change Password'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-gray-400 font-mono tracking-wide">
                {isSettingInitialPassword ? 'ADD EMAIL LOGIN CREDENTIAL' : 'SECURE YOUR ACCOUNT'}
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-4 text-left">
            {!isSettingInitialPassword && (
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1.5 block">Old Password</label>
                <Input
                  type="password"
                  placeholder="Enter old password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[16px] sm:text-sm"
                  required
                />
              </div>
            )}

            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1.5 block">New Password</label>
              <Input
                type="password"
                placeholder="Enter new password (min. 8 chars)"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                className="w-full bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[16px] sm:text-sm"
                required
              />
              <PasswordStrengthMeter
                password={newPassword}
                context={{ email: user?.email, username: user?.username, name: user?.name }}
                className="mt-2"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1.5 block">Confirm New Password</label>
              <Input
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[16px] sm:text-sm"
                required
              />
            </div>

            {passwordError && (
              <div className="text-xs font-bold text-red-500 dark:text-red-400 bg-red-500/10 px-4 py-2.5 rounded-xl border border-red-500/10">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="text-xs font-bold text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-500/10">
                {passwordSuccess}
              </div>
            )}

            <div className="flex gap-3 mt-5 w-full">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsPasswordModalOpen(false)}
                className="flex-1 rounded-xl h-11 min-h-[44px] text-xs font-bold"
              >
                Cancel
              </Button>
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="flex-1 bg-primary hover:bg-primary/90 disabled:opacity-40 text-white rounded-xl h-11 min-h-[44px] text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
              >
                {isUpdatingPassword ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Updating...</>
                ) : (
                  'Update Password'
                )}
              </button>
            </div>
          </form>
        </Modal>,
        document.body
      )}

    </PageTransition>
  );
}