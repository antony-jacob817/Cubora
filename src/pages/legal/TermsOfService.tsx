import { Link } from 'react-router-dom';
import { FileText, ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PageTransition } from '@/components/animations/PageTransition';

export default function TermsOfService() {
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
            <Link to="/privacy" className="hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link to="/login" className="hover:text-primary transition-colors">
              Sign In
            </Link>
          </div>
        </div>

        <Card className="rounded-3xl p-6 sm:p-10 hover:translate-y-0 space-y-6 text-left">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
            <div className="w-10 h-10 rounded-xl theme-tint-bg border theme-tint-border flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Terms of Service
              </h1>
              <p className="text-xs font-mono text-slate-500 dark:text-gray-400 mt-1">
                Effective December 2026
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              1. Acceptable Use
            </h2>
            <p>
              Cubora is provided for personal speedcubing training, education, scanning, and community competition. You agree to keep your login credentials secure and not impersonate another cuber or World Cube Association identity.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              2. Fair Play &amp; Multiplayer Anti-Cheat
            </h2>
            <p>
              Ranked 1v1 matches enforce synchronized scrambles, mandatory 15-second WCA inspection, and automated server-side integrity checks. Matches flagged for impossible times, timestamp drift, or extreme baseline anomalies may have Elo changes voided symmetrically for both competitors.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              3. Third-Party Integrations
            </h2>
            <p>
              Optional sign-in and verification via Google OAuth and the World Cube Association are governed by those providers&apos; respective terms. Cubora is an independent training platform and is not officially endorsed by or affiliated with the WCA.
            </p>
          </section>

          <section className="space-y-2.5 pt-3 text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              4. Community Content &amp; Termination
            </h2>
            <p>
              Posts, solve shares, and comments must remain respectful and free from spam or abuse. You may terminate your account at any time from Settings. Cubora reserves the right to remove abusive content or suspend accounts that repeatedly violate fair-play rules.
            </p>
          </section>
        </Card>
      </div>
    </PageTransition>
  );
}
