import React from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';

export function getCuboraLogoUrl(accent: string) {
  switch (accent) {
    case 'blue':
      return '/favicon-blue.png';
    case 'purple':
      return '/favicon-purple.png';
    case 'matte-black':
      return '/favicon-black.png';
    case 'graphite':
    default:
      return '/favicon-grey.png';
  }
}

export function CuboraAuthBrand() {
  const { accent } = useTheme();
  return (
    <a
      href="/"
      className="inline-flex items-center justify-center gap-2.5 group select-none mx-auto"
    >
      <div className="w-8 h-8 rounded-lg bg-gradient-animated flex items-center justify-center shadow-[0_0_14px_var(--accent-glow)] overflow-hidden transition-transform duration-200 group-hover:scale-105">
        <img
          src={getCuboraLogoUrl(accent)}
          alt="Cubora logo"
          className="w-5 h-5 object-contain"
        />
      </div>
      <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
        Cubora
      </span>
    </a>
  );
}

interface AuthLayoutProps {
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function AuthLayout({ children, maxWidthClass = 'max-w-[440px]' }: AuthLayoutProps) {
  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center px-4 py-3 sm:py-5 mobile-landscape:py-2 relative overflow-x-clip overflow-y-auto bg-background">
      {/* Subtle ambient glow behind card */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[75vw] h-[75vw] max-w-[640px] max-h-[640px] bg-primary/10 dark:bg-primary/15 blur-[90px] sm:blur-[140px] rounded-full pointer-events-none z-0" />

      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full ${maxWidthClass} relative z-10 mx-auto`}
      >
        {children}
      </motion.div>
    </div>
  );
}
