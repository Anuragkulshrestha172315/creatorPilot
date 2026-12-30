import LegalPage from './pages/LegalPage';
import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './components/auth/RouteGuards';
import CheckEmailPage from './pages/CheckEmailPage';
import DashboardLayout from './components/dashboard/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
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
import VideoDetailPage from './pages/VideoDetailPage';
import VideosPage from './pages/VideosPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';
import InsightsPage from './pages/InsightsPage';

import IdeasPage from './pages/IdeasPage';
import ScriptsPage from './pages/ScriptsPage';
import ChatPage from './pages/ChatPage';
export default function App() {
  return (
    <Routes>
      <Route path="/terms" element={<LegalPage />} />
      <Route path="/privacy" element={<LegalPage privacy />} />
      <Route element={<Explorer />}>
        <Route index element={<Discover />} />
        <Route path="channel/:id" element={<ChannelPage />} />
        <Route path="video/:id" element={<VideoPage />} />
        <Route path="mine" element={<Owner />} />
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
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="videos" element={<VideosPage />} />
          <Route path="videos/:videoId" element={<VideoDetailPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="scripts" element={<ScriptsPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="insights" element={<InsightsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
