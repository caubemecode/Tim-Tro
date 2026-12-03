import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  Menu,
  X,
  User,
  LogOut,
  Building2,
  LayoutDashboard,
  MessageCircleQuestion,
  Bell,
  MessageSquare,
  CheckCheck,
  Tag,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth, getRoleDisplayLabel } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Tìm phòng', to: '/rooms' },
  { label: 'Bản đồ', to: '/map' },
  { label: 'So sánh', to: '/compare' },
  { label: 'Ở ghép', to: '/roommates' },
  { label: 'Phản ánh', to: '/community', aliases: ['/feedback'] },
  { label: 'Hỏi về phòng', to: '/chatbot' },
];

export default function Header() {
  const { user, isAuthenticated, isTenant, isLandlord, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quickQuery, setQuickQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const notifRef = useRef(null);
  const searchInputRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/notifications');
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch {
    }
  }, [isAuthenticated]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    loadNotifications();
  }, [location.pathname, location.search, loadNotifications]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
      }
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/rooms?keyword=${encodeURIComponent(q)}` : '/rooms');
    setMobileOpen(false);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, DaDoc: true })));
      setUnreadCount(0);
    } catch {
    }
  };

  const handleNotificationClick = async (n) => {
    setNotifOpen(false);
    if (!n.DaDoc) {
      try {
        await api.put(`/notifications/${n.MaThongBao}/read`);
        setNotifications((prev) =>
          prev.map((item) => (item.MaThongBao === n.MaThongBao ? { ...item, DaDoc: true } : item))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
      }
    }
    if (n.DuongDan) navigate(n.DuongDan);
  };

  const isActive = (path, aliases = []) => {
    const paths = [path, ...aliases];
    return paths.some((p) =>
      p === '/'
        ? location.pathname === '/'
        : location.pathname === p || location.pathname.startsWith(`${p}/`)
    );
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white/90 backdrop-blur-md transition-shadow ${
          scrolled ? 'border-b border-[rgba(27,27,77,0.1)] shadow-[0_8px_24px_-18px_rgba(21,22,46,0.35)]' : 'border-b border-transparent'
        }`}
      >
        <div className="ss-wrap h-[72px] flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Mở menu điều hướng"
            className="lg:hidden inline-grid place-items-center w-11 h-11 rounded-full border border-[rgba(27,27,77,0.12)] text-[#1b1b4d] hover:bg-[#f2f4f1] shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/" className="inline-flex items-center gap-2.5 shrink-0 group mr-auto lg:mr-0">
            <span className="w-9 h-9 rounded-[11px] bg-[#0e3a2c] text-[#c4f26a] grid place-items-center transition-transform duration-200 group-hover:-rotate-6">
              <Home className="w-4 h-4 stroke-[2.2]" />
            </span>
            <span className="font-display font-extrabold text-[23px] tracking-[-0.045em] text-[#1b1b4d] leading-none">
              SafeStay
            </span>
          </Link>

          <form onSubmit={handleQuickSearch} className="hidden lg:flex flex-1 max-w-md ml-2">
            <div className="w-full h-11 px-4 rounded-full bg-[#f2f4f1] border border-transparent focus-within:bg-white focus-within:border-[#1b1b4d] focus-within:shadow-[0_0_0_4px_rgba(196,242,106,0.7)] flex items-center gap-2.5 transition-colors">
              <Search className="w-4 h-4 text-[#545a6b] shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Tìm theo đường, khu vực hoặc trường..."
                className="flex-1 min-w-0 bg-transparent border-0 text-sm text-[#15162e] placeholder:text-[#6b7182] focus:outline-none focus:shadow-none"
              />
              <kbd className="hidden xl:inline-block font-mono text-[11px] text-[#6b7182] bg-white border border-[rgba(27,27,77,0.14)] rounded-md px-1.5 py-0.5">
                /
              </kbd>
            </div>
          </form>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <Link
              to="/chatbot"
              className="hidden xl:inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#c4f26a] hover:bg-[#aee346] text-[#1b1b4d] text-sm font-semibold transition-colors"
            >
              <MessageCircleQuestion className="w-4 h-4" />
              <span>Hỏi về phòng</span>
            </Link>

            {isAuthenticated && (
              <>
                <Link
                  to="/profile?tab=messages"
                  title="Tin nhắn trao đổi"
                  aria-label="Tin nhắn trao đổi"
                  className="inline-grid place-items-center w-11 h-11 rounded-full border border-[rgba(27,27,77,0.12)] bg-white hover:bg-[#f2f4f1] text-[#1b1b4d] transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                </Link>

                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => {
                      const nextState = !notifOpen;
                      setNotifOpen(nextState);
                      if (nextState) loadNotifications();
                    }}
                    title="Thông báo"
                    aria-label="Thông báo"
                    className="relative inline-grid place-items-center w-11 h-11 rounded-full border border-[rgba(27,27,77,0.12)] bg-white hover:bg-[#f2f4f1] text-[#1b1b4d] transition-colors"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-[#c4f26a] text-[#1b1b4d] text-[11px] font-bold grid place-items-center ring-2 ring-white tabular-nums">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white rounded-[20px] border border-[rgba(27,27,77,0.12)] shadow-[0_30px_80px_-24px_rgba(10,20,40,0.34)] overflow-hidden z-50">
                      <div className="px-4 py-3 border-b border-[rgba(27,27,77,0.08)] flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold text-[#1b1b4d]">
                          Thông báo {unreadCount > 0 ? `(${unreadCount} mới)` : ''}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e3a2c] hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" /> Đã đọc hết
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[rgba(27,27,77,0.08)]">
                        {notifications.length === 0 ? (
                          <p className="p-6 text-center text-xs text-[#6b7182]">Chưa có thông báo mới.</p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.MaThongBao}
                              type="button"
                              onClick={() => handleNotificationClick(n)}
                              className={`w-full text-left px-4 py-3 hover:bg-[#f2f4f1] transition-colors space-y-0.5 ${
                                !n.DaDoc ? 'bg-[#ecfbcf]/60' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className={`text-xs ${!n.DaDoc ? 'font-bold text-[#1b1b4d]' : 'font-semibold text-[#545a6b]'}`}>
                                  {n.TieuDe}
                                </span>
                                {!n.DaDoc && <span className="w-2 h-2 rounded-full bg-[#0e3a2c] shrink-0 mt-1" />}
                              </div>
                              <p className="text-xs text-[#545a6b] line-clamp-2">{n.NoiDung}</p>
                              <span className="block text-[10px] text-[#6b7182]">
                                {new Date(n.NgayTao).toLocaleString('vi-VN')}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="hidden md:flex items-center gap-2">
              {isAuthenticated ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-[#0e3a2c] hover:bg-[#17503e] text-[#c4f26a] text-sm font-semibold transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      <span>Quản trị</span>
                    </Link>
                  )}
                  {isLandlord && (
                    <Link
                      to="/landlord"
                      className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-[#ecfbcf] hover:bg-[#c4f26a] text-[#0e3a2c] border border-[rgba(14,58,44,0.16)] text-sm font-semibold transition-colors"
                    >
                      <Building2 className="w-4 h-4" />
                      <span>Kênh chủ trọ</span>
                    </Link>
                  )}
                  {isTenant && (
                    <Link
                      to="/profile?tab=become-landlord"
                      className="inline-flex items-center h-11 px-3.5 rounded-full text-xs font-semibold text-[#1b1b4d] hover:bg-[#f2f4f1] transition-colors"
                    >
                      Đăng phòng cho thuê
                    </Link>
                  )}
                  <Link
                    to="/profile"
                    className="inline-flex items-center gap-2 h-11 px-3.5 rounded-full border border-[rgba(27,27,77,0.14)] hover:border-[#1b1b4d] bg-white text-sm font-semibold text-[#1b1b4d] transition-colors"
                  >
                    <User className="w-4 h-4 text-[#0e3a2c]" />
                    <span className="max-w-[125px] truncate">{user?.HoTen || 'Tài khoản'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Đăng xuất"
                    aria-label="Đăng xuất"
                    className="inline-grid place-items-center w-11 h-11 rounded-full text-[#545a6b] hover:text-[#b4232f] hover:bg-[#fde8ea] transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center h-11 px-4 rounded-full text-sm font-semibold text-[#1b1b4d] hover:bg-[#f2f4f1] transition-colors"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to="/register"
                    className="ss-btn ss-btn-navy !min-h-[44px] !px-5 !text-sm"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="hidden lg:block bg-white border-b border-[rgba(27,27,77,0.09)]">
        <div className="ss-wrap h-[52px] flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.to, item.aliases);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center h-9 px-3.5 rounded-full text-[14px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#c4f26a] text-[#1b1b4d]'
                      : 'text-[#545a6b] hover:text-[#1b1b4d] hover:bg-[#f2f4f1]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-5 text-[13px] text-[#545a6b]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#17694a] ring-4 ring-[#c6efe0]" />
              <span>Phòng quanh HaUI · cập nhật thực tế</span>
            </span>
            <Link
              to="/rooms?hasVoucher=1"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1b1b4d] hover:underline underline-offset-4"
            >
              <Tag className="w-3.5 h-3.5 text-[#0e3a2c]" />
              <span>Ưu đãi tháng đầu</span>
            </Link>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[70] flex">
          <div className="fixed inset-0 bg-[#0a2a20]/45" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[min(360px,88vw)] h-full bg-white flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-[rgba(27,27,77,0.1)] flex items-center justify-between">
              <span className="font-display font-bold text-xl text-[#1b1b4d]">Danh mục</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className="w-10 h-10 rounded-full border border-[rgba(27,27,77,0.12)] grid place-items-center text-[#1b1b4d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              <form onSubmit={handleQuickSearch}>
                <div className="h-11 px-3.5 rounded-full bg-[#f2f4f1] flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#545a6b]" />
                  <input
                    type="search"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Tìm đường, khu vực..."
                    className="flex-1 bg-transparent border-0 text-sm focus:outline-none focus:shadow-none"
                  />
                </div>
              </form>

              <nav className="grid gap-1">
                {NAV_ITEMS.map((item) => {
                  const active = isActive(item.to, item.aliases);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center justify-between min-h-[48px] px-4 rounded-[14px] font-display font-bold text-[18px] text-[#1b1b4d] ${
                        active ? 'bg-[#c4f26a]' : 'hover:bg-[#f2f4f1]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 opacity-50" />
                    </Link>
                  );
                })}
              </nav>

              <div className="pt-3 border-t border-[rgba(27,27,77,0.1)] space-y-2">
                {isAuthenticated ? (
                  <>
                    <div className="px-3 py-1 text-xs text-[#545a6b]">
                      <strong className="text-[#1b1b4d]">{user?.HoTen}</strong> · {getRoleDisplayLabel(user?.VaiTro)}
                    </div>
                    {isAdmin && (
                      <Link to="/admin" className="block px-4 py-2.5 rounded-full bg-[#0e3a2c] text-[#c4f26a] text-sm font-semibold text-center">
                        Vào Khu quản trị
                      </Link>
                    )}
                    {isLandlord && (
                      <Link to="/landlord" className="block px-4 py-2.5 rounded-full bg-[#ecfbcf] text-[#0e3a2c] text-sm font-semibold text-center">
                        Vào Kênh chủ trọ
                      </Link>
                    )}
                    {isTenant && (
                      <Link to="/profile?tab=become-landlord" className="block px-4 py-2.5 rounded-full bg-[#f2f4f1] text-[#1b1b4d] text-sm font-semibold text-center">
                        Đăng phòng cho thuê
                      </Link>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Link to="/profile" className="py-2.5 rounded-full border border-[rgba(27,27,77,0.18)] text-center text-sm font-semibold text-[#1b1b4d]">
                        Tài khoản
                      </Link>
                      <button type="button" onClick={handleLogout} className="py-2.5 rounded-full bg-[#fde8ea] text-[#b4232f] text-sm font-semibold">
                        Đăng xuất
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/login" className="py-2.5 rounded-full border border-[rgba(27,27,77,0.18)] text-center text-sm font-semibold text-[#1b1b4d]">
                      Đăng nhập
                    </Link>
                    <Link to="/register" className="py-2.5 rounded-full bg-[#1b1b4d] text-white text-center text-sm font-semibold">
                      Đăng ký
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
