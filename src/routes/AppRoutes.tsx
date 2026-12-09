import React, { Suspense, lazy } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { SkeletonCard } from '../components/common/SkeletonCard';
import { useAppAuth } from '../context/AuthContext';

const HomePage = lazy(() => import('../pages/Home/HomePage').then((m) => ({ default: m.HomePage })));
const FeaturesPage = lazy(() =>
  import('../pages/Features/FeaturesPage').then((m) => ({ default: m.FeaturesPage })),
);
const AboutPage = lazy(() => import('../pages/About/AboutPage').then((m) => ({ default: m.AboutPage })));
const PricingPage = lazy(() =>
  import('../pages/Pricing/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const ContactPage = lazy(() =>
  import('../pages/Contact/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const SignInPage = lazy(() =>
  import('../pages/SignIn/SignInPage').then((m) => ({ default: m.SignInPage })),
);
const SignUpPage = lazy(() =>
  import('../pages/SignUp/SignUpPage').then((m) => ({ default: m.SignUpPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/ForgotPassword/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const SSOCallbackPage = lazy(() =>
  import('../pages/SSOCallback/SSOCallbackPage').then((m) => ({ default: m.SSOCallbackPage })),
);
const DashboardPage = lazy(() =>
  import('../pages/Dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const WeeklyPlanPage = lazy(() =>
  import('../pages/WeeklyPlan/WeeklyPlanPage').then((m) => ({ default: m.WeeklyPlanPage })),
);
const SubjectsPage = lazy(() =>
  import('../pages/Subjects/SubjectsPage').then((m) => ({ default: m.SubjectsPage })),
);
const ExamsPage = lazy(() => import('../pages/Exams/ExamsPage').then((m) => ({ default: m.ExamsPage })));
const AvailabilityPage = lazy(() =>
  import('../pages/Availability/AvailabilityPage').then((m) => ({ default: m.AvailabilityPage })),
);
const SessionHistoryPage = lazy(() =>
  import('../pages/SessionHistory/SessionHistoryPage').then((m) => ({
    default: m.SessionHistoryPage,
  })),
);
const AIPlannerPage = lazy(() =>
  import('../pages/AIPlanner/AIPlannerPage').then((m) => ({ default: m.AIPlannerPage })),
);
const ProfilePage = lazy(() =>
  import('../pages/Profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('../pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFound/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

const RouteFallback: React.FC = () => (
  <div className="mx-auto max-w-6xl space-y-4 p-6">
    <SkeletonCard />
    <div className="grid gap-4 sm:grid-cols-2">
      <SkeletonCard />
      <SkeletonCard />
    </div>
  </div>
);

const AuthSessionScreen: React.FC<{ label?: string }> = ({ label = 'Verifying your session...' }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FAF9F6] px-4 text-center dark:bg-[#0F1117]">
    <Loader2 className="h-7 w-7 animate-spin text-[#C69235]" />
    <p className="text-sm font-medium text-[#60616B] dark:text-[#9CA3AF]">{label}</p>
  </div>
);

function getSafeRedirectUrl(rawUrl: string | null): string {
  if (!rawUrl || !rawUrl.startsWith('/') || rawUrl.startsWith('//')) {
    return '/dashboard';
  }
  return rawUrl;
}

const PublicOutlet: React.FC = () => (
  <PublicLayout>
    <Outlet />
  </PublicLayout>
);

export const ProtectedDashboardOutlet: React.FC = () => {
  const { isLoaded, isSignedIn } = useAppAuth();
  const location = useLocation();

  if (!isLoaded) {
    return <AuthSessionScreen />;
  }

  if (!isSignedIn) {
    const intendedPath = `${location.pathname}${location.search}`;
    const target =
      intendedPath && intendedPath !== '/'
        ? `/signin?redirect_url=${encodeURIComponent(intendedPath)}`
        : '/signin';
    return <Navigate to={target} replace />;
  }

  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
};

export const GuestOnlyAuthOutlet: React.FC = () => {
  const { isLoaded, isSignedIn } = useAppAuth();
  const [searchParams] = useSearchParams();

  if (!isLoaded) {
    return <AuthSessionScreen label="Loading StudyFlow authentication..." />;
  }

  if (isSignedIn) {
    const destination = getSafeRedirectUrl(searchParams.get('redirect_url'));
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public Website Routes */}
        <Route element={<PublicOutlet />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Route>

        {/* Authentication Routes */}
        <Route path="/sso-callback" element={<SSOCallbackPage />} />
        <Route path="/signin/sso-callback" element={<SSOCallbackPage />} />
        <Route path="/signup/sso-callback" element={<SSOCallbackPage />} />
        <Route element={<GuestOnlyAuthOutlet />}>
          <Route path="/signin/*" element={<SignInPage />} />
          <Route path="/signup/*" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Protected Dashboard Workspace Routes */}
        <Route element={<ProtectedDashboardOutlet />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/weekly-plan" element={<WeeklyPlanPage />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/exams" element={<ExamsPage />} />
          <Route path="/availability" element={<AvailabilityPage />} />
          <Route path="/session-history" element={<SessionHistoryPage />} />
          <Route path="/ai-planner" element={<AIPlannerPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
