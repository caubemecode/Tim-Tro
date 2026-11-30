import React, { useState, useEffect } from 'react';
import { User, Phone, Mail, ShieldCheck, CheckCircle2, Building, BookOpen, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();

  const [hoTen, setHoTen] = useState(user?.HoTen || '');
  const [soDienThoai, setSoDienThoai] = useState(user?.SoDienThoai || '');
  const [loaiHoSo, setLoaiHoSo] = useState(user?.LoaiHoSo || 'SINHVIEN');
  const [anhDaiDien, setAnhDaiDien] = useState(user?.AnhDaiDien || '');

  // Role specific
  const [maSinhVien, setMaSinhVien] = useState(user?.MaSinhVien || '');
  const [truongHoc, setTruongHoc] = useState(user?.TruongHoc || 'Đại học Công nghiệp Hà Nội (HaUI)');
  const [nganhHoc, setNganhHoc] = useState(user?.NganhHoc || 'Công nghệ thông tin');
  const [soCCCD, setSoCCCD] = useState(user?.SoCCCD || '');

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      setHoTen(user.HoTen || '');
      setSoDienThoai(user.SoDienThoai || '');
      setLoaiHoSo(user.LoaiHoSo || 'SINHVIEN');
      setAnhDaiDien(user.AnhDaiDien || '');
      if (user.MaSinhVien) setMaSinhVien(user.MaSinhVien);
      if (user.TruongHoc) setTruongHoc(user.TruongHoc);
      if (user.NganhHoc) setNganhHoc(user.NganhHoc);
      if (user.SoCCCD) setSoCCCD(user.SoCCCD);
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);

    try {
      const res = await updateProfile({
        hoTen,
        soDienThoai,
        loaiHoSo,
        anhDaiDien,
        maSinhVien,
        truongHoc,
        nganhHoc,
        soCCCD
      });

      if (res.success) {
        setSuccess(true);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      
      {/* Title */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <User className="w-6 h-6 text-brand-600" />
          <span>Hồ sơ tài khoản SafeStay</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Hoàn thiện thông tin liên hệ và xác minh để an tâm thực hiện các giao dịch đặt lịch và thuê trọ
        </p>
      </div>

      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Đã lưu cập nhật hồ sơ thành công! Dữ liệu đã đồng bộ vào CSDL SQL Server.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6 text-xs">
        
        {/* Avatar & Basic Info */}
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <img
            src={anhDaiDien || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
            alt={hoTen}
            className="w-16 h-16 rounded-2xl object-cover border border-slate-200 ring-2 ring-brand-500/20"
          />
          <div className="flex-1">
            <label className="font-semibold text-slate-700 block mb-1">Đường dẫn ảnh đại diện (URL)</label>
            <input
              type="url"
              placeholder="https://..."
              value={anhDaiDien}
              onChange={(e) => setAnhDaiDien(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium text-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Họ và tên</label>
            <input
              type="text"
              required
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Số điện thoại liên hệ</label>
            <input
              type="tel"
              required
              value={soDienThoai}
              onChange={(e) => setSoDienThoai(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Email đăng ký (Bảo mật)</label>
            <input
              type="email"
              disabled
              value={user?.Email || ''}
              className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 text-slate-500 font-medium cursor-not-allowed"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Vai trò tài khoản</label>
            <input
              type="text"
              disabled
              value={user?.VaiTro === 'QUANTRIVIEN' ? 'Quản trị viên' : user?.VaiTro === 'CHUTRO' ? 'Chủ nhà trọ' : 'Sinh viên'}
              className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 text-slate-500 font-medium cursor-not-allowed"
            />
          </div>
        </div>

        {/* ROLE SPECIFIC ATTRIBUTES */}
        {user?.VaiTro === 'SINHVIEN' && (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-brand-600" />
              <span>Thông tin sinh viên</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mã sinh viên</label>
                <input
                  type="text"
                  placeholder="VD: 2021600123"
                  value={maSinhVien}
                  onChange={(e) => setMaSinhVien(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Trường đang theo học</label>
                <input
                  type="text"
                  placeholder="VD: Đại học Công nghiệp Hà Nội (HaUI)"
                  value={truongHoc}
                  onChange={(e) => setTruongHoc(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Khoa / Ngành học</label>
              <input
                type="text"
                placeholder="VD: Công nghệ thông tin / Kỹ thuật phần mềm"
                value={nganhHoc}
                onChange={(e) => setNganhHoc(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
              />
            </div>
          </div>
        )}

        {user?.VaiTro === 'CHUTRO' && (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Xác thực danh tính chủ trọ</span>
            </h3>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Số Căn cước công dân (CCCD)</label>
              <input
                type="text"
                placeholder="0010xxxxxxxx"
                value={soCCCD}
                onChange={(e) => setSoCCCD(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md transition"
        >
          {loading ? 'Đang lưu...' : 'Lưu và hoàn thiện hồ sơ'}
        </button>
      </form>

    </div>
  );
}
