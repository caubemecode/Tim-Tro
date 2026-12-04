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
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import RoomCard, { formatVndPrice } from '../components/rooms/RoomCard';

const QUICK_LINKS = [
  { title: 'Gần HaUI Cơ sở 1', sub: 'Minh Khai, Phố Nhổn, Cầu Diễn', to: '/rooms?universityId=1', icon: GraduationCap },
  { title: 'Gần HaUI Cơ sở 2', sub: 'Tây Tựu, Bắc Từ Liêm', to: '/rooms?universityId=2', icon: GraduationCap },
  { title: 'Phòng dưới 2,5 triệu', sub: 'Lọc theo giá thuê gốc', to: '/rooms?maxPrice=2500000', icon: Wallet },
  { title: 'Phòng có giảm tháng đầu', sub: 'Trừ vào tiền thuê khi ký', to: '/rooms?hasVoucher=1', icon: Tag },
  { title: 'Tìm người ở ghép', sub: 'Số điện thoại hiện khi hai bên đồng ý', to: '/roommates', icon: Users },
  { title: 'Bản đồ điểm từng ngập', sub: 'Xem đường đi trước khi hẹn', to: '/map', icon: MapIcon },
];

const HOME_FAQS = [
  {
    q: 'Giảm tiền thuê tháng đầu áp dụng thế nào?',
    a: 'Bấm "Dùng ưu đãi" ở trang chi tiết phòng để giữ suất trong 24 giờ. Khi ký hợp đồng, chủ nhà trừ khoản giảm vào tiền thuê tháng đầu, sau đó hai bên cùng bấm xác nhận trên tài khoản.',
  },
  {
    q: 'Tổng chi phí hằng tháng có cộng tiền cọc không?',
    a: 'Không. Tiền thuê, điện, nước, dịch vụ và gửi xe tính theo đơn vị chủ nhà ghi. Tiền cọc nằm ở dòng riêng trong khoản cần chuẩn bị lúc nhận phòng.',
  },
  {
    q: 'Đặt lịch xem phòng có mất phí hay phải chuyển cọc trước không?',
    a: 'Không mất phí và không chuyển tiền trên website. Bạn chọn giờ từ 07:00 đến 21:00, đặt trước ít nhất 2 giờ, chủ nhà xác nhận rồi hai bên gặp tại phòng.',
  },
  {
    q: 'Tin đăng sai giá hoặc đã hết phòng thì báo ở đâu?',
    a: 'Trang chi tiết phòng có nút "Báo tin chưa đúng". Quản trị viên kiểm tra, xử lý và gửi kết quả vào mục thông báo trên tài khoản của bạn.',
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

  const [keyword, setKeyword] = useState('');
  const [universityId, setUniversityId] = useState('1');
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyVoucher, setOnlyVoucher] = useState(false);

  const [roomTab, setRoomTab] = useState('all');
  const [openFaq, setOpenFaq] = useState(0);
  const [heroImgBroken, setHeroImgBroken] = useState(false);

  const loadHomeData = async () => {
    setRoomsLoading(true);
    setRoomsError('');
    try {
      const [catRes, roomsRes] = await Promise.all([
        api.get('/categories/all'),
        api.get('/rooms?universityId=1&limit=12'),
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

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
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

  const voucherRooms = rooms.filter((r) => Boolean(r.bestVoucher));
  const filteredHomeRooms = rooms.filter((r) => {
    if (roomTab === 'voucher') return Boolean(r.bestVoucher);
    if (roomTab === 'budget') return Number(r.GiaThue) <= 2500000;
    return true;
  });

  const cost = featured?.costCalculation;
  const comp = cost?.components;
  const assume = cost?.assumptions;

  return (
    <div className="bg-white text-[#14201b]">
      <section className="ss-wrap pt-5 sm:pt-6" aria-labelledby="home-title">
        <div className="ss-hero-enter rounded-[28px] bg-[#f6f4ee] border border-[rgba(20,32,27,0.08)] p-4 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-7 px-1 sm:px-3 lg:py-5">
            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#0e3a2c]">
                <MapPin className="w-4 h-4" />
                Bắc Từ Liêm, Hà Nội
              </p>
              <h1
                id="home-title"
                className="font-display font-bold text-[clamp(34px,4.6vw,60px)] leading-[1.02] tracking-[-0.035em] text-[#14201b]"
              >
                Phòng trọ gần Đại học Công nghiệp Hà Nội
              </h1>
              <p className="text-[15.5px] sm:text-[17px] text-[#4a5650] leading-relaxed max-w-[46ch]">
                Giá thuê, tiền điện nước và tiền cọc ghi riêng từng khoản. Xem khoảng cách tới cổng trường rồi hẹn chủ nhà xem phòng trực tiếp.
              </p>
              <p className="text-sm font-semibold text-[#14201b] tabular-nums min-h-[20px]">
                {roomsLoading
                  ? ''
                  : rooms.length > 0
                  ? `${rooms.length} phòng còn trống, giá từ ${formatVndPrice(minPrice)}/tháng`
                  : 'Chưa có phòng trống trong khu vực này'}
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="bg-white rounded-[20px] border border-[rgba(20,32,27,0.1)] shadow-[0_18px_40px_-28px_rgba(20,32,27,0.45)] p-4 sm:p-5 space-y-3.5"
              aria-label="Tìm phòng"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="home-keyword" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Đường hoặc khu vực
                  </label>
                  <input
                    id="home-keyword"
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Nhổn, Tây Tựu"
                    className="ss-input !min-h-[44px]"
                  />
                </div>
                <div>
                  <label htmlFor="home-uni" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Gần trường
                  </label>
                  <select
                    id="home-uni"
                    value={universityId}
                    onChange={(e) => setUniversityId(e.target.value)}
                    className="ss-input !min-h-[44px]"
                  >
                    <option value="all">Tất cả khu vực</option>
                    {universities.map((u) => (
                      <option key={u.MaTruong} value={String(u.MaTruong)}>
                        {u.MaVietTat ? u.MaVietTat.replace(/_/g, ' ') : u.TenTruong}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="home-price" className="block text-xs font-semibold text-[#14201b] mb-1">
                    Giá thuê tối đa
                  </label>
                  <select
                    id="home-price"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="ss-input !min-h-[44px]"
                  >
                    <option value="">Mọi mức giá</option>
                    <option value="2000000">Dưới 2 triệu</option>
                    <option value="2500000">Dưới 2,5 triệu</option>
                    <option value="3000000">Dưới 3 triệu</option>
                    <option value="4000000">Dưới 4 triệu</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm text-[#14201b] cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={onlyVoucher}
                    onChange={(e) => setOnlyVoucher(e.target.checked)}
                    className="w-4 h-4 accent-[#0e3a2c] rounded"
                  />
                  <span>Chỉ phòng có giảm tháng đầu</span>
                </label>
                <button type="submit" className="ss-btn ss-btn-primary w-full sm:w-auto">
                  <Search className="w-4 h-4" />
                  <span>Tìm phòng</span>
                </button>
              </div>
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
                <div className="absolute left-3 right-3 bottom-3 sm:left-4 sm:right-4 sm:bottom-4 lg:right-auto lg:max-w-[390px] bg-white rounded-[16px] p-4 shadow-[0_18px_40px_-20px_rgba(10,30,22,0.5)]">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#4a5650]">
                    <span className="truncate">{featured.TenKhuVuc || 'Bắc Từ Liêm'}</span>
                    {featured.DienTich && <span className="shrink-0 tabular-nums">{featured.DienTich} m²</span>}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#14201b] leading-snug line-clamp-2">{featured.TieuDe}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-lg font-bold text-[#14201b] tabular-nums leading-none whitespace-nowrap shrink-0">
                      {formatVndPrice(featured.GiaThue)}
                      <span className="text-xs font-normal text-[#6b766f]">/tháng</span>
                    </p>
                    {featured.distanceToTargetUniversity?.distanceKm != null && (
                      <span className="text-[11px] font-semibold text-[#0e3a2c] bg-[#eef8d9] px-2.5 py-1 rounded-full whitespace-nowrap">
                        {`Cách ${(featured.distanceToTargetUniversity.universityCode || 'trường').replace(/_/g, ' ')} ~${String(featured.distanceToTargetUniversity.distanceKm).replace('.', ',')} km`}
                      </span>
                    )}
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

      <section className="ss-wrap pt-14 sm:pt-16 space-y-6" aria-labelledby="home-rooms">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 id="home-rooms" className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#14201b]">
              Phòng còn trống quanh HaUI
            </h2>
            <p className="text-sm text-[#4a5650] mt-1.5">
              {voucherRooms.length > 0
                ? `${voucherRooms.length} phòng đang giảm tiền thuê tháng đầu. Tin hết phòng tự ẩn khỏi danh sách.`
                : 'Chỉ hiện tin đã duyệt và còn phòng. Tin hết phòng tự ẩn khỏi danh sách.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc nhanh danh sách phòng">
            {[
              { id: 'all', label: `Tất cả (${rooms.length})` },
              { id: 'voucher', label: `Có giảm giá (${voucherRooms.length})` },
              { id: 'budget', label: 'Dưới 2,5 triệu' },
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
            {[1, 2, 3].map((n) => (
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
            <p className="text-sm font-semibold text-[#14201b]">Chưa có phòng nào khớp mục lọc này.</p>
            <button type="button" onClick={() => setRoomTab('all')} className="ss-btn ss-btn-outline">
              Xem tất cả phòng
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredHomeRooms.slice(0, 6).map((room) => (
              <RoomCard key={room.MaTin} room={room} />
            ))}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Link to="/rooms" className="ss-btn ss-btn-outline">
            <span>Xem tất cả phòng</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-quick">
        <h2 id="home-quick" className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#14201b]">
          Tìm theo trường, giá và nhu cầu
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_LINKS.map((item) => {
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

      {cost && comp && (
        <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-cost">
          <div className="rounded-[28px] bg-[#e3efe8] p-5 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h2 id="home-cost" className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#14201b] leading-tight">
                Chi phí một tháng, tính theo từng khoản
              </h2>
              <p className="text-[15px] text-[#4a5650] leading-relaxed max-w-[44ch]">
                Mỗi tin ghi điện theo kWh, nước theo khối hoặc theo người, phí dịch vụ và gửi xe đúng như chủ nhà báo. Tiền cọc để riêng, không cộng vào chi phí tháng.
              </p>
              <p className="text-sm text-[#4a5650]">
                Bảng bên cạnh lấy từ tin <Link to={`/rooms/${featured.MaTin}`} className="font-semibold text-[#0e3a2c] underline underline-offset-4">#{featured.MaTin}</Link>, ước tính cho {assume?.occupantCount || 1} người, {assume?.vehicleCount ?? 1} xe, {assume?.estimatedKwh ?? 100} kWh điện và {assume?.estimatedM3 ?? 2.5} m³ nước.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/compare" className="ss-btn ss-btn-primary">
                  So sánh chi phí 4 phòng
                </Link>
                <Link to={`/rooms/${featured.MaTin}`} className="ss-btn ss-btn-outline">
                  Xem phòng #{featured.MaTin}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-[20px] border border-[rgba(20,32,27,0.08)] shadow-[0_24px_50px_-34px_rgba(20,32,27,0.5)] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[rgba(20,32,27,0.1)]">
                  <p className="text-sm font-semibold text-[#14201b] truncate">{featured.TieuDe}</p>
                  <span className="font-mono text-xs text-[#6b766f] shrink-0">#{featured.MaTin}</span>
                </div>
                <CostRow label="Tiền thuê" value={formatVndPrice(comp.rent?.amount)} />
                <CostRow
                  label="Điện"
                  hint={comp.electric?.formula}
                  value={comp.electric?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.electric?.amount)}
                  muted={comp.electric?.isMissing}
                />
                <CostRow
                  label="Nước"
                  hint={comp.water?.formula}
                  value={comp.water?.isMissing ? 'Chưa ghi giá' : formatVndPrice(comp.water?.amount)}
                  muted={comp.water?.isMissing}
                />
                <CostRow
                  label="Dịch vụ"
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
                <CostRow label="Ước tính mỗi tháng" value={formatVndPrice(cost.totals?.monthlyTotal)} strong />
                <div className="mt-2 rounded-[14px] bg-[#f6f4ee] px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#4a5650]">Tiền cọc, trả lại khi hết hợp đồng</span>
                  <span className="font-semibold tabular-nums text-[#14201b]">
                    {comp.deposit?.isMissing ? 'Chưa ghi' : formatVndPrice(comp.deposit?.amount)}
                  </span>
                </div>
                {cost.totals?.firstMonth?.discount > 0 && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4a3500] bg-[#ffe9a8] px-2.5 py-1 rounded-full">
                    <Tag className="w-3.5 h-3.5" />
                    Tháng đầu giảm {formatVndPrice(cost.totals.firstMonth.discount)} tiền thuê
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="ss-wrap pt-16 sm:pt-20" aria-label="Ưu đãi và đăng tin">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-[28px] bg-[#f6f4ee] border border-[rgba(20,32,27,0.08)] p-6 sm:p-9 flex flex-col justify-between gap-7">
            <div className="space-y-3">
              <h2 className="font-display font-bold text-[clamp(24px,2.6vw,34px)] text-[#14201b] leading-tight">
                Giảm tiền thuê tháng đầu khi ký trực tiếp
              </h2>
              <p className="text-sm text-[#4a5650] leading-relaxed max-w-[46ch]">
                Website không thu tiền giữ chỗ. Suất giảm giữ trong 24 giờ, số tiền giảm khóa lại để hai bên đối chiếu lúc ký hợp đồng.
              </p>
              <ol className="pt-2 space-y-2.5 text-sm text-[#14201b]">
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">1</span>
                  <span>Bấm "Dùng ưu đãi" ở trang chi tiết phòng.</span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">2</span>
                  <span>Đến xem phòng, chủ nhà trừ khoản giảm vào tháng đầu.</span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-white border border-[rgba(20,32,27,0.12)] text-xs font-semibold grid place-items-center shrink-0">3</span>
                  <span>Chủ nhà và người thuê cùng bấm xác nhận.</span>
                </li>
              </ol>
            </div>
            <div>
              <Link to="/rooms?hasVoucher=1" className="ss-btn ss-btn-primary">
                Xem phòng đang giảm giá
              </Link>
            </div>
          </div>

          <div className="rounded-[28px] bg-[#0e3a2c] text-white p-6 sm:p-9 flex flex-col justify-between gap-7">
            <div className="space-y-3">
              <span className="w-11 h-11 rounded-[12px] bg-[#c4f26a] text-[#0e3a2c] grid place-items-center">
                <Building2 className="w-5 h-5" />
              </span>
              <h2 className="font-display font-bold text-[clamp(24px,2.6vw,34px)] text-white leading-tight">
                Cho thuê phòng quanh HaUI
              </h2>
              <p className="text-sm text-white/75 leading-relaxed max-w-[46ch]">
                Đăng tin với ít nhất 3 ảnh, ghi giá điện nước theo đơn vị. Tin chưa đủ ảnh được lưu nháp. Lịch hẹn, tin nhắn và trạng thái còn phòng quản lý ở Kênh chủ trọ.
              </p>
            </div>
            <div>
              <Link
                to={isLandlord ? '/landlord' : isAuthenticated ? '/profile?tab=become-landlord' : '/login?next=%2Fprofile%3Ftab%3Dbecome-landlord'}
                className="ss-btn ss-btn-lime"
              >
                {isLandlord ? 'Mở Kênh chủ trọ' : 'Đăng phòng cho thuê'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="ss-wrap pt-16 sm:pt-20" aria-labelledby="home-faq">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
            <h2 id="home-faq" className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#14201b]">
              Câu hỏi trước khi thuê
            </h2>
            <p className="text-sm text-[#4a5650] leading-relaxed max-w-[38ch]">
              Chưa thấy câu trả lời, bạn xem phản ánh của người đang thuê quanh Nhổn, Cầu Diễn và Tây Tựu.
            </p>
            <Link
              to="/community"
              className="inline-flex items-center gap-3 p-3 pr-4 rounded-[16px] border border-[rgba(20,32,27,0.1)] hover:border-[rgba(20,32,27,0.24)] transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-[#eef8d9] text-[#0e3a2c] grid place-items-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[#14201b]">Đọc phản ánh khu vực</span>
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
