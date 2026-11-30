import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Menu,
  X,
  User,
  LogOut,
  Building2,
  LayoutDashboard,
  Bot,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Trang chủ', to: '/' },
  { label: 'Tìm phòng', to: '/rooms' },
  { label: 'Tìm ở ghép', to: '/roommates' },
  { label: 'Bản đồ ngập', to: '/map' },
  { label: 'So sánh', to: '/compare' },
  { label: 'Cộng đồng', to: '/community' },
  { label: 'Chatbot AI', to: '/chatbot', highlight: true },
];

export default function Header() {
  const { user, isAuthenticated, isLandlord, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  const isActive = (path) =>
    path === '/'
      ? location.pathname === '/'
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-[#006ce4] text-white flex items-center justify-center shadow-sm group-hover:bg-[#0057b8] transition-colors">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-[19px] font-bold tracking-tight text-slate-900">
                SafeStay
              </span>
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-[#006ce4] border border-blue-100">
                HaUI
              </span>
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 hidden sm:inline">
              Tìm trọ an tâm · Ở ghép phù hợp
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-blue-50 text-[#006ce4] font-semibold'
                    : item.highlight
                    ? 'text-teal-700 hover:bg-teal-50'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/80'
                }`}
              >
                {item.highlight && <Bot className="w-4 h-4 text-teal-600" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#006ce4]" />
                  Quản trị
                </Link>
              )}
              {isLandlord && !isAdmin && (
                <Link
                  to="/landlord"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                >
                  <Building2 className="w-4 h-4" />
                  Kênh chủ trọ
                </Link>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50 text-sm font-medium text-slate-800"
              >
                <User className="w-4 h-4 text-slate-500" />
                <span className="max-w-[130px] truncate">{user?.HoTen || 'Tài khoản'}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-[#006ce4] hover:bg-slate-100 transition-colors"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#006ce4] text-white hover:bg-[#0057b8] shadow-sm transition-colors"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label="Mở menu"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-1 shadow-lg">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`block px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                isActive(item.to)
                  ? 'bg-blue-50 text-[#006ce4] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 mt-2 border-t border-slate-100 flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  className="flex-1 text-center px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-800"
                >
                  {user?.HoTen || 'Hồ sơ cá nhân'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2.5 rounded-lg bg-red-50 text-red-600 text-sm font-medium"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex-1 text-center px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="flex-1 text-center px-4 py-2.5 rounded-lg bg-[#006ce4] text-white text-sm font-semibold"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
