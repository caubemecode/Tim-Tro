import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Layout & HomePage stay eager so initial homepage render is synchronous
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import HomePage from './pages/HomePage';

// Lazy-load secondary routes so homepage JS stays lean
const RoomsListPage = lazy(() => import('./pages/RoomsListPage'));
const RoomDetailPage = lazy(() => import('./pages/RoomDetailPage'));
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

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm">Đang tải...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRoles.length > 0 && !requiredRoles.includes(user.VaiTro)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function RouteFallback() {
  return (
    <div className="wrap" style={{ paddingBlock: '96px' }}>
      <p>Đang tải trang...</p>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <>
      <Header />
      <main id="top" className={isHome ? undefined : 'main-subpage'}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/rooms" element={<RoomsListPage />} />
            <Route path="/rooms/:id" element={<RoomDetailPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/roommates" element={<RoommatesPage />} />
            <Route path="/chatbot" element={<ChatbotPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            <Route
              path="/landlord"
              element={
                <ProtectedRoute requiredRoles={['CHUTRO', 'QUANTRIVIEN']}>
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
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppShell />
      </Router>
    </AuthProvider>
  );
}
