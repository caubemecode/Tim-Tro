import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  KeyRound,
  AtSign,
} from 'lucide-react';
import { useAuth, resolveSafeReturnPath } from '../context/AuthContext';
import { GoogleLogoIcon, FacebookLogoIcon } from './LoginPage';

// Đăng ký tài khoản mới và kích hoạt mã OTP
export default function RegisterPage() {
  const { register, verifyOtp, resendOtp, completeOAuthToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextParam = searchParams.get('next');
  const initialVerifyEmail = searchParams.get('verify') || '';

  const [step, setStep] = useState(initialVerifyEmail ? 2 : 1);
  const [hoTen, setHoTen] = useState('');
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [email, setEmail] = useState(initialVerifyEmail);
  const [soDienThoai, setSoDienThoai] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleOAuthComplete = useCallback(
    async (token, targetNext) => {
      try {
        setLoading(true);
        const signedUser = await completeOAuthToken(token);
        if (signedUser) {
          const destination = resolveSafeReturnPath(targetNext || nextParam, signedUser.VaiTro);
          navigate(destination, { replace: true });
        }
      } finally {
        setLoading(false);
        setOauthLoading('');
      }
    },
    [completeOAuthToken, navigate, nextParam]
  );

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'SAFESTAY_OAUTH_RESULT') return;
      if (data.success && data.token) {
        handleOAuthComplete(data.token, data.next);
      } else {
        setOauthLoading('');
        setError(data.message || 'Chưa hoàn tất đăng ký.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleOAuthComplete]);

  const startSocialSignUp = (provider) => {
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

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await register({
        hoTen: hoTen.trim(),
        tenDangNhap: tenDangNhap.trim(),
        email: email.trim(),
        soDienThoai: soDienThoai.trim(),
        matKhau,
      });
      if (res.success) {
        setStep(2);
        setCooldown(res.resendCooldownSeconds || 60);
        setNotice(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Chưa tạo được tài khoản. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await verifyOtp(email.trim(), otpCode.trim());
      if (res.success) {
        const destination = resolveSafeReturnPath(nextParam, res.user.VaiTro);
        navigate(destination, { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Mã xác minh chưa đúng hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError('');
    setNotice('');
    try {
      const res = await resendOtp(email.trim(), 'DANG_KY');
      if (res.success) {
        setNotice(res.message);
        setCooldown(res.resendCooldownSeconds || 60);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Chưa gửi lại được mã xác minh.');
      if (err.response?.data?.retryAfterSeconds) {
        setCooldown(err.response.data.retryAfterSeconds);
      }
    }
  };

  const loginHref = nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : '/login';

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 sm:p-8 shadow-sm space-y-5">
        {step === 1 ? (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-[#14201b]">Đăng ký tài khoản</h1>
              <p className="text-sm text-[#4a5650]">
                Đăng ký nhanh bằng Google, Facebook hoặc tạo tài khoản mới trên SafeStay.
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => startSocialSignUp('google')}
                disabled={loading || Boolean(oauthLoading)}
                className="h-11 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white hover:bg-[#f4f2ec] hover:border-slate-400 disabled:opacity-60 text-[#14201b] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                <span>{oauthLoading === 'google' ? 'Đang mở...' : 'Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => startSocialSignUp('facebook')}
                disabled={loading || Boolean(oauthLoading)}
                className="h-11 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white hover:bg-[#f4f2ec] hover:border-slate-400 disabled:opacity-60 text-[#14201b] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FacebookLogoIcon className="w-4 h-4 shrink-0" />
                <span>{oauthLoading === 'facebook' ? 'Đang mở...' : 'Facebook'}</span>
              </button>
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[rgba(20,32,27,0.1)]" />
              <span className="shrink-0 mx-3 text-xs font-medium text-slate-400">hoặc tạo tài khoản mới</span>
              <div className="flex-grow border-t border-[rgba(20,32,27,0.1)]" />
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#14201b] mb-1">
                  Họ và tên
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    placeholder="Nguyễn Văn A"
                    value={hoTen}
                    onChange={(e) => setHoTen(e.target.value)}
                    className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-username" className="block text-sm font-medium text-[#14201b] mb-1">
                    Tên tài khoản <span className="text-xs text-slate-400 font-normal">(tuỳ chọn)</span>
                  </label>
                  <div className="relative">
                    <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-username"
                      type="text"
                      placeholder="nguyenvana"
                      value={tenDangNhap}
                      onChange={(e) => setTenDangNhap(e.target.value)}
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-sm font-medium text-[#14201b] mb-1">
                    Số điện thoại
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-phone"
                      type="tel"
                      placeholder="09xxxxxxxx"
                      value={soDienThoai}
                      onChange={(e) => setSoDienThoai(e.target.value)}
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-[#14201b] mb-1">
                  Email xác minh
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="ten@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-[#14201b] mb-1">
                  Mật khẩu (tối thiểu 6 ký tự)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Tạo mật khẩu"
                    value={matKhau}
                    onChange={(e) => setMatKhau(e.target.value)}
                    className="w-full h-10 pl-10 pr-11 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6b766f]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <p className="text-xs text-[#6b766f] bg-[#f4f2ec] p-3 rounded-xl border border-[rgba(20,32,27,0.1)]">
                Bạn có nhà cho thuê? Sau khi đăng ký tài khoản khách hàng, mở mục <strong>Đăng phòng cho thuê</strong> trong trang Tài khoản để gửi hồ sơ chủ trọ.
              </p>

              <button
                type="submit"
                disabled={loading || Boolean(oauthLoading)}
                className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Đang tạo tài khoản...' : 'Đăng ký & nhận mã xác minh'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-center text-sm text-[#4a5650]">
              Đã có tài khoản?{' '}
              <Link to={loginHref} className="font-semibold text-[#0e3a2c] hover:underline">
                Đăng nhập
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#eef8d9] text-[#0e3a2c] mx-auto flex items-center justify-center mb-2">
                <KeyRound className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-[#14201b]">Xác minh email</h1>
              <p className="text-sm text-[#4a5650]">
                Nhập mã 6 chữ số đã gửi tới <strong>{email}</strong>. Mã có hiệu lực trong 5 phút.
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

            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div>
                <label htmlFor="otp-input" className="block text-sm font-medium text-[#14201b] mb-1.5 text-center">
                  Mã xác minh 6 chữ số
                </label>
                <input
                  id="otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full h-12 text-center rounded-xl border border-[rgba(20,32,27,0.18)] text-lg font-mono tracking-[0.4em] text-[#14201b] focus:outline-none focus:border-[#14201b] focus:ring-2 focus:ring-[#c4f26a]/70"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                {loading ? 'Đang xác minh...' : 'Hoàn tất đăng ký'}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError('');
                  setNotice('');
                }}
                className="text-[#4a5650] hover:text-[#14201b] font-medium"
              >
                ← Sửa thông tin
              </button>

              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0}
                className="font-semibold text-[#0e3a2c] disabled:text-slate-400 hover:underline"
              >
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã mới'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
