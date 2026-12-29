import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence, LazyMotion, domAnimation } from 'framer-motion';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { SolverProvider } from '@/context/SolverContext';

// --- LAYOUTS (Eagerly Loaded) ---
import DashboardLayout from '@/layouts/DashboardLayout';
import AdminLayout from '@/components/layout/AdminLayout';
import { PageTransition } from '@/components/animations/PageTransition';
import { DepthParticlesBackground } from '@/components/layout/DepthParticlesBackground';
import { LandingNavbar } from '@/components/layout/LandingNavbar';

// --- PUBLIC & AUTH PAGES (Lazy Loaded for lightweight initial bundle) ---
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const Login = lazy(() => import('@/components/auth/Login'));
const Signup = lazy(() => import('@/components/auth/Signup'));
const ForgotPassword = lazy(() => import('@/components/auth/ForgotPassword'));
const OAuthCallback = lazy(() => import('@/components/auth/OAuthCallback'));
const Onboarding = lazy(() => import('@/pages/auth/Onboarding'));
const PrivacyPolicy = lazy(() => import('@/pages/legal/PrivacyPolicy'));
const TermsOfService = lazy(() => import('@/pages/legal/TermsOfService'));
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'));

// --- DASHBOARD PAGES (Lazy Loaded on demand) ---
const Dashboard = lazy(() => import('@/pages/dashboard/Dashboard'));
const Scanner = lazy(() => import('@/pages/scanner/Scanner'));
const ColorCorrection = lazy(() => import('@/pages/scanner/ColorCorrection'));
const SolverShowcase = lazy(() => import('@/components/solver/SolverShowcase'));
const Academy = lazy(() => import('@/components/academy/Academy'));
const PracticeSession = lazy(() => import('@/pages/practice/PracticeSession'));
const AnalyticsDashboard = lazy(() => import('@/pages/analytics/AnalyticsDashboard'));
const AiCoach = lazy(() => import('@/pages/coach/AiCoach'));
const CommunityHub = lazy(() => import('@/pages/community/CommunityHub'));
const MultiplayerHub = lazy(() => import('@/pages/multiplayer/MultiplayerHub'));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'));
const AdminConsole = lazy(() => import('@/pages/admin/AdminConsole'));

// Premium loading state while chunks are fetched
const RouteLoader = () => (
  <div className="w-full h-[60dvh] flex flex-col items-center justify-center gap-4">
    <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    <span className="text-xs font-mono font-bold tracking-widest text-primary animate-pulse">LOADING MODULE...</span>
  </div>
);

// Route Guard for authenticated dashboard pages
const ProtectedRoute = ({ children, allowOnboarding = false }: { children: React.ReactNode; allowOnboarding?: boolean }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  
  if (isLoading) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
        <span className="text-xs font-mono font-bold tracking-widest text-primary animate-pulse">AUTHORIZING SESSION...</span>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  if (!allowOnboarding && user?.needsOnboarding && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  
  return <>{children}</>;
};

// Route Guard for public auth pages (redirects if already logged in)
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) return null;
  if (isAuthenticated) {
    return <Navigate to={user?.isAdmin ? '/admin' : '/dashboard'} replace />;
  }
  return <>{children}</>;
};

// Route Guard strictly for verified ADMIN_EMAILS accounts
const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user?.isAdmin) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

// Landing page wrapper that redirects admin accounts straight to /admin
const LandingRoute = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (!isLoading && isAuthenticated && user?.isAdmin) {
    return <Navigate to="/admin" replace />;
  }
  return (
    <Suspense fallback={<RouteLoader />}>
      <PageTransition><LandingPage /></PageTransition>
    </Suspense>
  );
};

function AnimatedRoutes() {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        
        <Route path="/" element={<LandingRoute />} />
        
        <Route path="/login" element={<Suspense fallback={<RouteLoader />}><PublicRoute><Login /></PublicRoute></Suspense>} />
        <Route path="/signup" element={<Suspense fallback={<RouteLoader />}><PublicRoute><Signup /></PublicRoute></Suspense>} />
        <Route path="/forgot-password" element={<Suspense fallback={<RouteLoader />}><ForgotPassword /></Suspense>} />
        <Route path="/auth/oauth-callback" element={<Suspense fallback={<RouteLoader />}><OAuthCallback /></Suspense>} />
        <Route path="/onboarding" element={<Suspense fallback={<RouteLoader />}><ProtectedRoute allowOnboarding><Onboarding /></ProtectedRoute></Suspense>} />
        <Route path="/privacy" element={<Suspense fallback={<RouteLoader />}><PrivacyPolicy /></Suspense>} />
        <Route path="/terms" element={<Suspense fallback={<RouteLoader />}><TermsOfService /></Suspense>} />

        <Route element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route path="/admin" element={<Suspense fallback={<RouteLoader />}><AdminConsole /></Suspense>} />
        </Route>

        <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          {/* Wrap all lazy routes in Suspense to handle the asynchronous network request */}
          <Route path="/dashboard" element={<Suspense fallback={<RouteLoader />}><Dashboard /></Suspense>} />
          <Route path="/profile" element={<Suspense fallback={<RouteLoader />}><ProfilePage /></Suspense>} />
          <Route path="/scanner" element={<Suspense fallback={<RouteLoader />}><Scanner /></Suspense>} />
          <Route path="/correction" element={<Suspense fallback={<RouteLoader />}><ColorCorrection /></Suspense>} />
          <Route path="/solver" element={<Suspense fallback={<RouteLoader />}><SolverShowcase /></Suspense>} />
          <Route path="/learn" element={<Suspense fallback={<RouteLoader />}><Academy /></Suspense>} />
          <Route path="/practice" element={<Suspense fallback={<RouteLoader />}><PracticeSession /></Suspense>} />
          <Route path="/analytics" element={<Suspense fallback={<RouteLoader />}><AnalyticsDashboard /></Suspense>} />
          <Route path="/coach" element={<Suspense fallback={<RouteLoader />}><AiCoach /></Suspense>} />
          <Route path="/multiplayer" element={<Suspense fallback={<RouteLoader />}><MultiplayerHub /></Suspense>} />
          <Route path="/community" element={<Suspense fallback={<RouteLoader />}><CommunityHub /></Suspense>} />
          <Route path="/settings" element={<Suspense fallback={<RouteLoader />}><SettingsPage /></Suspense>} />
        </Route>

      </Routes>
    </AnimatePresence>
  );
}

function LandingNavbarConditional() {
  const location = useLocation();
  if (location.pathname === '/') {
    return <LandingNavbar />;
  }
  return null;
}

function App() {
  return (
    // LazyMotion reduces the main bundle by ~40kb by lazy-loading the animation engine
    <LazyMotion features={domAnimation}>
      <AuthProvider>
        <ThemeProvider>
          <SolverProvider>
            <Router>
              <DepthParticlesBackground />
              <div className="accent-mist-glow" />
              <LandingNavbarConditional />
              <AnimatedRoutes />
            </Router>
          </SolverProvider>
        </ThemeProvider>
      </AuthProvider>
    </LazyMotion>
  );
}

export default App;