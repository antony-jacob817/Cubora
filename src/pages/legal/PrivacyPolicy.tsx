import { Link } from 'react-router-dom';
import { Shield, ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PageTransition } from '@/components/animations/PageTransition';

const SUPPORT_EMAIL = 'cuboraspeedcubing@gmail.com';

export default function PrivacyPolicy() {
  return (
    <PageTransition className="min-h-[100dvh] w-full bg-background px-4 sm:px-6 py-10 sm:py-16">
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-gray-300 hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Cubora</span>
          </Link>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-gray-400">
            <Link to="/terms" className="hover:text-primary transition-colors">
              Terms of Service
            </Link>
            <Link to="/login" className="hover:text-primary transition-colors">
              Sign In
            </Link>
          </div>
        </div>

        <Card className="rounded-3xl p-6 sm:p-10 hover:translate-y-0 space-y-6 text-left">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
            <div className="w-10 h-10 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Privacy Policy
              </h1>
              <p className="text-xs font-mono text-slate-500 dark:text-gray-400 mt-1">
                Effective December 2026
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              1. Information We Collect
            </h2>
            <p>
              Cubora collects only the data required to run your account and speedcubing tools: your name, username, email address, hashed password (if you sign up with email), solve history, Cube Academy progress, multiplayer match records, and optional avatar or profile bio.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              2. Google &amp; WCA Sign-In Data
            </h2>
            <p>
              When you choose <strong>Continue with Google</strong>, Cubora receives only your basic profile identity (name, verified email address, and profile photo URL). We never access your Gmail, Drive, contacts, or other Google services.
            </p>
            <p>
              When you sign in with or link your <strong>World Cube Association (WCA)</strong> account, Cubora stores your WCA user ID, optional WCA ID, official name, country code, avatar URL, and publicly listed official WCA personal bests and rankings across your competed events to display on your Profile with a verified badge, while referencing your official 3×3 results to calibrate fair multiplayer anti-cheat thresholds.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              3. How We Use Your Data
            </h2>
            <p>
              Your data is used strictly to authenticate you, personalize your dashboard and deterministic coaching diagnostics, verify competition identities, and maintain fair Elo leaderboards. Cubora <strong>never sells, rents, or shares</strong> your personal data with third-party advertisers.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              4. Your Controls &amp; Account Deletion
            </h2>
            <p>
              You may unlink your WCA account at any time inside <strong>Settings → Connected Accounts</strong> (provided another sign-in method such as a password or Google is active). You can permanently delete your Cubora account and associated solve, scan, progress, and profile records anytime from <strong>Settings → Danger Configuration Matrix</strong>.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              5. Security &amp; Contact
            </h2>
            <p>
              Passwords are salted and hashed, one-time email verification and password reset codes are SHA-256 hashed with short expiration limits, and OAuth sessions use CSRF-signed state checks plus single-use short-lived exchange codes.
            </p>
            <p>
              For privacy questions, data export requests, or deletion assistance, contact us at{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold text-primary hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>
        </Card>
      </div>
    </PageTransition>
  );
}
