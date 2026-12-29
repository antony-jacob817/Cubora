import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle, Link2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AuthLayout, CuboraAuthBrand } from '@/components/auth/AuthLayout';
import { PageTransition } from '@/components/animations/PageTransition';
import { useAuth } from '@/context/AuthContext';
import { api, type ApiError } from '@/utils/api';

interface PendingLinkInfo {
  provider: 'google' | 'wca';
  email: string;
  existingUsername: string;
  wcaId?: string | null;
}

export default function OAuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const startedRef = useRef(false);

  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<PendingLinkInfo | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const code = searchParams.get('code');
    const pendingLinkParam = searchParams.get('pending_link');

    if (pendingLinkParam) {
      setPendingToken(pendingLinkParam);
      api
        .get(`/auth/oauth/pending-link/${encodeURIComponent(pendingLinkParam)}`)
        .then((res) => {
          if (res.data?.success && res.data?.data) {
            setPendingLink(res.data.data);
          } else {
            throw new Error(res.data?.error || 'Link request expired.');
          }
        })
        .catch((err) => {
          const apiErr = err as ApiError;
          const msg = apiErr.message || 'This link request has expired. Please sign in again.';
          setStatusError(msg);
          window.setTimeout(() => {
            navigate('/login?oauth_error=' + encodeURIComponent(msg), { replace: true });
          }, 1200);
        });
      return;
    }

    if (!code) {
      navigate('/login?oauth_error=' + encodeURIComponent('Missing OAuth authorization code.'), {
        replace: true,
      });
      return;
    }

    const exchange = async () => {
      try {
        const res = await api.post('/auth/oauth/exchange', { code });
        if (res.data?.success && res.data?.token) {
          await login(res.data.token);
          if (res.data.user?.isAdmin) {
            navigate('/admin', { replace: true });
          } else {
            navigate(res.data.user?.needsOnboarding ? '/onboarding' : '/dashboard', { replace: true });
          }
        } else {
          throw new Error(res.data?.error || 'Could not complete sign-in.');
        }
      } catch (err) {
        const apiErr = err as ApiError;
        const msg = apiErr.message || 'OAuth sign-in failed. Please try again.';
        setStatusError(msg);
        window.setTimeout(() => {
          navigate('/login?oauth_error=' + encodeURIComponent(msg), { replace: true });
        }, 1200);
      }
    };

    exchange();
  }, [searchParams, login, navigate]);

  const handleConfirmLink = async () => {
    if (!pendingToken || isConfirming) return;
    setIsConfirming(true);
    setStatusError(null);

    try {
      const res = await api.post('/auth/oauth/confirm-link', { token: pendingToken });
      if (res.data?.success && res.data?.token) {
        await login(res.data.token);
        if (res.data.user?.isAdmin) {
          navigate('/admin', { replace: true });
        } else {
          navigate(res.data.user?.needsOnboarding ? '/onboarding' : '/dashboard', { replace: true });
        }
      } else {
        throw new Error(res.data?.error || 'Could not link account.');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setStatusError(apiErr.message || 'Could not link account. Please try again.');
      setIsConfirming(false);
    }
  };

  const providerLabel = pendingLink?.provider === 'wca' ? 'WCA' : 'Google';

  return (
    <PageTransition>
      <AuthLayout>
        <div className="glass-panel rounded-2xl p-6 sm:p-8 w-full flex flex-col items-center justify-center gap-5 text-center border border-slate-200/80 dark:border-white/10">
          <CuboraAuthBrand />

          {pendingLink ? (
            <div className="w-full space-y-4">
              <div className="w-12 h-12 rounded-2xl theme-tint-bg border theme-tint-border flex items-center justify-center mx-auto">
                {pendingLink.provider === 'wca' ? (
                  <ShieldCheck className="w-6 h-6 text-primary" />
                ) : (
                  <Link2 className="w-6 h-6 text-primary" />
                )}
              </div>

              <div className="space-y-1.5">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Link {providerLabel} Account?
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
                  A Cubora account already exists for{' '}
                  <span className="font-semibold text-slate-900 dark:text-white break-all">
                    {pendingLink.email}
                  </span>{' '}
                  (<span className="font-mono font-semibold text-primary">@{pendingLink.existingUsername}</span>).
                  Each email and WCA account maps to one Cubora profile. Link {providerLabel} to sign in to this account?
                </p>
                {pendingLink.wcaId && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                    WCA ID: {pendingLink.wcaId}
                  </p>
                )}
              </div>

              {statusError && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 rounded-xl text-red-600 dark:text-red-400 text-xs text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isConfirming}
                  onClick={() => navigate('/login', { replace: true })}
                  className="flex-1 h-11 rounded-xl text-sm font-semibold justify-center"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="glow"
                  disabled={isConfirming}
                  onClick={handleConfirmLink}
                  className="flex-1 h-11 rounded-xl text-sm font-bold justify-center"
                >
                  {isConfirming ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Linking...
                    </span>
                  ) : (
                    'Link & Sign In'
                  )}
                </Button>
              </div>
            </div>
          ) : statusError ? (
            <div className="space-y-3 py-2">
              <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-red-500" />
              </div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Sign-in could not finish
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-gray-400">{statusError}</p>
            </div>
          ) : (
            <div className="space-y-3 py-4">
              <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Completing secure sign-in...
              </h1>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-gray-400">
                Verifying session credentials
              </p>
            </div>
          )}
        </div>
      </AuthLayout>
    </PageTransition>
  );
}
