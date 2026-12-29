import { useState, useRef, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Moon, Sun, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { CuboraBrand, getCuboraLogoUrl } from '@/components/ui/CuboraBrand';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { clsx } from 'clsx';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, accent, setTheme } = useTheme();
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isDarkMode =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const logoSrc = getCuboraLogoUrl(accent);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = () => {
    setIsDropdownOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-transparent overflow-x-clip relative">
      <div className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-2.5 sm:pt-3 pb-1 pointer-events-none">
        <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-background via-background/90 to-transparent pointer-events-none" />
        <header className="pointer-events-auto relative max-w-[1440px] mx-auto h-14 px-3.5 sm:px-5 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#111317]/80 backdrop-blur-xl shadow-lg shadow-black/[0.06] dark:shadow-black/30 flex items-center justify-between gap-3">
          {/* Left: Unified Cubora Brand Lockup + ADMIN pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <CuboraBrand />
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/30 shrink-0">
              Admin
            </span>
          </div>

          {/* Right: Theme Toggle + Cubora Logo Avatar Dropdown */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setTheme(isDarkMode ? 'light' : 'dark', {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2
                });
              }}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-[background-color,color] cursor-pointer"
              title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
              aria-label={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="w-px h-5 bg-slate-200 dark:bg-white/10" />

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((open) => !open)}
                className="w-9 h-9 rounded-xl overflow-hidden border border-slate-300/80 dark:border-white/15 hover:border-primary transition-colors bg-slate-100 dark:bg-white/5 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Open admin account menu"
              >
                <img
                  src={logoSrc}
                  alt="Cubora Admin"
                  className="w-full h-full object-cover"
                />
              </button>

              <div
                className={clsx(
                  'absolute right-0 top-full mt-2.5 w-60 max-w-[calc(100vw-1.5rem)] p-2 z-50 bg-white dark:bg-[#181A1D] border border-slate-200 dark:border-white/10 shadow-2xl rounded-2xl flex flex-col gap-1 origin-top-right transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  isDropdownOpen
                    ? 'opacity-100 scale-100 translate-y-0 visible'
                    : 'opacity-0 scale-95 -translate-y-2 invisible pointer-events-none'
                )}
              >
                <div className="px-3 py-2 border-b border-slate-100 dark:border-white/[0.06] mb-1 text-left space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Cubora
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                      Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400 truncate font-mono">
                    {user?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-10 min-w-0">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      <footer className="w-full py-4 text-center text-xs text-slate-500 dark:text-gray-500 border-t border-slate-200/60 dark:border-white/[0.05] mt-auto">
        © {new Date().getFullYear()} Cubora Admin Console
      </footer>
    </div>
  );
}
