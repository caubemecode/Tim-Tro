import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Tag,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  MapPin,
  Wallet,
  Users,
  Map as MapIcon,
  GraduationCap,
  ChevronDown,
  MessageSquare,
  Building2,
  ImageOff,
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import RoomCard, { formatVndPrice } from '../components/rooms/RoomCard';

const RENTAL_CATEGORIES = [
  { title: 'Phòng trọ khép kín, gác lửng', sub: '1,1 – 2,9 triệu · Công tơ riêng, nấu ăn tại phòng', to: '/rooms?roomTypeId=1', icon: Building2 },
  { title: 'Chung cư mini & CHDV', sub: '2,2 – 4,5 triệu · Thang máy, khóa vân tay, đủ đồ', to: '/rooms?roomTypeId=2', icon: Building2 },
  { title: 'Ký túc xá tư nhân / Sleepbox', sub: '1,4 – 1,8 triệu · Tính theo giường, bao điện nước', to: '/rooms?roomTypeId=5', icon: Wallet },
  { title: 'Phòng đang giảm tháng đầu', sub: 'Xem thể lệ & danh sách nhà trọ áp dụng mã', to: '/vouchers', icon: Tag },
  { title: 'Tìm bạn ở ghép cùng trường', sub: 'Chỉ hiện số điện thoại khi hai bên đồng ý', to: '/roommates', icon: Users },
  { title: 'Bản đồ trường & điểm ngập', sub: 'Kiểm tra tuyến đường mưa lớn trước khi thuê', to: '/map', icon: MapIcon },
];

const HOME_FAQS = [
  {
    q: 'Vì sao chọn một số trường Quân đội hoặc Công an lại báo không có phòng trọ?',
    a: 'Các học viện, trường sĩ quan Quân đội và các trường Công an Nhân dân quản lý học viên ăn ở nội trú tập trung 100% trong doanh trại hoặc ký túc xá đơn vị nên sinh viên không thuê trọ bên ngoài. Nếu bạn tìm chỗ ở cho hệ dân sự hoặc người thân lên thăm, hãy chọn trường dân sự nằm cùng quận/thành phố để xem phòng trống lân cận.',
  },
  {
    q: 'Tiền trọ hàng tháng trên web có cộng lẫn tiền đặt cọc vào không?',
    a: 'Không. Tiền phòng, điện (theo kWh), nước (theo khối hoặc đầu người), phí dịch vụ và gửi xe được tính riêng cho chi phí hàng tháng. Tiền đặt cọc nằm ở dòng riêng để bạn biết tổng số tiền cần chuẩn bị ngày nhận chìa khóa.',
  },
  {
    q: 'Đặt lịch hẹn xem phòng có phải chuyển khoản giữ chỗ trước không?',
    a: 'Tuyệt đối không. SafeStay không thu phí xem phòng và không nhận tiền đặt cọc trên web. Bạn hẹn khung giờ 07:00 – 20:00, qua xem phòng tận mắt, kiểm tra giấy tờ chủ nhà và đồng hồ điện nước rồi mới ký hợp đồng.',
  },
  {
    q: 'Muốn so sánh nhiều phòng một lúc thì xem ở đâu cho nhanh?',
    a: 'Bạn bấm nút "So sánh" trên từng thẻ phòng để mở bảng đặt tối đa 4 phòng cạnh nhau, hoặc vào mục "Hỏi về phòng" gõ câu như "so sánh phòng 1 và phòng 2" để hệ thống kẻ bảng đối chiếu từng khoản.',
  },
];

function pickFeatured(rooms) {
  const withPhoto = rooms.filter((r) => r.thumbnail);
  return (
    withPhoto.find((r) => r.bestVoucher && r.costCalculation) ||
    withPhoto.find((r) => r.costCalculation) ||
    withPhoto[0] ||
    rooms[0] ||
    null
  );
}

function CostRow({ label, hint, value, strong = false, muted = false }) {
  return (
    <div className={`flex items-start justify-between gap-4 py-3 ${strong ? '' : 'border-b border-[rgba(20,32,27,0.08)]'}`}>
      <div className="min-w-0">
        <p className={`text-sm ${strong ? 'font-semibold text-[#14201b]' : 'text-[#14201b]'}`}>{label}</p>
        {hint && <p className="text-xs text-[#6b766f] mt-0.5">{hint}</p>}
      </div>
      <p
        className={`shrink-0 tabular-nums text-right ${
          strong ? 'font-display text-xl font-bold text-[#0e3a2c]' : muted ? 'text-sm text-[#6b766f]' : 'text-sm font-semibold text-[#14201b]'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { isLandlord, isAuthenticated } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState('');
  const [universities, setUniversities] = useState([]);

  // Hero search state
  const [heroRegion, setHeroRegion] = useState('');
  const [universityId, setUniversityId] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [keyword, setKeyword] = useState('');
  const [onlyVoucher, setOnlyVoucher] = useState(false);

  // 3-Region University Explorer state
  const [explorerRegion, setExplorerRegion] = useState('BAC');
  const [uniQuery, setUniQuery] = useState('');
  const [showOnlyBoarding, setShowOnlyBoarding] = useState(false);
  const [selectedBoardingUni, setSelectedBoardingUni] = useState(null);

  // Rooms Grid tab
  const [roomTab, setRoomTab] = useState('all');
  const [openFaq, setOpenFaq] = useState(0);
  const [heroImgBroken, setHeroImgBroken] = useState(false);

  const loadHomeData = async () => {
    setRoomsLoading(true);
    setRoomsError('');
    try {
      const [catRes, roomsRes] = await Promise.all([
        api.get('/categories/all'),
        api.get('/rooms?limit=30'),
      ]);
      if (catRes.data?.success) setUniversities(catRes.data.universities || []);
      if (roomsRes.data?.success) setRooms(roomsRes.data.data || []);
    } catch {
      setRooms([]);
      setRoomsError('Chưa tải được danh sách phòng. Kiểm tra kết nối mạng rồi thử lại.');
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
  }, []);

  const heroUniversities = useMemo(() => {
    if (!heroRegion) return universities;
    return universities.filter((u) => (u.Mien || 'BAC') === heroRegion);
  }, [universities, heroRegion]);

  const explorerUniversities = useMemo(() => {
    return universities.filter((u) => {
      if ((u.Mien || 'BAC') !== explorerRegion) return false;
      if (showOnlyBoarding && !u.NoiTruBatBuoc) return false;
      if (uniQuery.trim()) {
        const q = uniQuery.toLowerCase();
        return (
          String(u.TenTruong || '').toLowerCase().includes(q) ||
          String(u.MaVietTat || '').toLowerCase().includes(q) ||
          String(u.TinhThanh || '').toLowerCase().includes(q) ||
          String(u.CoSo || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [universities, explorerRegion, showOnlyBoarding, uniQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (heroRegion) params.set('region', heroRegion);
    if (universityId && universityId !== 'all') params.set('universityId', universityId);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (onlyVoucher) params.set('hasVoucher', '1');
    navigate(`/rooms?${params.toString()}`);
  };

  const featured = useMemo(() => pickFeatured(rooms), [rooms]);
  const minPrice = useMemo(() => {
    const prices = rooms.map((r) => Number(r.GiaThue)).filter((n) => n > 0);
    return prices.length ? Math.min(...prices) : null;
  }, [rooms]);

  const provinceCount = useMemo(() => {
    return new Set(rooms.map((r) => r.TinhThanh).filter(Boolean)).size || 1;
  }, [rooms]);

  const voucherRooms = rooms.filter((r) => Boolean(r.bestVoucher));
  const northRooms = rooms.filter((r) => (r.Mien || 'BAC') === 'BAC');
  const centralRooms = rooms.filter((r) => r.Mien === 'TRUNG');
  const southRooms = rooms.filter((r) => r.Mien === 'NAM');

  const filteredHomeRooms = rooms.filter((r) => {
    if (roomTab === 'BAC') return (r.Mien || 'BAC') === 'BAC';
    if (roomTab === 'TRUNG') return r.Mien === 'TRUNG';
    if (roomTab === 'NAM') return r.Mien === 'NAM';
    if (roomTab === 'voucher') return Boolean(r.bestVoucher);
    return true;
  });

  const cost = featured?.costCalculation;
  const comp = cost?.components;
  const assume = cost?.assumptions;

  return (
    <div className="bg-white text-[#14201b]">
      {/* 1. SPLIT HERO WITH 3-REGION UNIVERSITY SEARCH */}
      <section className="ss-wrap pt-5 sm:pt-6" aria-labelledby="home-title">
        <div className="ss-hero-enter rounded-[28px] bg-[#f6f4ee] border border-[rgba(20,32,27,0.08)] p-4 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-6 px-1 sm:px-3 lg:py-4">
            <div className="space-y-3.5">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#0e3a2c]">
                <MapPin className="w-4 h-4" />
                Phòng trọ sinh viên & người đi làm · Bắc - Trung - Nam
              </p>
              <h1
                id="home-title"
                className="font-display font-bold text-[clamp(32px,4.2vw,54px)] leading-[1.04] tracking-[-0.03em] text-[#14201b]"
              >
                Tìm phòng trọ quanh trường đại học trên cả nước
              </h1>
              <p className="text-[15px] sm:text-[16.5px] text-[#4a5650] leading-relaxed max-w-[48ch]">
                Tra cứu theo trường đại học ở cả 3 miền, xem trước tiền điện nước theo công tơ, tiền cọc tách riêng từng khoản và hẹn chủ nhà xem phòng tận nơi.
              </p>
              <p className="text-sm font-semibold text-[#14201b] tabular-nums min-h-[20px]">
                {roomsLoading
                  ? ''
                  : rooms.length > 0
                  ? `${rooms.length} phòng đang trống tại ${provinceCount} tỉnh thành · giá từ ${formatVndPrice(minPrice)}/tháng`
                  : 'Đang cập nhật danh sách phòng trống'}
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="bg-white rounded-[20px] border border-[rgba(20,32,27,0.1)] shadow-[0_18px_40px_-28px_rgba(20,32,27,0.45)] p-4 sm:p-5 space-y-3"
              aria-label="Tìm phòng theo miền và trường đại học"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="home-region" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Khu vực miền
                  </label>
                  <select
                    id="home-region"
                    value={heroRegion}
                    onChange={(e) => {
                      setHeroRegion(e.target.value);
                      setUniversityId('all');
                    }}
                    className="ss-input !min-h-[44px]"
                  >
                    <option value="">Cả 3 miền</option>
                    <option value="BAC">Miền Bắc</option>
                    <option value="TRUNG">Miền Trung</option>
                    <option value="NAM">Miền Nam</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="home-uni" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Trường đại học ({heroUniversities.length})
                  </label>
                  <select
                    id="home-uni"
                    value={universityId}
                    onChange={(e) => setUniversityId(e.target.value)}
                    className="ss-input !min-h-[44px]"
                  >
                    <option value="all">Tất cả các trường</option>
                    {heroUniversities.map((u) => (
                      <option key={u.MaTruong} value={String(u.MaTruong)}>
                        {u.NoiTruBatBuoc ? '[Nội trú] ' : ''}
                        {u.TenTruong} ({u.TinhThanh})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="home-price" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Mức giá thuê
                  </label>
                  <select
                    id="home-price"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="ss-input !min-h-[44px]"
                  >
                    <option value="">Mọi mức giá</option>
                    <option value="1800000">Dưới 1,8 triệu</option>
                    <option value="2500000">Dưới 2,5 triệu</option>
                    <option value="3500000">Dưới 3,5 triệu</option>
                    <option value="4500000">Dưới 4,5 triệu</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <input
                  id="home-keyword"
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Gõ tên đường, phường hoặc tỉnh (VD: Nhổn, Hòa Khánh, Pleiku, Thủ Đức...)"
                  className="ss-input !min-h-[42px] flex-1"
                />
                <button type="submit" className="ss-btn ss-btn-primary !min-h-[42px] shrink-0">
                  <Search className="w-4 h-4" />
                  <span>Tìm phòng</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4a5650] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyVoucher}
                  onChange={(e) => setOnlyVoucher(e.target.checked)}
                  className="w-4 h-4 accent-[#0e3a2c] rounded"
                />
                <span>Chỉ hiện phòng đang có mã giảm tiền thuê tháng đầu</span>
              </label>
            </form>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[400px] lg:min-h-[520px] rounded-[22px] overflow-hidden bg-[#ebe8df]">
            {featured?.thumbnail && !heroImgBroken ? (
              <Link to={`/rooms/${featured.MaTin}`} className="group block absolute inset-0 ss-photo" aria-label={featured.TieuDe}>
                <img
                  src={featured.thumbnail}
                  alt={featured.TieuDe}
                  fetchpriority="high"
                  onError={() => setHeroImgBroken(true)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute left-3 right-3 bottom-3 sm:left-4 sm:right-4 sm:bottom-4 lg:right-auto lg:max-w-[395px] bg-white rounded-[16px] p-4 shadow-[0_18px_40px_-20px_rgba(10,30,22,0.5)]">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#4a5650]">
                    <span className="truncate">
                      {featured.TenKhuVuc || 'Khu vực trường'}
                      {featured.TinhThanh ? ` · ${featured.TinhThanh}` : ''}
                    </span>
                    {featured.DienTich && <span className="shrink-0 tabular-nums">{featured.DienTich} m²</span>}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#14201b] leading-snug line-clamp-2">{featured.TieuDe}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-lg font-bold text-[#14201b] tabular-nums leading-none whitespace-nowrap shrink-0">
                      {formatVndPrice(featured.GiaThue)}
                      <span className="text-xs font-normal text-[#6b766f]">/tháng</span>
                    </p>
                    <span className="text-[11px] font-semibold text-[#0e3a2c] bg-[#eef8d9] px-2.5 py-1 rounded-full whitespace-nowrap">
                      {featured.KyThanhToan || 'Đóng 1 tháng, cọc 1 tháng'}
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="absolute inset-0 grid place-items-center text-[#6b766f]">
                {roomsLoading ? (
                  <span className="w-full h-full animate-pulse bg-[#ebe8df]" />
                ) : (
                  <span className="inline-flex flex-col items-center gap-2 text-sm">
                    <ImageOff className="w-7 h-7" />
                    Chưa có ảnh phòng
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. TRA CỨU THEO TRƯỜNG ĐẠI HỌC 3 MIỀN BẮC - TRUNG - NAM (CÓ QUY ĐỊNH NỘI TRÚ QUÂN SỰ) */}
      <section className="ss-wrap pt-14 sm:pt-16 space-y-5" aria-labelledby="home-uni-directory">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 id="home-uni-directory" className="font-display font-bold text-[clamp(25px,3vw,36px)] text-[#14201b]">
              Tìm trọ quanh trường Đại học · Bắc – Trung – Nam
            </h2>
            <p className="text-sm text-[#4a5650] mt-1 max-w-[64ch]">
              Chọn miền và bấm vào trường bạn theo học để lọc phòng quanh cổng trường. Các trường Quân đội & Công an quy định ở nội trú trong doanh trại sẽ được ghi chú riêng, không hiện trọ ngoài.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { code: 'BAC', label: `Miền Bắc (${universities.filter((u) => (u.Mien || 'BAC') === 'BAC').length})` },
              { code: 'TRUNG', label: `Miền Trung (${universities.filter((u) => u.Mien === 'TRUNG').length})` },
              { code: 'NAM', label: `Miền Nam (${universities.filter((u) => u.Mien === 'NAM').length})` },
            ].map((reg) => (
              <button
                key={reg.code}
                type="button"
                onClick={() => {
                  setExplorerRegion(reg.code);
                  setSelectedBoardingUni(null);
                }}
                className={`ss-chip ${explorerRegion === reg.code ? 'is-active' : ''}`}
              >
                {reg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] bg-[#f6f4ee] border border-[rgba(20,32,27,0.09)] p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6b766f] absolute left-3.5 top-3" />
              <input
                type="text"
                value={uniQuery}
                onChange={(e) => setUniQuery(e.target.value)}
                placeholder="Tìm nhanh tên trường, mã viết tắt hoặc tỉnh (VD: Bách Khoa, Pleiku, Cần Thơ, Quân y...)"
                className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-[rgba(20,32,27,0.16)] bg-white text-xs sm:text-sm"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#14201b] cursor-pointer">
              <input
                type="checkbox"
                checked={showOnlyBoarding}
                onChange={(e) => setShowOnlyBoarding(e.target.checked)}
                className="w-4 h-4 accent-[#0e3a2c] rounded"
              />
              <span>Chỉ xem khối trường Quân đội / Công an (ở nội trú)</span>
            </label>
          </div>

          {selectedBoardingUni && (
            <div className="p-4 rounded-2xl bg-[#ffe9a8]/70 border border-[rgba(74,53,0,0.2)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#14201b]">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#4a3500] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block">
                    {selectedBoardingUni.TenTruong} ({selectedBoardingUni.CoSo}) — Không có trọ thuê bên ngoài
                  </strong>
                  <span className="text-[#4a5650]">
                    {selectedBoardingUni.GhiChuNoiTru ||
                      'Trường thuộc khối Quân đội / Công an quy định học viên ăn ở nội trú tập trung 100% trong doanh trại nhà trường.'}
                  </span>
                </div>
              </div>
              <Link
                to={`/rooms?province=${encodeURIComponent(selectedBoardingUni.TinhThanh)}`}
                className="ss-btn ss-btn-outline !min-h-[38px] !px-4 !text-xs shrink-0"
              >
                Xem trọ dân sự tại {selectedBoardingUni.TinhThanh}
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {explorerUniversities.map((u) => {
              const isBoarding = Boolean(u.NoiTruBatBuoc);
              if (isBoarding) {
                return (
                  <button
                    key={u.MaTruong}
                    type="button"
                    onClick={() => setSelectedBoardingUni(u)}
                    className="text-left p-3 rounded-xl bg-white/80 border border-dashed border-[rgba(74,53,0,0.3)] hover:bg-[#ffe9a8]/35 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#4a3500]">
                        {String(u.MaVietTat || '').replace(/_/g, ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#ffe9a8] text-[#4a3500] text-[10px] font-semibold">
                        Ở nội trú 100%
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#14201b] line-clamp-1">{u.TenTruong}</p>
                    <p className="text-[11px] text-[#6b766f] truncate">
                      {u.TinhThanh} · Không phát sinh trọ thuê
                    </p>
                  </button>
                );
              }

              return (
                <Link
                  key={u.MaTruong}
                  to={`/rooms?region=${u.Mien || 'BAC'}&universityId=${u.MaTruong}`}
                  className="group p-3 rounded-xl bg-white border border-[rgba(20,32,27,0.1)] hover:border-[#0e3a2c] transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#0e3a2c]">
                      {String(u.MaVietTat || '').replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10.5px] font-medium text-[#6b766f]">{u.TinhThanh}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#14201b] line-clamp-1 group-hover:text-[#0e3a2c]">
                    {u.TenTruong}
                  </p>
                  <p className="text-[11px] text-[#6b766f] truncate">{u.CoSo}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. DANH SÁCH PHÒNG ĐANG CÒN TRỐNG 3 MIỀN */}
      <section className="ss-wrap pt-14 sm:pt-16 space-y-6" aria-labelledby="home-rooms">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 id="home-rooms" className="font-display font-bold text-[clamp(26px,3vw,36px)] text-[#14201b]">
              Phòng trọ mới đăng còn chỗ trống
            </h2>
            <p className="text-sm text-[#4a5650] mt-1">
              Tin đã kiểm duyệt ảnh thật và đơn giá điện nước; phòng đã cho thuê tự động rút khỏi danh sách.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc phòng theo miền">
            {[
              { id: 'all', label: `Tất cả (${rooms.length})` },
              { id: 'BAC', label: `Miền Bắc (${northRooms.length})` },
              { id: 'TRUNG', label: `Miền Trung (${centralRooms.length})` },
              { id: 'NAM', label: `Miền Nam (${southRooms.length})` },
              { id: 'voucher', label: `Giảm tháng đầu (${voucherRooms.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={roomTab === tab.id}
                onClick={() => setRoomTab(tab.id)}
                className={`ss-chip ${roomTab === tab.id ? 'is-active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {roomsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 rounded-[18px] bg-[#f4f2ec] animate-pulse" />
            ))}
          </div>
        ) : roomsError ? (
          <div className="rounded-[18px] bg-[#f4f2ec] p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-[#b4232f] mx-auto" />
            <p className="text-sm font-semibold text-[#14201b]">{roomsError}</p>
            <button type="button" onClick={loadHomeData} className="ss-btn ss-btn-primary">
              <RefreshCw className="w-4 h-4" />
              <span>Tải lại danh sách</span>
            </button>
          </div>
        ) : filteredHomeRooms.length === 0 ? (
          <div className="rounded-[18px] bg-[#f4f2ec] p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#14201b]">Chưa có phòng trống ở mục này.</p>
            <button type="button" onClick={() => setRoomTab('all')} className="ss-btn ss-btn-outline">
              Xem lại toàn bộ phòng
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredHomeRooms.slice(0, 9).map((room) => (
              <RoomCard key={room.MaTin} room={room} />
            ))}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Link
            to={roomTab === 'BAC' || roomTab === 'TRUNG' || roomTab === 'NAM' ? `/rooms?region=${roomTab}` : '/rooms'}
            className="ss-btn ss-btn-outline"
          >
            <span>Xem toàn bộ {rooms.length} phòng đang mở</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 4. PHÂN LOẠI NHU CẦU THUÊ PHỔ BIẾN */}
      <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-quick">
        <h2 id="home-quick" className="font-display font-bold text-[clamp(26px,3vw,36px)] text-[#14201b]">
          Chọn nhanh theo loại hình chỗ ở
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {RENTAL_CATEGORIES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to={item.to}
                className="group flex items-center gap-4 p-4 rounded-[16px] border border-[rgba(20,32,27,0.1)] bg-white hover:border-[rgba(20,32,27,0.24)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(20,32,27,0.4)] transition-all"
              >
                <span className="w-11 h-11 rounded-[12px] bg-[#eef8d9] text-[#0e3a2c] grid place-items-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-[15px] font-semibold text-[#14201b] leading-snug">{item.title}</strong>
                  <span className="block text-xs text-[#6b766f] mt-0.5">{item.sub}</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#6b766f] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-[#14201b]" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. BẢNG BÓC TÁCH CHI PHÍ MẪU */}
      {cost && comp && (
        <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-cost">
          <div className="rounded-[28px] bg-[#e3efe8] p-5 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h2 id="home-cost" className="font-display font-bold text-[clamp(26px,3vw,36px)] text-[#14201b] leading-tight">
                Tính trước tổng tiền ở thực tế mỗi tháng
              </h2>
              <p className="text-[15px] text-[#4a5650] leading-relaxed max-w-[44ch]">
                Thay vì chỉ nhìn giá phòng niêm yết rồi bị đội phí lúc dọn vào, mỗi tin đều tách rõ điện, nước, dịch vụ chung, chỗ để xe và tiền cọc hoàn lại.
              </p>
              <p className="text-sm text-[#4a5650]">
                Ví dụ thực tế từ tin <Link to={`/rooms/${featured.MaTin}`} className="font-semibold text-[#0e3a2c] underline underline-offset-4">#{featured.MaTin}</Link> cho {assume?.occupantCount || 1} người ở, {assume?.vehicleCount ?? 1} xe máy, dùng {assume?.estimatedKwh ?? 100} số điện và {assume?.estimatedM3 ?? 2.5} khối nước:
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/compare" className="ss-btn ss-btn-primary">
                  Đặt 4 phòng lên bảng so sánh
                </Link>
                <Link to="/chatbot" className="ss-btn ss-btn-outline">
                  Nhờ kẻ bảng so sánh nhanh
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-[20px] border border-[rgba(20,32,27,0.08)] shadow-[0_24px_50px_-34px_rgba(20,32,27,0.5)] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[rgba(20,32,27,0.1)]">
                  <p className="text-sm font-semibold text-[#14201b] truncate">{featured.TieuDe}</p>
                  <span className="font-mono text-xs text-[#6b766f] shrink-0">#{featured.MaTin}</span>
                </div>
                <CostRow label="Tiền thuê phòng" value={formatVndPrice(comp.rent?.amount)} />
                <CostRow
                  label="Tiền điện"
                  hint={comp.electric?.formula}
                  value={comp.electric?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.electric?.amount)}
                  muted={comp.electric?.isMissing}
                />
                <CostRow
                  label="Tiền nước"
                  hint={comp.water?.formula}
                  value={comp.water?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.water?.amount)}
                  muted={comp.water?.isMissing}
                />
                <CostRow
                  label="Phí dịch vụ chung"
                  hint={comp.service?.formula}
                  value={comp.service?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.service?.amount)}
                  muted={comp.service?.isMissing}
                />
                <CostRow
                  label="Gửi xe"
                  hint={comp.parking?.formula}
                  value={comp.parking?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.parking?.amount)}
                  muted={comp.parking?.isMissing}
                />
                <CostRow label="Tổng chi phí sinh hoạt / tháng" value={formatVndPrice(cost.totals?.monthlyTotal)} strong />
                <div className="mt-2 rounded-[14px] bg-[#f6f4ee] px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#4a5650]">Tiền đặt cọc (hoàn trả khi thanh lý đúng hạn)</span>
                  <span className="font-semibold tabular-nums text-[#14201b]">
                    {comp.deposit?.isMissing ? 'Chưa ghi' : formatVndPrice(comp.deposit?.amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. DUO ƯU ĐÃI & DÀNH CHO CHỦ NHÀ */}
      <section className="ss-wrap pt-16 sm:pt-20" aria-label="Ưu đãi và đăng tin">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-[28px] bg-[#f6f4ee] border border-[rgba(20,32,27,0.08)] p-6 sm:p-9 flex flex-col justify-between gap-7">
            <div className="space-y-3">
              <h2 className="font-display font-bold text-[clamp(24px,2.6vw,34px)] text-[#14201b] leading-tight">
                Giữ mã giảm tháng đầu, xem phòng ưng mới ký
              </h2>
              <p className="text-sm text-[#4a5650] leading-relaxed max-w-[46ch]">
                Không thu cọc online. Bạn giữ mã trên web trong 24 giờ, đến xem phòng trực tiếp, chủ nhà trừ khoản giảm thẳng vào tiền nhà tháng đầu rồi hai bên cùng bấm xác nhận.
              </p>
              <ol className="pt-2 space-y-2.5 text-sm text-[#14201b]">
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">1</span>
                  <span>Bấm giữ mã ưu đãi tại trang chi tiết phòng.</span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">2</span>
                  <span>Qua xem thực tế, ký hợp đồng và trừ tiền tháng đầu.</span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">3</span>
                  <span>Chủ nhà và người thuê cùng xác nhận trên tài khoản.</span>
                </li>
              </ol>
            </div>
            <div>
              <Link to="/rooms?hasVoucher=1" className="ss-btn ss-btn-primary">
                Xem các phòng đang giảm tháng đầu
              </Link>
            </div>
          </div>

          <div className="rounded-[28px] bg-[#0e3a2c] text-white p-6 sm:p-9 flex flex-col justify-between gap-7">
            <div className="space-y-3">
              <span className="w-11 h-11 rounded-[12px] bg-[#c4f26a] text-[#0e3a2c] grid place-items-center">
                <Building2 className="w-5 h-5" />
              </span>
              <h2 className="font-display font-bold text-[clamp(24px,2.6vw,34px)] text-white leading-tight">
                Chủ nhà đăng phòng trống trên cả 3 miền
              </h2>
              <p className="text-sm text-white/75 leading-relaxed max-w-[46ch]">
                Chụp từ 3 ảnh phòng thật, ghi rõ đơn giá điện nước, nội thất bàn giao và giờ mở cổng. Quản lý lịch hẹn khách xem và bật/tắt trạng thái còn phòng ngay trong Kênh chủ trọ.
              </p>
            </div>
            <div>
              <Link
                to={isLandlord ? '/landlord' : isAuthenticated ? '/profile?tab=become-landlord' : '/login?next=%2Fprofile%3Ftab%3Dbecome-landlord'}
                className="ss-btn ss-btn-lime"
              >
                {isLandlord ? 'Mở Kênh chủ trọ' : 'Đăng tin cho thuê phòng'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-faq">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
            <h2 id="home-faq" className="font-display font-bold text-[clamp(26px,3vw,36px)] text-[#14201b]">
              Thắc mắc hay gặp khi đi thuê
            </h2>
            <p className="text-sm text-[#4a5650] leading-relaxed max-w-[38ch]">
              Xem thêm các phản ánh đường ngập, kinh nghiệm kiểm tra hợp đồng và chia sẻ thực tế từ sinh viên các trường.
            </p>
            <Link
              to="/community"
              className="inline-flex items-center gap-3 p-3 pr-4 rounded-[16px] border border-[rgba(20,32,27,0.1)] hover:border-[rgba(20,32,27,0.24)] transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-[#eef8d9] text-[#0e3a2c] grid place-items-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[#14201b]">Xem mục Phản ánh khu vực</span>
              <ArrowRight className="w-4 h-4 text-[#6b766f]" />
            </Link>
          </div>

          <div className="lg:col-span-8 space-y-2.5">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`ss-acc-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-[15px] sm:text-base text-[#14201b]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-[#4a5650] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div className="ss-acc-body">
                    <div>
                      <p className="px-5 pb-5 text-sm text-[#4a5650] leading-relaxed">{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
