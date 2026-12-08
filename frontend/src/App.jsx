import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth, getDefaultRouteForRole } from './context/AuthContext';

import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import HomePage from './pages/HomePage';

const RoomsListPage = lazy(() => import('./pages/RoomsListPage'));
const RoomDetailPage = lazy(() => import('./pages/RoomDetailPage'));
const VouchersPage = lazy(() => import('./pages/VouchersPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const RoommatesPage = lazy(() => import('./pages/RoommatesPage'));
const ChatbotPage = lazy(() => import('./pages/ChatbotPage'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const LandlordDashboardPage = lazy(() => import('./pages/LandlordDashboardPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const PrivacyPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));

function ProtectedRoute({ children, requiredRoles = [] }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60svh] flex items-center justify-center text-sm text-[#4a5650]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!isAuthenticated) {
    const nextUrl = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${nextUrl}`} replace />;
  }

  if (requiredRoles.length > 0 && !requiredRoles.includes(user.VaiTro)) {
    return <Navigate to={getDefaultRouteForRole(user.VaiTro)} replace />;
  }

  return children;
}

function RouteFallback() {
  return (
    <div className="ss-wrap py-16 text-sm text-[#4a5650]">
      Đang tải nội dung...
    </div>
  );
}

function SessionBanner() {
  const { sessionNotice, clearSessionNotice } = useAuth();
  if (!sessionNotice) return null;
  return (
    <div role="alert" className="bg-[#ffe9a8] border-b border-[rgba(20,32,27,0.12)] px-4 py-2.5 text-xs sm:text-sm text-[#14201b]">
      <div className="ss-wrap flex items-center justify-between gap-3">
        <span className="font-medium">{sessionNotice}</span>
        <button
          type="button"
          onClick={clearSessionNotice}
          className="font-semibold underline underline-offset-2 shrink-0"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#14201b] overflow-x-clip">
      {!isAdminRoute && <Header />}
      <SessionBanner />
      <main id="top" className={isAdminRoute ? 'flex-1' : isHome ? 'flex-1' : 'flex-1 main-subpage'}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/rooms" element={<RoomsListPage />} />
            <Route path="/rooms/:id" element={<RoomDetailPage />} />
            <Route path="/vouchers" element={<VouchersPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/roommates" element={<RoommatesPage />} />
            <Route path="/chatbot" element={<ChatbotPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/feedback" element={<CommunityPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            <Route
              path="/landlord"
              element={
                <ProtectedRoute requiredRoles={['CHUTRO']}>
                  <LandlordDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRoles={['QUANTRIVIEN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

// Định tuyến các trang chính của ứng dụng
export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppShell />
      </Router>
    </AuthProvider>
  );
}
