import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, AlertCircle, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(email, matKhau);
      if (res.success) {
        if (res.user.VaiTro === 'QUANTRIVIEN') navigate('/admin');
        else if (res.user.VaiTro === 'CHUTRO') navigate('/landlord');
        else navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại.');
    } finally {
      setLoading(false);
    }
  };

  // Quick fill demo accounts
  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setMatKhau('SafeStay@2026');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-700 to-brand-500 text-white flex items-center justify-center mx-auto shadow-md shadow-brand-500/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Đăng nhập SafeStay</h2>
          <p className="text-xs text-slate-500">Tìm trọ an tâm – Ở ghép phù hợp quanh HaUI</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Email đăng ký</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                placeholder="name@safestay.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-3 outline-none font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-semibold text-slate-700">Mật khẩu</label>
              <span className="text-[11px] text-slate-400 hover:text-brand-600 cursor-pointer">Quên mật khẩu?</span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-3 outline-none font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md shadow-brand-600/20 transition flex items-center justify-center gap-2"
          >
            <span>{loading ? 'Đang xác thực...' : 'Đăng nhập ngay'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* DEMO ACCOUNTS QUICK LOGIN */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 text-xs">
          <span className="font-bold text-slate-700 block">Tài khoản demo CSDL (Mật khẩu: SafeStay@2026):</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => fillDemo('admin@safestay.vn')}
              className="px-2.5 py-1 bg-white border border-slate-200 hover:border-brand-400 rounded-lg text-slate-700 font-medium"
            >
              👑 Quản trị viên
            </button>
            <button
              type="button"
              onClick={() => fillDemo('landlord.an@safestay.vn')}
              className="px-2.5 py-1 bg-white border border-slate-200 hover:border-brand-400 rounded-lg text-slate-700 font-medium"
            >
              🏠 Bác An (Chủ trọ)
            </button>
            <button
              type="button"
              onClick={() => fillDemo('sinhvien.minh@safestay.vn')}
              className="px-2.5 py-1 bg-white border border-slate-200 hover:border-brand-400 rounded-lg text-slate-700 font-medium"
            >
              🎓 Minh (Sinh viên HaUI)
            </button>
          </div>
        </div>

        {/* OAuth Notice */}
        <div className="text-[11px] text-slate-400 bg-amber-50/60 border border-amber-200/60 p-3 rounded-xl flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>Hệ thống tuân thủ tiêu chuẩn: Google/Facebook OAuth và WebAuthn Passkeys yêu cầu cấu hình Client ID & Secret trên file .env của máy chủ để kích hoạt.</span>
        </div>

        <div className="text-center text-xs text-slate-500">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:underline">
            Đăng ký tài khoản mới
          </Link>
        </div>

      </div>
    </div>
  );
}
