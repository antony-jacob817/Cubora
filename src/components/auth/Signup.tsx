import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, AtSign, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthLayout, CuboraAuthBrand } from '@/components/auth/AuthLayout';
import { OtpVerifyStep } from '@/components/auth/OtpVerifyStep';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { PageTransition } from '@/components/animations/PageTransition';
import { useAuth } from '@/context/AuthContext';
import { api, API_BASE_URL, type ApiError } from '@/utils/api';
import { evaluatePassword } from '@/utils/passwordPolicy';

const GoogleMark = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [devMode, setDevMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('Please fill in all required registration fields.');
      return;
    }

    if (trimmedUsername && !/^[a-z0-9_]{3,20}$/.test(trimmedUsername)) {
      setError('Username must be 3–20 characters using letters, numbers, or underscores.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const pwCheck = evaluatePassword(password, {
      email: trimmedEmail,
      username: trimmedUsername,
      name: trimmedName
    });
    if (!pwCheck.valid) {
      setError(pwCheck.message);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await api.post('/auth/register', {
        name: trimmedName,
        username: trimmedUsername || undefined,
        email: trimmedEmail,
        password,
      });

      if (response.data?.success && response.data?.requiresVerification) {
        setPendingEmail(response.data.email || trimmedEmail);
        setDevMode(Boolean(response.data.devMode));
      } else if (response.data?.success && response.data?.token) {
        await signup(response.data.token);
        navigate('/dashboard');
      } else {
        setError(response.data?.error || 'Registration failed.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to complete registration. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthStart = (provider: 'google' | 'wca') => {
    if (provider === 'google') {
      window.location.href = `${API_BASE_URL}/auth/google/start`;
    } else {
      window.location.href = `${API_BASE_URL}/auth/wca/start?mode=login`;
    }
  };

  return (
    <PageTransition>
      <AuthLayout maxWidthClass="max-w-[440px] mobile-landscape:max-w-[680px]">
        <div className="glass-panel rounded-2xl p-5 sm:p-6 mobile-landscape:p-4 w-full flex flex-col gap-3.5 mobile-landscape:gap-2.5 border border-slate-200/80 dark:border-white/10">
          {pendingEmail ? (
            <OtpVerifyStep
              email={pendingEmail}
              devMode={devMode}
              onVerified={async (token) => {
                await signup(token);
                navigate('/dashboard');
              }}
              onChangeEmail={() => {
                setPendingEmail(null);
                setDevMode(false);
              }}
            />
          ) : (
            <>
              <div className="flex flex-col items-center text-center gap-2 mobile-landscape:flex-row mobile-landscape:justify-between mobile-landscape:text-left mobile-landscape:gap-3">
                <CuboraAuthBrand />
                <div className="space-y-0.5 mobile-landscape:text-right">
                  <h1 className="font-display text-xl sm:text-2xl mobile-landscape:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                    Create an account
                  </h1>
                  <p className="text-slate-500 dark:text-gray-400 text-xs mobile-landscape:text-[11px]">
                    Join Cubora and start mastering the cube today.
                  </p>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/25 px-3 py-2 rounded-xl text-red-600 dark:text-red-400 text-xs text-left leading-normal">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form className="space-y-2.5 mobile-landscape:space-y-2" onSubmit={handleSubmit}>
                {/* Single row ONLY on desktop (lg:); stacked cleanly on mobile & tablet */}
                <div className="grid grid-cols-1 lg:grid-cols-2 mobile-landscape:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="signup-name"
                      className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                    >
                      Full Name
                    </label>
                    <AuthInput
                      id="signup-name"
                      compact
                      icon={<User className="w-4 h-4" />}
                      type="text"
                      placeholder="Your name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError(null);
                      }}
                      disabled={isLoading}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-username"
                      className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                    >
                      Username <span className="text-slate-400 dark:text-gray-500 font-normal normal-case tracking-normal">(optional)</span>
                    </label>
                    <AuthInput
                      id="signup-username"
                      compact
                      icon={<AtSign className="w-4 h-4" />}
                      type="text"
                      placeholder="handle"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError(null);
                      }}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="signup-email"
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                  >
                    Email
                  </label>
                  <AuthInput
                    id="signup-email"
                    compact
                    icon={<Mail className="w-4 h-4" />}
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    disabled={isLoading}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 mobile-landscape:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="signup-password"
                      className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                    >
                      Password
                    </label>
                    <AuthInput
                      id="signup-password"
                      compact
                      icon={<Lock className="w-4 h-4" />}
                      type="password"
                      placeholder="Min. 8 characters"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      disabled={isLoading}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-confirm-password"
                      className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                    >
                      Confirm Password
                    </label>
                    <AuthInput
                      id="signup-confirm-password"
                      compact
                      icon={<Lock className="w-4 h-4" />}
                      type="password"
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      disabled={isLoading}
                      required
                    />
                  </div>
                </div>

                <PasswordStrengthMeter
                  password={password}
                  context={{ email, username, name }}
                />

                <Button
                  variant="glow"
                  fullWidth
                  className="w-full h-10 mobile-landscape:h-9 min-h-[40px] mobile-landscape:min-h-[36px] py-0 rounded-xl text-sm font-semibold tracking-wide justify-center mt-0.5"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Sending code...
                    </span>
                  ) : (
                    'Create Account'
                  )}
                </Button>
              </form>

              <div className="relative flex items-center text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-widest select-none">
                <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
                <span className="px-3">Or continue with</span>
                <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
              </div>

              <div className="grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleOAuthStart('google')}
                  className="h-10 mobile-landscape:h-9 rounded-xl px-3 flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap min-w-0 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  <GoogleMark />
                  <span className="truncate">Google</span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleOAuthStart('wca')}
                  className="h-10 mobile-landscape:h-9 rounded-xl px-3 flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap min-w-0 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  <img
                    src="/wca-logo.png"
                    alt=""
                    aria-hidden="true"
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span className="truncate">WCA</span>
                </button>
              </div>

              <div className="flex flex-col mobile-landscape:flex-row mobile-landscape:items-center mobile-landscape:justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.07]">
                <p className="text-center text-xs text-slate-500 dark:text-gray-400">
                  Already have an account?{' '}
                  <Link to="/login" className="text-primary font-semibold hover:underline transition-colors">
                    Sign In
                  </Link>
                </p>

                <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400 dark:text-gray-500">
                  <Link to="/privacy" className="hover:text-slate-700 dark:hover:text-gray-300 transition-colors">
                    Privacy Policy
                  </Link>
                  <span aria-hidden="true">•</span>
                  <Link to="/terms" className="hover:text-slate-700 dark:hover:text-gray-300 transition-colors">
                    Terms of Service
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </AuthLayout>
    </PageTransition>
  );
}
