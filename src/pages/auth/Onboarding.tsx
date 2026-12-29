import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, AtSign, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthLayout, CuboraAuthBrand } from '@/components/auth/AuthLayout';
import { AVATAR_PRESETS } from '@/components/layout/AvatarSelectionModal';
import { DEFAULT_CUBORA_AVATAR, UserAvatar } from '@/components/ui/UserAvatar';
import { PageTransition } from '@/components/animations/PageTransition';
import { useAuth } from '@/context/AuthContext';
import { api, type ApiError } from '@/utils/api';
import { clsx } from 'clsx';

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

function suggestUsername(raw?: string): string {
  const cleaned = String(raw || 'cuber')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18);
  return cleaned.length >= 3 ? cleaned : 'cuber';
}

export default function Onboarding() {
  const { user, refetchUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(suggestUsername(user?.username || user?.name));
  const [selectedAvatar, setSelectedAvatar] = useState<string>(
    user?.avatar && user.avatar.startsWith('/Avatars/') ? user.avatar : DEFAULT_CUBORA_AVATAR
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (!user.needsOnboarding) {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (!name && user.name) setName(user.name);
    if (!username && (user.username || user.name)) {
      setUsername(suggestUsername(user.username || user.name));
    }
  }, [user, navigate, name, username]);

  const normalizedUsername = username.trim().toLowerCase();
  const usernameInvalid = normalizedUsername.length > 0 && !USERNAME_REGEX.test(normalizedUsername);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your display name.');
      return;
    }
    if (!USERNAME_REGEX.test(normalizedUsername)) {
      setError('Username must be 3–20 characters using lowercase letters, numbers, or underscores.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await api.post('/auth/complete-onboarding', {
        name: trimmedName,
        username: normalizedUsername,
        avatar: selectedAvatar || DEFAULT_CUBORA_AVATAR,
      });
      if (res.data?.success) {
        await refetchUser();
        navigate('/dashboard', { replace: true });
      } else {
        setError(res.data?.error || 'Could not complete profile setup.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Could not save your profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <AuthLayout maxWidthClass="max-w-[500px] mobile-landscape:max-w-[740px]">
        <div className="glass-panel rounded-2xl p-4 sm:p-6 mobile-landscape:p-4 w-full flex flex-col gap-3.5 mobile-landscape:gap-2.5 border border-slate-200/80 dark:border-white/10">
          <div className="flex flex-col items-center text-center gap-1.5 mobile-landscape:flex-row mobile-landscape:justify-between mobile-landscape:text-left mobile-landscape:gap-3">
            <div className="flex flex-col items-center mobile-landscape:flex-row gap-1.5 mobile-landscape:gap-2.5">
              <CuboraAuthBrand />
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full theme-tint-bg border theme-tint-border text-[9px] font-mono font-bold uppercase tracking-wider text-primary">
                <Sparkles className="w-2.5 h-2.5" /> Final Step
              </div>
            </div>
            <div className="space-y-0.5 mobile-landscape:text-right">
              <h1 className="font-display text-xl sm:text-2xl mobile-landscape:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                Complete your profile
              </h1>
              <p className="text-slate-500 dark:text-gray-400 text-xs mobile-landscape:text-[11px]">
                Pick your avatar, display name, and handle.
              </p>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/25 px-3 py-2 rounded-xl text-red-600 dark:text-red-400 text-xs text-left leading-normal">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3.5 mobile-landscape:grid mobile-landscape:grid-cols-12 mobile-landscape:gap-4 mobile-landscape:items-center text-left"
          >
            {/* Avatar Picker */}
            <div className="space-y-1.5 mobile-landscape:col-span-7">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block">
                Choose Your Avatar
              </label>
              <div className="grid grid-cols-4 gap-2 sm:gap-2.5 mobile-landscape:gap-1.5">
                {AVATAR_PRESETS.map((preset) => {
                  const isSelected = selectedAvatar === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedAvatar(preset.url);
                        if (error) setError(null);
                      }}
                      className={clsx(
                        'flex flex-col items-center gap-1 p-1.5 sm:p-2 mobile-landscape:p-1.5 rounded-xl border transition-[background-color,border-color,transform] duration-150 cursor-pointer min-w-0',
                        isSelected
                          ? 'theme-tint-bg border-primary ring-1 ring-primary/40 scale-[1.02]'
                          : 'bg-slate-100/70 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                      )}
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 mobile-landscape:w-10 mobile-landscape:h-10 rounded-xl overflow-hidden bg-slate-200/60 dark:bg-black/25 shrink-0">
                        <UserAvatar
                          src={preset.url}
                          name={preset.name}
                          alt={preset.name}
                          className="w-full h-full"
                        />
                      </div>
                      <span
                        className={clsx(
                          'text-[9px] sm:text-[10px] font-semibold truncate w-full text-center leading-tight',
                          isSelected ? 'text-primary' : 'text-slate-500 dark:text-gray-400'
                        )}
                      >
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 mobile-landscape:col-span-5 mobile-landscape:gap-2.5">
              <div className="space-y-2.5 mobile-landscape:space-y-2">
                <div className="space-y-1">
                  <label
                    htmlFor="onboard-name"
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                  >
                    Display Name
                  </label>
                  <AuthInput
                    id="onboard-name"
                    compact
                    icon={<User className="w-4 h-4" />}
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    disabled={isSubmitting}
                    maxLength={50}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="onboard-username"
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                  >
                    Username
                  </label>
                  <AuthInput
                    id="onboard-username"
                    compact
                    icon={<AtSign className="w-4 h-4" />}
                    type="text"
                    placeholder="cubing_pro"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20));
                      if (error) setError(null);
                    }}
                    error={usernameInvalid ? '3–20 chars: a–z, 0–9, _' : undefined}
                    disabled={isSubmitting}
                    required
                  />
                </div>
              </div>

              <Button
                variant="glow"
                fullWidth
                type="submit"
                disabled={isSubmitting || usernameInvalid}
                className="w-full h-10 mobile-landscape:h-9 min-h-[40px] mobile-landscape:min-h-[36px] py-0 rounded-xl text-sm font-semibold tracking-wide justify-center mt-0.5"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Saving profile...
                  </span>
                ) : (
                  'Continue to Cubora'
                )}
              </Button>
            </div>
          </form>
        </div>
      </AuthLayout>
    </PageTransition>
  );
}
