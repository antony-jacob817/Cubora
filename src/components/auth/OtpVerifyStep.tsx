import { useState, useRef, useEffect } from 'react';
import { MailCheck, AlertCircle, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { api, type ApiError } from '@/utils/api';

interface OtpVerifyStepProps {
  email: string;
  devMode?: boolean;
  onVerified: (token: string) => Promise<void> | void;
  onChangeEmail: () => void;
  heading?: string;
  subtitle?: string;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 60;

export function OtpVerifyStep({
  email,
  devMode = false,
  onVerified,
  onChangeEmail,
  heading = 'Verify your email',
  subtitle,
}: OtpVerifyStepProps) {
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    devMode ? 'Dev mode: Check the backend terminal for your 6-digit verification code.' : null
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SEC);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const submitCode = async (code: string) => {
    if (code.length !== OTP_LENGTH || isVerifying) return;
    setIsVerifying(true);
    setError(null);
    setInfo(null);

    try {
      const res = await api.post('/auth/verify-email', { email, otp: code });
      if (res.data?.success && res.data?.token) {
        await onVerified(res.data.token);
      } else {
        setError(res.data?.error || 'Could not verify that code.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Verification failed. Please try again.');
    } finally {
      setIsVerifying(false);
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

    // Handle multi-digit paste or SMS autofill inside one box
    if (cleaned.length > 1) {
      const sliced = cleaned.slice(0, OTP_LENGTH).split('');
      const next = Array(OTP_LENGTH).fill('');
      sliced.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      setError(null);
      const focusIdx = Math.min(sliced.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (sliced.length === OTP_LENGTH) {
        submitCode(next.join(''));
      }
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      if (index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }
      return next;
    });
    setError(null);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
      }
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
    setError(null);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === OTP_LENGTH) {
      submitCode(next.join(''));
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending) return;
    setIsResending(true);
    setError(null);
    setInfo(null);

    try {
      const res = await api.post('/auth/resend-otp', { email });
      setCooldown(RESEND_COOLDOWN_SEC);
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
      setInfo(
        res.data?.devMode
          ? 'New code generated — check the backend terminal.'
          : 'A fresh 6-digit code was sent to your inbox.'
      );
    } catch (err) {
      const apiErr = err as ApiError;
      if (typeof apiErr.retryAfterSec === 'number') {
        setCooldown(apiErr.retryAfterSec);
      }
      setError(apiErr.message || 'Unable to resend code right now.');
    } finally {
      setIsResending(false);
    }
  };

  const fullCode = digits.join('');

  return (
    <div className="flex flex-col gap-5 sm:gap-6 w-full">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl theme-tint-bg border theme-tint-border flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6 text-primary" />
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {heading}
        </h2>
        <p className="text-slate-500 dark:text-gray-400 text-xs sm:text-sm leading-relaxed">
          {subtitle || (
            <>
              We sent a 6-digit code to{' '}
              <span className="font-semibold text-slate-800 dark:text-white break-all">{email}</span>
            </>
          )}
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 rounded-xl text-red-600 dark:text-red-400 text-xs text-left leading-normal">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {info && !error && (
        <div className="theme-tint-bg border theme-tint-border px-3.5 py-2.5 rounded-xl text-slate-700 dark:text-gray-200 text-xs text-center leading-normal">
          {info}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitCode(fullCode);
        }}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-6 gap-2 sm:gap-2.5 w-full">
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
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              disabled={isVerifying}
              aria-label={`Verification digit ${idx + 1}`}
              className="w-full h-12 sm:h-14 text-center font-mono text-xl sm:text-2xl font-bold rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-primary focus:ring-1 focus:ring-primary focus:bg-white dark:focus:bg-white/10 disabled:opacity-50"
            />
          ))}
        </div>

        <Button
          variant="glow"
          fullWidth
          type="submit"
          disabled={isVerifying || fullCode.length !== OTP_LENGTH}
          className="w-full h-11 rounded-xl text-sm font-semibold tracking-wide justify-center"
        >
          {isVerifying ? (
            <span className="flex items-center justify-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Verifying...
            </span>
          ) : (
            'Verify & Continue'
          )}
        </Button>
      </form>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1 text-xs">
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={isVerifying}
          className="inline-flex items-center gap-1.5 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Change email</span>
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || isResending || isVerifying}
          className="font-semibold text-primary hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed transition-opacity"
        >
          {isResending
            ? 'Sending code...'
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : 'Resend code'}
        </button>
      </div>
    </div>
  );
}
