import React from 'react';
import { motion } from 'framer-motion';
import { CuboraBrand, getCuboraLogoUrl } from '@/components/ui/CuboraBrand';

export { getCuboraLogoUrl };

export function CuboraAuthBrand() {
  return (
    <a
      href="/"
      className="inline-flex items-center justify-center group select-none mx-auto"
    >
      <CuboraBrand
        tileClassName="transition-transform duration-200 group-hover:scale-105"
        wordmarkClassName="text-lg"
      />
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
