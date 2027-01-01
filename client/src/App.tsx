import { ScriptLanguages } from './explorer/ScriptLanguage';
import { IdeaStudio } from './explorer/Ideas';
import LegalPage from './pages/LegalPage';
import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './components/auth/RouteGuards';
import CheckEmailPage from './pages/CheckEmailPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import { Discover, Explorer } from './explorer/Explorer';
import ChannelPage from './explorer/ChannelPage';
import VideoPage from './explorer/VideoPage';
import Writing from './explorer/Writing';
import Owner from './explorer/Owner';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import { lazy, Suspense } from 'react';
import { Skeleton } from './explorer/Skeleton';
import { Saved } from './explorer/Saved';
const Studio = lazy(() => import('./explorer/Studio'));
const Profile = lazy(() => import('./explorer/Profile'));
export default function App() {
  return (
    <ScriptLanguages>
      <Routes>
        <Route path="/terms" element={<LegalPage />} />
        <Route path="/privacy" element={<LegalPage privacy />} />
        <Route element={<Explorer />}>
          <Route index element={<Discover />} />
          <Route path="ideas/:slug" element={<IdeaStudio />} />
          <Route path="channel/:id" element={<ChannelPage />} />
          <Route path="video/:id" element={<VideoPage />} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="studio"
              element={
                <Suspense fallback={<Skeleton />}>
                  <Studio />
                </Suspense>
              }
            />
            <Route path="mine" element={<Owner />} />
            <Route
              path="profile"
              element={
                <Suspense fallback={<Skeleton />}>
                  <Profile />
                </Suspense>
              }
            />
            <Route path="saved" element={<Saved />} />
          </Route>
          <Route path="scripts/:id?" element={<Writing />} />
        </Route>
        <Route element={<GuestRoute />}>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/check-email" element={<CheckEmailPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ScriptLanguages>
  );
}
