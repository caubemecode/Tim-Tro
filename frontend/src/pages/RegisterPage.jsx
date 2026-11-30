import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, User, Phone, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, verifyOtp, resendOtp } = useAuth();

  // Form State
  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [soDienThoai, setSoDienThoai] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [xacNhanMatKhau, setXacNhanMatKhau] = useState('');
  const [vaiTro, setVaiTro] = useState('SINHVIEN');
  const [loaiHoSo, setLoaiHoSo] = useState('SINHVIEN');
  const [agreeTerms, setAgreeTerms] = useState(true);

  // OTP Step State
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (matKhau !== xacNhanMatKhau) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    if (!agreeTerms) {
      setError('Bạn cần đồng ý với Điều khoản dịch vụ và Chính sách bảo mật SafeStay.');
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        hoTen,
        email,
        soDienThoai,
        matKhau,
        xacNhanMatKhau,
        vaiTro,
        loaiHoSo
      });

      if (res.success) {
        setOtpStep(true);
        setSuccessMsg(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng ký thất bại: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await verifyOtp(email, otpCode);
      if (res.success) {
        alert('Kích hoạt tài khoản thành công!');
        if (vaiTro === 'CHUTRO') navigate('/landlord');
        else navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Xác thực OTP thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      const res = await resendOtp(email);
      alert(res.message);
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-700 to-brand-500 text-white flex items-center justify-center mx-auto shadow-md shadow-brand-500/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {otpStep ? 'Xác thực mã OTP 6 số' : 'Tạo tài khoản SafeStay'}
          </h2>
          <p className="text-xs text-slate-500">
            {otpStep
              ? `Vui lòng nhập mã OTP đã gửi đến email ${email}`
              : 'Nền tảng tìm trọ và kết nối ở ghép an tâm cho sinh viên'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* STEP 1: REGISTRATION FORM */}
        {!otpStep ? (
          <form onSubmit={handleRegisterSubmit} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Họ và tên</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  placeholder="Nguyễn Văn A"
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-3 outline-none font-medium focus:bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  placeholder="sinhvien@haui.edu.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-3 outline-none font-medium focus:bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Số điện thoại liên hệ</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  placeholder="0988xxxxxx"
                  value={soDienThoai}
                  onChange={(e) => setSoDienThoai(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-3 outline-none font-medium focus:bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mật khẩu</label>
                <input
                  type="password"
                  required
                  placeholder="Tối thiểu 6 ký tự"
                  value={matKhau}
                  onChange={(e) => setMatKhau(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-medium focus:bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Xác nhận mật khẩu</label>
                <input
                  type="password"
                  required
                  placeholder="Nhập lại mật khẩu"
                  value={xacNhanMatKhau}
                  onChange={(e) => setXacNhanMatKhau(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-medium focus:bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Vai trò tài khoản</label>
                <select
                  value={vaiTro}
                  onChange={(e) => setVaiTro(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-medium"
                >
                  <option value="SINHVIEN">Sinh viên tìm trọ / Ở ghép</option>
                  <option value="CHUTRO">Chủ nhà trọ cho thuê</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Phân loại hồ sơ</label>
                <select
                  value={loaiHoSo}
                  onChange={(e) => setLoaiHoSo(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-medium"
                >
                  <option value="SINHVIEN">Sinh viên</option>
                  <option value="NGUOI_DI_LAM">Người đi làm</option>
                  <option value="KHAC">Khác</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="terms"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 text-brand-600 rounded"
              />
              <label htmlFor="terms" className="text-[11px] text-slate-600 cursor-pointer">
                Tôi đồng ý với Điều khoản sử dụng & Chính sách bảo mật SafeStay
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md shadow-brand-600/20 transition flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Đang khởi tạo...' : 'Tiếp tục nhận mã OTP'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          /* STEP 2: OTP VERIFICATION FORM */
          <form onSubmit={handleVerifyOtpSubmit} className="space-y-5 text-xs">
            <div className="text-center space-y-2">
              <label className="font-semibold text-slate-700 block">
                Nhập mã xác thực 6 chữ số (Hiệu lực trong 5 phút):
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-48 text-center text-2xl tracking-[8px] font-bold bg-slate-50 border-2 border-brand-500 rounded-2xl py-3 mx-auto outline-none"
              />
              <p className="text-[11px] text-slate-400">
                (Đang chạy môi trường phát triển: mã OTP cũng được in trực tiếp ra console máy chủ)
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length < 6}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md transition"
            >
              {loading ? 'Đang kích hoạt...' : 'Kích hoạt tài khoản & Đăng nhập'}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleResend}
                className="text-xs text-brand-600 font-semibold hover:underline"
              >
                Chưa nhận được mã? Gửi lại mã OTP
              </button>
            </div>
          </form>
        )}

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Đăng nhập tại đây
          </Link>
        </div>

      </div>
    </div>
  );
}
