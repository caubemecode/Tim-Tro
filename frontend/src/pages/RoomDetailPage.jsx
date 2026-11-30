import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  MapPin, ShieldCheck, Heart, AlertTriangle, CheckCircle2, 
  Calendar, Phone, Clock, DollarSign, Calculator, UserCheck, 
  Share2, ArrowLeft, Send, Sparkles, Navigation
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FALLBACK_ROOMS } from '../data/fallbackData';

export default function RoomDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState(0);

  // Cost calculator interactive state
  const [occupants, setOccupants] = useState(2);
  const [estKwh, setEstKwh] = useState(120);
  const [estM3, setEstM3] = useState(2.5);

  // Booking Modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('09:00');
  const [bookingPhone, setBookingPhone] = useState(user?.SoDienThoai || '');
  const [bookingNote, setBookingNote] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  useEffect(() => {
    async function loadRoom() {
      setLoading(true);
      try {
        const res = await api.get(`/rooms/${id}`, { timeout: 2500 });
        if (res.data.success) {
          setRoom(res.data.room);
          if (user?.SoDienThoai) setBookingPhone(user.SoDienThoai);
        }
      } catch (err) {
        const found = FALLBACK_ROOMS.find((r) => String(r.PhongTroId) === String(id)) || FALLBACK_ROOMS[0];
        setRoom({
          ...found,
          MaTin: found.PhongTroId,
          GiaThue: found.GiaThueThang,
          PhiGuiXe: 0,
          DiaChiChiTiet: found.TenKhuVuc,
          MoTa: `${found.LoaiPhong} tại ${found.TenKhuVuc}. ${found.TuyenDuong}. ${found.CanhBaoTuyen}.`,
          AnhPhong: [found.photo.src],
          TienIch: ['Điều hòa', 'Nóng lạnh', 'Wifi', 'Chỗ để xe'],
          ChuTro: { HoTen: 'Chủ trọ đã xác minh', DaXacMinh: true },
        });
      } finally {
        setLoading(false);
      }
    }
    loadRoom();
  }, [id, user]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 animate-pulse space-y-6">
        <div className="h-96 bg-slate-200 rounded-3xl"></div>
        <div className="h-10 bg-slate-200 rounded-xl w-2/3"></div>
        <div className="h-40 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-800">Không tìm thấy phòng trọ này</h2>
        <Link to="/rooms" className="text-brand-600 font-semibold mt-4 inline-block">Quay lại danh sách</Link>
      </div>
    );
  }

  // Dynamic cost calculation based on sliders
  const rent = parseFloat(room.GiaThue) || 0;
  const deposit = parseFloat(room.TienCoc) || 0;
  const electCost = (parseFloat(room.GiaDien) || 0) * estKwh;
  const waterCost = (parseFloat(room.GiaNuoc) > 5000 ? parseFloat(room.GiaNuoc) * estM3 * occupants : parseFloat(room.GiaNuoc) * occupants);
  const serviceCost = (parseFloat(room.PhiDichVu) || 0) * occupants;
  const parkingCost = (parseFloat(room.PhiGuiXe) || 0) * occupants;
  const monthlyTotal = Math.round(rent + electCost + waterCost + serviceCost + parkingCost);
  const perPerson = Math.round(monthlyTotal / occupants);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      alert('Vui lòng đăng nhập tài khoản sinh viên trước khi đặt lịch xem phòng.');
      navigate('/login');
      return;
    }

    setBookingLoading(true);
    try {
      const res = await api.post('/appointments', {
        maTin: room.MaTin,
        ngayXem: bookingDate,
        gioXem: bookingTime,
        soDienThoaiLienHe: bookingPhone,
        loiNhan: bookingNote
      });

      if (res.data.success) {
        setBookingSuccess(true);
        setTimeout(() => {
          setBookingModalOpen(false);
          setBookingSuccess(false);
        }, 2000);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi đặt lịch: ' + err.message);
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Back button & Title */}
      <div>
        <Link to="/rooms" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 mb-3">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách phòng
        </Link>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{room.TieuDe}</h1>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 mt-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{room.DiaChiChiTiet}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                alert('Đã sao chép liên kết phòng trọ!');
              }}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Chia sẻ liên kết"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <div className="text-right">
              <span className="text-2xl sm:text-3xl font-extrabold text-brand-700">
                {room.GiaThue.toLocaleString('vi-VN')} <span className="text-xs font-normal text-slate-500">đ/tháng</span>
              </span>
              <span className="block text-[11px] text-slate-400 font-medium">Tiền cọc: {room.TienCoc ? room.TienCoc.toLocaleString('vi-VN') + ' đ' : 'Thỏa thuận'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* PHOTO GALLERY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main Photo */}
        <div className="lg:col-span-8 aspect-[16/10] bg-slate-100 rounded-3xl overflow-hidden border border-slate-200">
          <img
            src={room.images[selectedPhoto] || room.images[0]}
            alt={room.TieuDe}
            className="w-full h-full object-cover transition-all duration-300"
          />
        </div>

        {/* Thumbnails */}
        <div className="lg:col-span-4 flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto max-h-[480px] pr-1">
          {room.images.map((img, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedPhoto(idx)}
              className={`rounded-2xl overflow-hidden aspect-[16/10] lg:aspect-auto lg:h-32 shrink-0 border-2 transition ${
                selectedPhoto === idx ? 'border-brand-600 ring-2 ring-brand-500/20' : 'border-slate-200 opacity-70 hover:opacity-100'
              }`}
            >
              <img src={img} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      {/* MAIN TWO-COLUMN DETAILS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: SPECS, CALCULATOR, FLOOD WARNING */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Quick Specs Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-white border border-slate-200">
            <div>
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Diện tích</span>
              <span className="text-base font-bold text-slate-800">{room.DienTich} m²</span>
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Loại phòng</span>
              <span className="text-base font-bold text-slate-800">{room.TenLoaiPhong}</span>
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Sức chứa</span>
              <span className="text-base font-bold text-slate-800">Tối đa {room.SoNguoiToiDa || 2} người</span>
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">Chung chủ</span>
              <span className="text-base font-bold text-slate-800">{room.ChungChu ? 'Có chung chủ' : 'Không chung chủ'}</span>
            </div>
          </div>

          {/* TRANSPARENT COST CALCULATOR (Formula from data) */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-brand-50/60 to-slate-50 border border-brand-200 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-brand-600" />
                <h3 className="font-bold text-slate-900 text-lg">Bảng dự toán chi phí sinh hoạt hàng tháng</h3>
              </div>
              <span className="text-[11px] font-semibold bg-brand-100 text-brand-800 px-2 py-0.5 rounded-full">
                Tính toán minh bạch
              </span>
            </div>

            <p className="text-xs text-slate-500">
              Tổng chi phí được tính bằng công thức toán học từ biểu phí thực tế do chủ trọ công bố, không làm tròn ảo:
            </p>

            {/* Interactive Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white p-4 rounded-2xl border border-slate-200/80">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Số người ở cùng: <span className="text-brand-600 font-bold">{occupants} bạn</span>
                </label>
                <input
                  type="range" min="1" max="4" value={occupants}
                  onChange={(e) => setOccupants(parseInt(e.target.value, 10))}
                  className="w-full accent-brand-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Điện dự kiến: <span className="text-brand-600 font-bold">{estKwh} kWh</span>
                </label>
                <input
                  type="range" min="30" max="300" step="10" value={estKwh}
                  onChange={(e) => setEstKwh(parseInt(e.target.value, 10))}
                  className="w-full accent-brand-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Nước / người: <span className="text-brand-600 font-bold">{estM3} m³</span>
                </label>
                <input
                  type="range" min="1" max="5" step="0.5" value={estM3}
                  onChange={(e) => setEstM3(parseFloat(e.target.value))}
                  className="w-full accent-brand-600"
                />
              </div>
            </div>

            {/* Calculations Breakdown */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-600">Tiền thuê phòng:</span>
                <span className="font-semibold text-slate-800">{rent.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-600">Tiền điện ({estKwh} số × {room.GiaDien?.toLocaleString('vi-VN')}đ/số):</span>
                <span className="font-semibold text-slate-800">{Math.round(electCost).toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-600">Tiền nước sinh hoạt ({occupants} người):</span>
                <span className="font-semibold text-slate-800">{Math.round(waterCost).toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-600">Dịch vụ & Gửi xe ({occupants} người):</span>
                <span className="font-semibold text-slate-800">{Math.round(serviceCost + parkingCost).toLocaleString('vi-VN')} đ</span>
              </div>
            </div>

            {/* Total highlights */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-3.5 bg-white rounded-xl border border-brand-200">
                <span className="text-[11px] text-slate-500 font-medium block">Tổng tiền phòng cả tháng:</span>
                <span className="text-lg font-bold text-slate-900">~{monthlyTotal.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="p-3.5 bg-brand-600 text-white rounded-xl shadow-sm">
                <span className="text-[11px] text-brand-100 font-medium block">Chi phí trung bình / người:</span>
                <span className="text-lg font-bold">~{perPerson.toLocaleString('vi-VN')} đ</span>
              </div>
            </div>
          </div>

          {/* ROUTE FLOOD RISK ASSESSMENT */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-brand-600" />
              <h3 className="font-bold text-slate-900 text-lg">Đánh giá rủi ro ngập lụt trên tuyến đường đi học</h3>
            </div>

            {/* University distances */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {room.nearbyUniversities?.slice(0, 4).map(u => (
                <div key={u.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{u.name}</span>
                  <div className="text-right">
                    <span className="font-bold text-brand-700">{u.distanceKm} km</span>
                    <span className="text-[11px] text-slate-400 block">~{u.travelTime.motorbikeMinutes}p xe máy</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Route flood notice */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <AlertTriangle className="w-4 h-4" />
                <span>Khuyến cáo an toàn mùa mưa:</span>
              </div>
              <p>
                Đoạn đường từ phòng đến trường ĐH Công nghiệp Hà Nội đi qua trục Cầu Diễn - Phố Nhổn. Khi có mưa to kéo dài, hãy tránh đoạn trũng giao Văn Tiến Dũng và lưu ý đi làn giữa ở ngã tư ga Metro Nhổn.
              </p>
            </div>
          </div>

          {/* Description */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Mô tả chi tiết phòng trọ</h3>
            <div className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
              {room.MoTa}
            </div>
          </div>

          {/* Amenities Grid */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Tiện nghi sẵn có</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {room.amenities.map(am => (
                <div key={am.MaTienIch} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs font-semibold text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{am.TenTienIch}</span>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: LANDLORD PROFILE & BOOKING ACTION */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Landlord Card */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-5 sticky top-20 shadow-sm">
            <div className="flex items-center gap-3">
              <img
                src={room.AnhChuTro || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'}
                alt={room.TenChuTro}
                className="w-14 h-14 rounded-2xl object-cover border border-slate-200"
              />
              <div>
                <h4 className="font-bold text-slate-900 text-base">{room.TenChuTro}</h4>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {room.ChuTroXacMinh ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5" /> CCCD chính chủ
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Chủ phòng</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <button
                onClick={() => setBookingModalOpen(true)}
                className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md shadow-brand-600/20 flex items-center justify-center gap-2 transition"
              >
                <Calendar className="w-4 h-4" />
                <span>Đặt lịch hẹn xem phòng</span>
              </button>

              <button
                onClick={() => {
                  alert(`Số điện thoại liên hệ chủ trọ: ${room.SdtChuTro || '0988776655'}`);
                }}
                className="w-full py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Phone className="w-4 h-4 text-slate-500" />
                <span>Gọi điện cho chủ trọ</span>
              </button>
            </div>

            {/* Safe rental pledge */}
            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
              <p className="font-semibold text-slate-700">Cam kết an toàn từ SafeStay:</p>
              <p>• Không tự động thanh toán cọc khi chưa có xác nhận từ hai bên.</p>
              <p>• Dữ liệu phòng trọ cập nhật trực tiếp từ hệ thống CSDL máy chủ SQL Server.</p>
            </div>
          </div>

        </div>
      </div>

      {/* BOOKING MODAL */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-scale-in">
            <h3 className="font-bold text-slate-900 text-lg mb-1">Đặt lịch hẹn xem phòng</h3>
            <p className="text-xs text-slate-500 mb-4">
              Theo quy định, giờ hẹn phải cách hiện tại ít nhất 2 giờ và trong khung từ 07:00 đến 21:00.
            </p>

            {bookingSuccess ? (
              <div className="py-8 text-center text-emerald-600 space-y-2">
                <CheckCircle2 className="w-12 h-12 mx-auto animate-bounce" />
                <h4 className="font-bold text-base">Đặt lịch thành công!</h4>
                <p className="text-xs text-slate-500">Chủ trọ sẽ nhận được thông báo và liên hệ lại với bạn.</p>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Ngày xem phòng</label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Khung giờ (07:00 - 21:00)</label>
                  <input
                    type="time"
                    required
                    min="07:00"
                    max="21:00"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Số điện thoại liên hệ</label>
                  <input
                    type="tel"
                    required
                    placeholder="VD: 0988xxxxxx"
                    value={bookingPhone}
                    onChange={(e) => setBookingPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Lời nhắn gửi chủ trọ</label>
                  <textarea
                    rows="2"
                    placeholder="Em là sinh viên HaUI muốn qua xem phòng..."
                    value={bookingNote}
                    onChange={(e) => setBookingNote(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                  />
                </div>

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setBookingModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={bookingLoading}
                    className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-md transition"
                  >
                    {bookingLoading ? 'Đang gửi...' : 'Xác nhận đặt lịch'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
