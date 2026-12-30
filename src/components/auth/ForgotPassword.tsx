import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock, ArrowLeft, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AuthInput } from '@/components/auth/AuthInput';
import { AuthLayout, CuboraAuthBrand } from '@/components/auth/AuthLayout';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { PageTransition } from '@/components/animations/PageTransition';
import { api, type ApiError } from '@/utils/api';
import { evaluatePassword } from '@/utils/passwordPolicy';

const OTP_LENGTH = 6;

export default function ForgotPassword() {
  const [step, setStep] = useState<'email' | 'verify' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (step === 'verify') {
      inputRefs.current[0]?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleRequestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const res = await api.post('/auth/forgot-password', { email: cleanEmail });
      setEmail(cleanEmail);
      setStep('verify');
      setCooldown(60);
      setDigits(Array(OTP_LENGTH).fill(''));
      setInfo(
        res.data?.devMode
          ? 'Dev mode: Check the backend terminal for your 6-digit reset code.'
          : res.data?.message || 'If an account exists for that email, a 6-digit reset code has been sent.'
      );
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Could not request reset code right now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (cleaned.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      cleaned.slice(0, OTP_LENGTH).split('').forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      inputRefs.current[Math.min(cleaned.length, OTP_LENGTH - 1)]?.focus();
      setError(null);
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    setError(null);
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      setDigits((prev) => {
        const next = [...prev];
        next[index - 1] = '';
        return next;
      });
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((d, i) => {
      next[i] = d;
    });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    setError(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== OTP_LENGTH) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    const pwCheck = evaluatePassword(newPassword, { email });
    if (!pwCheck.valid) {
      setError(pwCheck.message);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const res = await api.post('/auth/reset-password', {
        email,
        otp,
        newPassword,
      });
      if (res.data?.success) {
        setStep('done');
      } else {
        setError(res.data?.error || 'Could not reset password.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Invalid or expired reset code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PageTransition>
      <AuthLayout>
        <div className="glass-panel rounded-2xl p-6 sm:p-8 w-full flex flex-col gap-5 border border-slate-200/80 dark:border-white/10">
          <div className="flex flex-col items-center text-center gap-2.5">
            <CuboraAuthBrand />
            {step === 'done' ? (
              <div className="space-y-1.5 pt-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Password reset
                </h1>
                <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm">
                  Your password has been updated. Sign in with your new credentials.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold text-slate-900 dark:text-white tracking-tight">
                  {step === 'email' ? 'Reset password' : 'Enter reset code'}
                </h1>
                <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm text-balance max-w-[290px] sm:max-w-xs mx-auto">
                  {step === 'email'
                    ? "Enter your email and we'll send a 6-digit verification code."
                    : `Check ${email} for your 6-digit code and choose a new password.`}
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 rounded-xl text-red-600 dark:text-red-400 text-xs text-left leading-normal">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && !error && step === 'verify' && (
            <div className="theme-tint-bg border theme-tint-border px-3.5 py-2.5 rounded-xl text-slate-700 dark:text-gray-200 text-xs text-center leading-normal">
              {info}
            </div>
          )}

          {step === 'email' && (
            <form className="space-y-4" onSubmit={handleRequestCode}>
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-email"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                >
                  Email
                </label>
                <AuthInput
                  id="reset-email"
                  icon={<Mail className="w-4 h-4" />}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isLoading}
                  required
                />
              </div>

              <Button
                variant="glow"
                fullWidth
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl text-sm font-semibold tracking-wide justify-center"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" /> Sending code...
                  </span>
                ) : (
                  'Send Reset Code'
                )}
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form className="space-y-3.5" onSubmit={handleResetPassword}>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block">
                  6-Digit Code
                </label>
                <div className="grid grid-cols-6 gap-2 w-full">
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={OTP_LENGTH}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      onPaste={handlePaste}
                      disabled={isLoading}
                      aria-label={`Reset code digit ${idx + 1}`}
                      className="w-full h-11 sm:h-12 text-center font-mono text-lg sm:text-xl font-bold rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-primary focus:ring-1 focus:ring-primary/50"
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-new-password"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                >
                  New Password
                </label>
                <AuthInput
                  id="reset-new-password"
                  compact
                  icon={<Lock className="w-4 h-4" />}
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isLoading}
                  required
                />
                <PasswordStrengthMeter password={newPassword} context={{ email }} />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm-password"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 block"
                >
                  Confirm Password
                </label>
                <AuthInput
                  id="reset-confirm-password"
                  compact
                  icon={<Lock className="w-4 h-4" />}
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isLoading}
                  required
                />
              </div>

              <Button
                variant="glow"
                fullWidth
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl text-sm font-semibold tracking-wide justify-center mt-1"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" /> Resetting...
                  </span>
                ) : (
                  'Reset Password'
                )}
              </Button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError(null);
                    setInfo(null);
                  }}
                  className="text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || isLoading}
                  onClick={() => handleRequestCode()}
                  className="font-semibold text-primary hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 'done' && (
            <Link to="/login" className="w-full">
              <Button
                variant="glow"
                fullWidth
                className="w-full h-11 rounded-xl text-sm font-semibold tracking-wide justify-center"
              >
                Back to Sign In
              </Button>
            </Link>
          )}

          {step !== 'done' && (
            <div className="text-center pt-1 border-t border-slate-200/70 dark:border-white/[0.07]">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors pt-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          )}
        </div>
      </AuthLayout>
    </PageTransition>
  );
}
