import { useState, useEffect, memo } from 'react';
import { ArrowRight, Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { CuboraBrand } from '@/components/ui/CuboraBrand';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';

export const LandingNavbar = memo(function LandingNavbar() {
  const { isAuthenticated } = useAuth();
  const { setTheme, isDarkMode } = useTheme();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setIsMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header
      className={clsx(
        'fixed top-0 inset-x-0 z-50 pointer-events-none transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        isScrolled
          ? 'pt-2.5 sm:pt-3 mobile-landscape:pt-2 px-3 sm:px-4'
          : 'pt-0 px-0'
      )}
    >
      <div
        className={clsx(
          'pointer-events-auto relative z-10 mx-auto w-full flex items-center justify-between border',
          'transition-[max-width,margin,padding,border-radius,background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          isScrolled
            ? 'max-w-7xl h-[60px] mobile-landscape:h-12 px-4 lg:px-6 rounded-full bg-white/80 dark:bg-[#111317]/80 backdrop-blur-2xl [-webkit-backdrop-filter:blur(40px)] border-slate-200/70 dark:border-white/[0.1] shadow-2xl shadow-black/15'
            : 'max-w-full h-[68px] mobile-landscape:h-12 px-5 sm:px-8 lg:px-12 rounded-none bg-transparent backdrop-blur-none [-webkit-backdrop-filter:none] border-transparent shadow-none'
        )}
      >
        {/* Unified Crisp Brand Logo Lockup */}
        <button
          type="button"
          className="flex items-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl shrink-0 transition-transform duration-150 active:scale-95"
          onClick={() => navigate('/')}
        >
          <CuboraBrand />
        </button>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-8">
          <button
            type="button"
            onClick={() => scrollToSection('features')}
            className="text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[transform,color] hover:scale-105 active:scale-95 cursor-pointer"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('pricing')}
            className="text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[transform,color] hover:scale-105 active:scale-95 cursor-pointer"
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('faq')}
            className="text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[transform,color] hover:scale-105 active:scale-95 cursor-pointer"
          >
            FAQ
          </button>
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden md:flex items-center gap-4">
          <button
            type="button"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setTheme(isDarkMode ? 'light' : 'dark', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
              });
            }}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-[background-color,color] rounded-full hover:bg-slate-100 dark:hover:bg-white/5 relative group cursor-pointer"
            title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
          >
            {isDarkMode ? (
              <Sun className="w-4 h-4 relative z-10 transition-transform duration-300 group-hover:rotate-45 group-active:scale-90" />
            ) : (
              <Moon className="w-4 h-4 relative z-10 transition-transform duration-300 group-hover:-rotate-12 group-active:scale-90" />
            )}
          </button>

          <div className="w-px h-5 bg-slate-200 dark:bg-white/10" />

          {isAuthenticated ? (
            <Button
              variant="glow"
              size="sm"
              className="gap-1.5 h-8 text-[11px] font-bold uppercase tracking-wider"
              onClick={() => navigate('/dashboard')}
            >
              Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <Button
                variant="glow"
                size="sm"
                className="h-8 text-[11px] font-bold uppercase tracking-wider"
                onClick={() => navigate('/signup')}
              >
                Get Started
              </Button>
            </>
          )}
        </div>

        {/* Mobile Actions (Theme Toggle + Smooth 3-Bar Morph Menu Button) */}
        <div className="flex md:hidden items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setTheme(isDarkMode ? 'light' : 'dark', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
              });
            }}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white transition-colors rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/[0.06] cursor-pointer"
            title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
            aria-label={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((open) => !open)}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 dark:text-gray-200 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.06] transition-colors z-50 relative cursor-pointer"
          >
            <span className="relative w-5 h-3.5 flex flex-col justify-between">
              <span
                className={clsx(
                  'block h-[2px] w-full rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-center',
                  isMobileMenuOpen ? 'translate-y-[6px] rotate-45' : ''
                )}
              />
              <span
                className={clsx(
                  'block h-[2px] w-full rounded-full bg-current transition-all duration-200 ease-out',
                  isMobileMenuOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
                )}
              />
              <span
                className={clsx(
                  'block h-[2px] w-full rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-center',
                  isMobileMenuOpen ? '-translate-y-[6px] -rotate-45' : ''
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Smooth GPU Dropdown Panel — kept as a sibling of the pill so backdrop-filter samples the page/3D canvas */}
      <div
        className={clsx(
          'absolute top-[calc(100%+10px)] inset-x-3 mx-auto max-w-7xl',
          isScrolled && 'sm:inset-x-4',
          'bg-white/75 dark:bg-[#14161A]/75 backdrop-blur-xl backdrop-saturate-150 [-webkit-backdrop-filter:blur(24px)_saturate(150%)] border border-slate-200/70 dark:border-white/[0.12] rounded-2xl p-5 flex flex-col gap-4 md:hidden z-40 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.35)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto origin-top',
          'transition-[opacity,transform,visibility] duration-[250ms] ease-out',
          isMobileMenuOpen
            ? 'opacity-100 transform-none visible pointer-events-auto'
            : 'opacity-0 -translate-y-2 scale-95 invisible pointer-events-none'
        )}
      >
        <button
          type="button"
          onClick={() => scrollToSection('features')}
          className="text-left text-sm font-semibold text-slate-700 hover:text-slate-900 dark:text-gray-200 dark:hover:text-white transition-colors py-1 cursor-pointer"
        >
          Features
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('pricing')}
          className="text-left text-sm font-semibold text-slate-700 hover:text-slate-900 dark:text-gray-200 dark:hover:text-white transition-colors py-1 cursor-pointer"
        >
          Pricing
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('faq')}
          className="text-left text-sm font-semibold text-slate-700 hover:text-slate-900 dark:text-gray-200 dark:hover:text-white transition-colors py-1 cursor-pointer"
        >
          FAQ
        </button>

        <div className="h-px bg-slate-200/70 dark:bg-white/[0.08]" />

        {isAuthenticated ? (
          <Button
            variant="glow"
            className="w-full gap-1.5 justify-center"
            onClick={() => {
              setIsMobileMenuOpen(false);
              navigate('/dashboard');
            }}
          >
            Go to Dashboard <ArrowRight className="w-4 h-4" />
          </Button>
        ) : (
          <div className="flex flex-col gap-2.5">
            <Button
              variant="secondary"
              className="w-full justify-center bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border-slate-200 dark:border-white/10 text-slate-700 dark:text-white"
              onClick={() => {
                setIsMobileMenuOpen(false);
                navigate('/login');
              }}
            >
              Sign In
            </Button>
            <Button
              variant="glow"
              className="w-full justify-center"
              onClick={() => {
                setIsMobileMenuOpen(false);
                navigate('/signup');
              }}
            >
              Get Started
            </Button>
          </div>
        )}
      </div>
    </header>
  );
});
