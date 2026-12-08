import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { useAuth, resolveSafeReturnPath } from '../context/AuthContext';

export function GoogleLogoIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.4C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 8.3 2.5 5.2 4.6 3.6 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1.2-3.4 1.2-3.7 0-5.1-2.5-5.4-3.8l-3.2 2.5c1.6 3 4.8 4.8 8.6 4.8z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.4-2 3.1l2.9 2.4c1.7-1.6 2.8-4 2.8-7.8z"
      />
    </svg>
  );
}

export function FacebookLogoIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"
      />
    </svg>
  );
}

// Đăng nhập bằng tài khoản, số điện thoại, Google hoặc Facebook
export default function LoginPage() {
  const { login, completeOAuthToken, forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const nextParam = searchParams.get('next');

  const [mode, setMode] = useState('login');

  const [taiKhoan, setTaiKhoan] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [matKhauMoi, setMatKhauMoi] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleOAuthComplete = useCallback(
    async (token, targetNext) => {
      try {
        setLoading(true);
        const signedUser = await completeOAuthToken(token);
        if (signedUser) {
          const destination = resolveSafeReturnPath(targetNext || nextParam, signedUser.VaiTro);
          navigate(destination, { replace: true });
        } else {
          setError('Chưa xác thực được phiên đăng nhập. Vui lòng thử lại.');
        }
      } finally {
        setLoading(false);
        setOauthLoading('');
      }
    },
    [completeOAuthToken, navigate, nextParam]
  );

  useEffect(() => {
    const oauthToken = searchParams.get('oauth_token');
    const oauthError = searchParams.get('oauth_error');
    if (oauthToken) {
      handleOAuthComplete(oauthToken, searchParams.get('next'));
    } else if (oauthError) {
      setError(oauthError);
      const cleaned = new URLSearchParams(searchParams);
      cleaned.delete('oauth_error');
      setSearchParams(cleaned, { replace: true });
    }
  }, [searchParams, setSearchParams, handleOAuthComplete]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'SAFESTAY_OAUTH_RESULT') return;

      if (data.success && data.token) {
        handleOAuthComplete(data.token, data.next);
      } else {
        setOauthLoading('');
        setError(data.message || 'Chưa hoàn tất đăng nhập.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleOAuthComplete]);

  const startSocialLogin = (provider) => {
    setError('');
    setNotice('');
    setOauthLoading(provider);

    const url = `/api/auth/oauth/${provider}${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`;
    const width = 480;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      url,
      `safestay_oauth_${provider}`,
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );

    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = url;
      return;
    }

    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setOauthLoading((prev) => (prev === provider ? '' : prev));
      }
    }, 600);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await login(taiKhoan.trim(), matKhau);
      if (res.success) {
        const destination = resolveSafeReturnPath(nextParam, res.user.VaiTro);
        navigate(destination, { replace: true });
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.requiresOtp) {
        navigate(
          `/register?verify=${encodeURIComponent(data.email || taiKhoan)}${
            nextParam ? `&next=${encodeURIComponent(nextParam)}` : ''
          }`
        );
        return;
      }
      setError(data?.message || 'Chưa thể đăng nhập lúc này. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await forgotPassword(recoveryEmail.trim());
      if (res.success) {
        setNotice(res.message);
        setMode('forgot_reset');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Chưa gửi được mã khôi phục. Thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await resetPassword(recoveryEmail.trim(), otpCode.trim(), matKhauMoi);
      if (res.success) {
        setNotice(res.message);
        setTaiKhoan(recoveryEmail.trim());
        setOtpCode('');
        setMatKhauMoi('');
        setMatKhau('');
        setMode('login');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Chưa đặt lại được mật khẩu. Kiểm tra mã xác minh và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const registerHref = nextParam ? `/register?next=${encodeURIComponent(nextParam)}` : '/register';

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 sm:p-8 shadow-sm space-y-5">
        {mode === 'login' && (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-[#14201b]">Đăng nhập</h1>
              <p className="text-sm text-[#4a5650]">
                Đăng nhập bằng Google, Facebook hoặc tài khoản SafeStay của bạn.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] text-[#0e3a2c] text-xs sm:text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => startSocialLogin('google')}
                disabled={loading || Boolean(oauthLoading)}
                className="h-11 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white hover:bg-[#f4f2ec] hover:border-slate-400 disabled:opacity-60 text-[#14201b] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                <span>{oauthLoading === 'google' ? 'Đang mở Google...' : 'Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => startSocialLogin('facebook')}
                disabled={loading || Boolean(oauthLoading)}
                className="h-11 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white hover:bg-[#f4f2ec] hover:border-slate-400 disabled:opacity-60 text-[#14201b] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FacebookLogoIcon className="w-4 h-4 shrink-0" />
                <span>{oauthLoading === 'facebook' ? 'Đang mở Facebook...' : 'Facebook'}</span>
              </button>
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[rgba(20,32,27,0.1)]" />
              <span className="shrink-0 mx-3 text-xs font-medium text-slate-400">
                hoặc đăng nhập bằng tài khoản
              </span>
              <div className="flex-grow border-t border-[rgba(20,32,27,0.1)]" />
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-account" className="block text-sm font-medium text-[#14201b] mb-1.5">
                  Tài khoản (Email, SĐT hoặc tên đăng nhập)
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-account"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Email, số điện thoại hoặc tên tài khoản"
                    value={taiKhoan}
                    onChange={(e) => setTaiKhoan(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#14201b]">
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      if (taiKhoan.includes('@')) setRecoveryEmail(taiKhoan.trim());
                      setMode('forgot_email');
                    }}
                    className="text-xs font-semibold text-[#0e3a2c] hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    value={matKhau}
                    onChange={(e) => setMatKhau(e.target.value)}
                    className="w-full h-11 pl-10 pr-11 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#6b766f] hover:text-[#14201b]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || Boolean(oauthLoading)}
                className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-center text-sm text-[#4a5650]">
              Chưa có tài khoản?{' '}
              <Link to={registerHref} className="font-semibold text-[#0e3a2c] hover:underline">
                Đăng ký ngay
              </Link>
            </div>
          </>
        )}

        {mode === 'forgot_email' && (
          <>
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setMode('login');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4a5650] hover:text-[#0e3a2c]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đăng nhập
            </button>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#14201b]">Khôi phục mật khẩu</h1>
              <p className="text-sm text-[#4a5650]">
                Nhập email đã đăng ký để nhận mã xác minh 6 chữ số (có hiệu lực 5 phút).
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleForgotEmailSubmit} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-[#14201b] mb-1.5">
                  Email tài khoản
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="ten@email.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                {loading ? 'Đang gửi mã...' : 'Nhận mã khôi phục'}
              </button>
            </form>
          </>
        )}

        {mode === 'forgot_reset' && (
          <>
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setMode('forgot_email');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4a5650] hover:text-[#0e3a2c]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Đổi email khác
            </button>

            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#14201b]">Đặt mật khẩu mới</h1>
              <p className="text-sm text-[#4a5650]">
                Nhập mã xác minh 6 số gửi tới <strong>{recoveryEmail}</strong> và mật khẩu mới (tối thiểu 6 ký tự).
              </p>
            </div>

            {notice && (
              <div className="p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] text-[#0e3a2c] text-xs sm:text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-otp" className="block text-sm font-medium text-[#14201b] mb-1.5">
                  Mã xác minh (6 chữ số)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm font-mono tracking-widest text-[#14201b] focus:outline-none focus:border-[#14201b]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reset-password" className="block text-sm font-medium text-[#14201b] mb-1.5">
                  Mật khẩu mới
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={matKhauMoi}
                    onChange={(e) => setMatKhauMoi(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full h-11 pl-10 pr-11 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6b766f]"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                {loading ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
