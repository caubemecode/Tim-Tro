import React, { useState, useEffect } from 'react';
import { 
  Building2, PlusCircle, Eye, Heart, Phone, Calendar, 
  TrendingUp, Clock, AlertCircle, CheckCircle2, ShieldCheck, 
  MapPin, Edit, EyeOff, Layers, Sparkles
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LandlordDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [categories, setCategories] = useState({ areas: [], roomTypes: [], amenities: [] });
  const [loading, setLoading] = useState(true);

  // Tab: 'overview' | 'listings' | 'appointments' | 'create_listing'
  const [activeTab, setActiveTab] = useState('overview');

  // 5-STEP FORM STATE
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    // Step 1: Info
    tieuDe: '',
    moTa: '',
    maLoaiPhong: '1',
    soNguoiToiDa: 2,
    // Step 2: Location
    maKhuVuc: '1',
    diaChiChiTiet: '',
    viDo: 21.05374,
    kinhDo: 105.73511,
    // Step 3: Costs
    giaThue: 2500000,
    tienCoc: 2500000,
    giaDien: 3800,
    giaNuoc: 28000,
    phiDichVu: 100000,
    phiGuiXe: 0,
    chiPhiKhac: '',
    // Step 4: Features
    dienTich: 22,
    gioGiacTuDo: 1,
    choNuoiThuCung: 0,
    chungChu: 0,
    phongTrong: 1,
    tienIchIds: [1, 2, 7, 8, 11],
    // Step 5: Images
    hinhAnhUrls: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'
    ]
  });

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const [statsRes, listRes, apptRes, catRes] = await Promise.all([
        api.get('/landlord/statistics'),
        api.get('/landlord/listings'),
        api.get('/landlord/appointments'),
        api.get('/categories/all')
      ]);

      if (statsRes.data.success) setStats(statsRes.data.statistics);
      if (listRes.data.success) setListings(listRes.data.data);
      if (apptRes.data.success) setAppointments(apptRes.data.appointments);
      if (catRes.data.success) setCategories(catRes.data);
    } catch (err) {
      console.error('Landlord dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreateSubmit = async (trangThai = 'CHO_DUYET') => {
    try {
      const payload = { ...formData, trangThai };
      const res = await api.post('/landlord/listings', payload);
      if (res.data.success) {
        alert(res.data.message);
        setCurrentStep(1);
        setActiveTab('listings');
        loadDashboard();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleToggleStatus = async (roomId, currentStatus) => {
    const newStatus = currentStatus === 'TAM_AN' ? 'DA_DUYET' : 'TAM_AN';
    try {
      const res = await api.put(`/landlord/listings/${roomId}/status`, { status: newStatus });
      if (res.data.success) {
        alert(res.data.message);
        loadDashboard();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateAppointment = async (apptId, status) => {
    try {
      const res = await api.put(`/appointments/${apptId}/status`, { status });
      if (res.data.success) {
        alert(res.data.message);
        loadDashboard();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Title & Navigation */}
      <div className="flex flex-col sm:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Building2 className="w-6 h-6 text-brand-600" />
            <span>Dashboard Quản lý Chủ trọ</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Chào mừng bác/cô <strong>{user?.HoTen}</strong>. Theo dõi lượt xem phòng, quản lý lịch hẹn và đăng tin mới.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'overview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Tổng quan
          </button>
          <button
            onClick={() => setActiveTab('listings')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'listings' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Phòng cho thuê ({listings.length})
          </button>
          <button
            onClick={() => setActiveTab('appointments')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'appointments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Lịch hẹn ({appointments.length})
          </button>
          <button
            onClick={() => setActiveTab('create_listing')}
            className={`px-3 py-2 rounded-xl transition flex items-center gap-1 bg-brand-600 text-white shadow-sm`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Đăng tin 5 bước</span>
          </button>
        </div>
      </div>

      {/* 1. OVERVIEW STATS */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-8">
          
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-medium text-slate-400">Tin đang hoạt động</span>
              <div className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <span>{stats.activeListings}</span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                  +{stats.pendingListings} chờ duyệt
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-medium text-slate-400">Tổng lượt xem phòng</span>
              <div className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-brand-500" />
                <span>{stats.totalViews}</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-medium text-slate-400">Yêu cầu xem phòng</span>
              <div className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-500" />
                <span>{stats.totalAppointments}</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-medium text-slate-400">Tỷ lệ chuyển đổi liên hệ</span>
              <div className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-teal-500" />
                <span>{stats.conversionRatePercent}%</span>
              </div>
            </div>
          </div>

          {/* Quick Listings Preview */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Phòng đang quản lý</h3>
            <div className="divide-y divide-slate-100">
              {listings.map(room => (
                <div key={room.MaTin} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">{room.TieuDe}</h4>
                    <span className="text-slate-500">{room.DiaChiChiTiet} • {room.GiaThue.toLocaleString('vi-VN')} đ/tháng</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                    room.TrangThai === 'DA_DUYET' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {room.TrangThai === 'DA_DUYET' ? 'ĐANG HIỂN THỊ' : room.TrangThai}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* 2. LISTINGS MANAGEMENT */}
      {activeTab === 'listings' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 font-bold text-slate-600">Phòng</th>
                <th className="p-4 font-bold text-slate-600">Khu vực</th>
                <th className="p-4 font-bold text-slate-600">Giá thuê</th>
                <th className="p-4 font-bold text-slate-600">Trạng thái</th>
                <th className="p-4 font-bold text-slate-600">Lượt xem</th>
                <th className="p-4 font-bold text-slate-600 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map(room => (
                <tr key={room.MaTin} className="hover:bg-slate-50/50">
                  <td className="p-4">
                    <span className="font-bold text-slate-900 block">{room.TieuDe}</span>
                    <span className="text-slate-400 text-[11px]">{room.TenLoaiPhong} • {room.DienTich} m²</span>
                  </td>
                  <td className="p-4 text-slate-600">{room.TenKhuVuc}</td>
                  <td className="p-4 font-bold text-brand-700">{room.GiaThue.toLocaleString('vi-VN')} đ</td>
                  <td className="p-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      room.TrangThai === 'DA_DUYET' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {room.TrangThai}
                    </span>
                  </td>
                  <td className="p-4 text-slate-600">{room.LuotXem} lượt</td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      onClick={() => handleToggleStatus(room.MaTin, room.TrangThai)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold"
                    >
                      {room.TrangThai === 'TAM_AN' ? 'Bật hiển thị' : 'Tạm ẩn'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. APPOINTMENTS MANAGEMENT */}
      {activeTab === 'appointments' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-bold text-slate-900 text-base">Danh sách lịch hẹn xem phòng của người thuê</h3>
          {appointments.length === 0 ? (
            <p className="text-slate-400 text-xs py-8 text-center">Chưa có lịch hẹn xem phòng nào.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {appointments.map(appt => (
                <div key={appt.MaLich} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{appt.TenNguoiThue}</span>
                      <span className="text-slate-500">({appt.SoDienThoaiLienHe})</span>
                    </div>
                    <p className="text-slate-600">Phòng: <strong>{appt.TenPhong}</strong></p>
                    <p className="text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-brand-600" />
                      <span>{appt.GioXem?.slice(0, 5)} ngày {appt.NgayXem?.slice(0, 10)}</span>
                    </p>
                    {appt.LoiNhan && <p className="text-slate-400 italic">"{appt.LoiNhan}"</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    {appt.TrangThai === 'CHO_XAC_NHAN' ? (
                      <>
                        <button
                          onClick={() => handleUpdateAppointment(appt.MaLich, 'DA_XAC_NHAN')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                        >
                          Xác nhận lịch
                        </button>
                        <button
                          onClick={() => handleUpdateAppointment(appt.MaLich, 'TU_CHOI')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 font-semibold"
                        >
                          Từ chối
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-700">
                        {appt.TrangThai}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. 5-STEP LISTING CREATION FORM */}
      {activeTab === 'create_listing' && (
        <div className="max-w-3xl mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          
          {/* Stepper indicators */}
          <div>
            <h2 className="text-lg font-bold text-slate-900">Quy trình đăng tin phòng trọ (5 Bước)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Tin đăng sau khi gửi sẽ được Admin kiểm duyệt trong vòng 24h.</p>
            
            <div className="grid grid-cols-5 gap-2 mt-4">
              {['1. Thông tin', '2. Vị trí', '3. Chi phí', '4. Tiện ích', '5. Hình ảnh'].map((label, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentStep(idx + 1)}
                  className={`py-2 rounded-xl text-xs font-semibold text-center transition ${
                    currentStep === idx + 1
                      ? 'bg-brand-600 text-white shadow-sm'
                      : currentStep > idx + 1
                      ? 'bg-brand-50 text-brand-700'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 1: GENERAL INFO */}
          {currentStep === 1 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Tiêu đề tin đăng (Rõ ràng, hấp dẫn)</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Phòng khép kín sạch đẹp có ban công ngõ 48 Phố Nhổn gần HaUI"
                  value={formData.tieuDe}
                  onChange={(e) => setFormData({ ...formData, tieuDe: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Loại phòng</label>
                  <select
                    value={formData.maLoaiPhong}
                    onChange={(e) => setFormData({ ...formData, maLoaiPhong: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  >
                    {categories.roomTypes.map(t => (
                      <option key={t.MaLoaiPhong} value={t.MaLoaiPhong}>{t.TenLoaiPhong}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Số người ở tối đa</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={formData.soNguoiToiDa}
                    onChange={(e) => setFormData({ ...formData, soNguoiToiDa: parseInt(e.target.value, 10) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mô tả chi tiết phòng trọ</label>
                <textarea
                  rows="4"
                  placeholder="Mô tả không gian, nội thất, giờ giấc, an ninh, tiện ích xung quanh..."
                  value={formData.moTa}
                  onChange={(e) => setFormData({ ...formData, moTa: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>
            </div>
          )}

          {/* STEP 2: LOCATION */}
          {currentStep === 2 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Khu vực / Phường</label>
                <select
                  value={formData.maKhuVuc}
                  onChange={(e) => setFormData({ ...formData, maKhuVuc: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                >
                  {categories.areas.map(a => (
                    <option key={a.MaKhuVuc} value={a.MaKhuVuc}>{a.TenKhuVuc} ({a.QuanHuyen})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Địa chỉ chi tiết (Số nhà, ngõ, đường)</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Số 18 ngõ 48 Phố Nhổn, phường Minh Khai, Bắc Từ Liêm"
                  value={formData.diaChiChiTiet}
                  onChange={(e) => setFormData({ ...formData, diaChiChiTiet: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Vĩ độ (GPS Latitude)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formData.viDo}
                    onChange={(e) => setFormData({ ...formData, viDo: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Kinh độ (GPS Longitude)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formData.kinhDo}
                    onChange={(e) => setFormData({ ...formData, kinhDo: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: COSTS */}
          {currentStep === 3 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Giá thuê hàng tháng (đ/tháng)</label>
                  <input
                    type="number"
                    step="100000"
                    value={formData.giaThue}
                    onChange={(e) => setFormData({ ...formData, giaThue: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium font-bold text-brand-700"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Tiền cọc giữ phòng (đ)</label>
                  <input
                    type="number"
                    step="100000"
                    value={formData.tienCoc}
                    onChange={(e) => setFormData({ ...formData, tienCoc: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Giá điện (đ/số kWh)</label>
                  <input
                    type="number"
                    value={formData.giaDien}
                    onChange={(e) => setFormData({ ...formData, giaDien: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Giá nước (đ/khối hoặc người)</label>
                  <input
                    type="number"
                    value={formData.giaNuoc}
                    onChange={(e) => setFormData({ ...formData, giaNuoc: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Phí dịch vụ chung (đ/người/tháng)</label>
                  <input
                    type="number"
                    value={formData.phiDichVu}
                    onChange={(e) => setFormData({ ...formData, phiDichVu: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Phí gửi xe máy (đ/xe/tháng)</label>
                  <input
                    type="number"
                    value={formData.phiGuiXe}
                    onChange={(e) => setFormData({ ...formData, phiGuiXe: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: FEATURES */}
          {currentStep === 4 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Diện tích phòng (m²)</label>
                <input
                  type="number"
                  value={formData.dienTich}
                  onChange={(e) => setFormData({ ...formData, dienTich: parseFloat(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-2">Chọn tiện ích có sẵn</label>
                <div className="grid grid-cols-3 gap-2">
                  {categories.amenities.map(am => (
                    <label key={am.MaTienIch} className="flex items-center gap-1.5 p-2 bg-slate-50 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.tienIchIds.includes(am.MaTienIch)}
                        onChange={() => {
                          const ids = formData.tienIchIds.includes(am.MaTienIch)
                            ? formData.tienIchIds.filter(i => i !== am.MaTienIch)
                            : [...formData.tienIchIds, am.MaTienIch];
                          setFormData({ ...formData, tienIchIds: ids });
                        }}
                        className="rounded text-brand-600"
                      />
                      <span className="truncate">{am.TenTienIch}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: PHOTOS */}
          {currentStep === 5 && (
            <div className="space-y-4 text-xs">
              <p className="text-slate-600">Đăng tải từ 3 đến 10 hình ảnh thật của phòng trọ:</p>
              <div className="space-y-2">
                {formData.hinhAnhUrls.map((url, i) => (
                  <input
                    key={i}
                    type="url"
                    placeholder={`URL Ảnh ${i + 1}`}
                    value={url}
                    onChange={(e) => {
                      const urls = [...formData.hinhAnhUrls];
                      urls[i] = e.target.value;
                      setFormData({ ...formData, hinhAnhUrls: urls });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStep(currentStep - 1)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs"
              >
                Quay lại
              </button>
            ) : <div></div>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCreateSubmit('NHAP')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs"
              >
                Lưu bản nháp
              </button>

              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs shadow-sm"
                >
                  Tiếp theo
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCreateSubmit('CHO_DUYET')}
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-md"
                >
                  Gửi duyệt tin đăng
                </button>
              )}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
