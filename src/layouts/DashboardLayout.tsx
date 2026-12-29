import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';
import { MobileRadialMenu } from '@/components/layout/MobileRadialMenu';
import { AvatarSelectionModal } from '@/components/layout/AvatarSelectionModal';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';

export default function DashboardLayout() {
  return (
    <div className="flex h-[100dvh] w-full bg-transparent overflow-x-clip overflow-y-hidden relative">
      <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] bg-ai-glow pointer-events-none opacity-50" />

      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 relative z-10 overflow-x-clip">
        <main className="flex-1 overflow-y-auto overflow-x-clip relative scroll-smooth pt-0 flex flex-col">
          <Navbar />
          <div className="p-3.5 pb-6 sm:p-6 sm:pb-8 lg:p-10 lg:pb-12 mobile-landscape:px-safe mobile-landscape:pt-3 mobile-landscape:pb-6 w-full max-w-[1600px] mx-auto flex-1 min-w-0">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>

          <footer className="w-full py-4 px-4 pr-16 sm:py-5 sm:px-6 lg:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs sm:text-sm text-slate-500 dark:text-gray-500 border-t border-slate-200/60 dark:border-white/5 mt-auto">
            © {new Date().getFullYear()} Cubora AI. Precision Solving.
          </footer>
        </main>
      </div>

      <MobileRadialMenu />
      <AvatarSelectionModal />
    </div>
  );
}
