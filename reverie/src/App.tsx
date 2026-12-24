import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LandingPage } from '@/pages/LandingPage';
import { AuthPage } from '@/pages/AuthPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { PublicProfilePage } from '@/pages/PublicProfilePage';
import { ArticleReaderPage } from '@/pages/ArticleReaderPage';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { OverviewPage } from '@/pages/dashboard/OverviewPage';
import { MyThoughtsPage } from '@/pages/dashboard/MyThoughtsPage';
import { ArticleEditorPage } from '@/pages/dashboard/ArticleEditorPage';
import { ProfileCustomisationPage } from '@/pages/dashboard/ProfileCustomisationPage';
import { AppearancePage } from '@/pages/dashboard/AppearancePage';
import { MessagesPage } from '@/pages/dashboard/MessagesPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { SettingsPage } from '@/pages/dashboard/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-stone-500">
        Loading your studio...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth?mode=login" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="bottom-right" richColors closeButton />
        <Routes>
          {/* Public Marketing & Auth */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Private Creator Dashboard */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="thoughts" element={<MyThoughtsPage />} />
            <Route path="write" element={<ArticleEditorPage />} />
            <Route path="write/:id" element={<ArticleEditorPage />} />
            <Route path="profile" element={<ProfileCustomisationPage />} />
            <Route path="appearance" element={<AppearancePage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Public Profile & Reading Routes (/@username and /@username/slug) */}
          <Route path="/:handle" element={<PublicProfilePage />} />
          <Route path="/:handle/:slug" element={<ArticleReaderPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
