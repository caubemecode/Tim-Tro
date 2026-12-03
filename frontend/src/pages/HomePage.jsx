import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Tag,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  GitCompare,
  MessageCircleQuestion,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  Building2,
  MapPin,
  Home,
  Wallet,
  ChevronDown,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import RoomCard from '../components/rooms/RoomCard';

const NEED_TILES = [
  {
    title: 'Gần HaUI Cơ sở 1',
    sub: 'Nhổn · Minh Khai',
    to: '/rooms?universityId=1',
    bg: 'bg-[#ffe58c]',
    icon: MapPin,
  },
  {
    title: 'Gần HaUI Cơ sở 2',
    sub: 'Khu vực Tây Tựu',
    to: '/rooms?universityId=2',
    bg: 'bg-[#c8dbf8]',
    icon: MapPin,
  },
  {
    title: 'Có ưu đãi tháng đầu',
    sub: 'Trừ trực tiếp khi ký',
    to: '/rooms?hasVoucher=1',
    bg: 'bg-[#fdd1bd]',
    icon: Tag,
  },
  {
    title: 'Phòng dưới 2,5 triệu',
    sub: 'Tiết kiệm cho sinh viên',
    to: '/rooms?maxPrice=2500000',
    bg: 'bg-[#aee6e1]',
    icon: Wallet,
  },
  {
    title: 'Tìm bạn ở ghép',
    sub: 'Ẩn SĐT tới khi đồng ý',
    to: '/roommates',
    bg: 'bg-[#f9d2e2]',
    icon: Home,
  },
  {
    title: 'Bản đồ & điểm ngập',
    sub: 'Xem trước khi đi thuê',
    to: '/map',
    bg: 'bg-[#c6efe0]',
    icon: Building2,
  },
];

const HOME_FAQS = [
  {
    q: 'Ưu đãi tiền thuê tháng đầu áp dụng như thế nào?',
    a: 'Bạn bấm "Dùng ưu đãi" ngay tại trang chi tiết phòng để giữ suất trong 24 giờ. Khi đến xem phòng và ký hợp đồng trực tiếp với chủ trọ, chủ trọ trừ thẳng khoản giảm vào tiền thuê tháng đầu tiên, sau đó hai bên cùng xác nhận trên tài khoản.',
  },
  {
    q: 'Tổng chi phí hàng tháng có cộng tiền cọc vào không?',
    a: 'Không. Hệ thống luôn tách riêng tiền thuê gốc, điện, nước, dịch vụ, gửi xe theo đúng đơn vị của từng nhà trọ và đặt tiền cọc thành dòng riêng ở khoản cần chuẩn bị lúc nhận phòng.',
  },
  {
    q: 'Đặt lịch xem phòng có mất phí hay phải chuyển cọc trước không?',
    a: 'Hoàn toàn miễn phí và không thu bất kỳ khoản tiền cọc nào trên website. Bạn chọn khung giờ 07:00 – 21:00 (đặt trước tối thiểu 2 giờ) để chủ trọ xác nhận và đến xem phòng thực tế.',
  },
  {
    q: 'Nếu thấy tin đăng sai giá hoặc đã hết phòng thì báo ở đâu?',
    a: 'Ngay tại trang chi tiết phòng có nút "Báo tin chưa đúng thực tế". Phản ánh của bạn được chuyển thẳng cho quản trị viên kiểm tra, xử lý và gửi thông báo phản hồi lại vào tài khoản.',
  },
];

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

  const loadHomeData = async () => {
    setRoomsLoading(true);
    setRoomsError('');
    try {
      const [catRes, roomsRes] = await Promise.all([
        api.get('/categories/all'),
        api.get('/rooms?universityId=1&limit=12'),
      ]);
      if (catRes.data?.success) {
        setUniversities(catRes.data.universities || []);
      }
      if (roomsRes.data?.success) {
        setRooms(roomsRes.data.data || []);
      }
    } catch {
      setRooms([]);
      setRoomsError('Chưa tải được danh sách phòng đang mở. Kiểm tra kết nối và thử lại.');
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

  const voucherRooms = rooms.filter((r) => Boolean(r.bestVoucher));
  const filteredHomeRooms = rooms.filter((r) => {
    if (roomTab === 'voucher') return Boolean(r.bestVoucher);
    if (roomTab === 'budget') return Number(r.GiaThue) <= 2500000;
    return true;
  });

  return (
    <div className="bg-white text-[#15162e]">
      <section className="ss-wrap pt-5">
        <div className="rounded-[32px] bg-[#c4f26a] px-5 sm:px-9 lg:px-11 pt-7 sm:pt-9 pb-7 sm:pb-9 overflow-hidden ss-hero-enter">
          <h1 className="font-display font-extrabold text-[#1b1b4d] text-[clamp(38px,7.2vw,108px)] leading-[0.94] tracking-[-0.048em]">
            Ở trọ an tâm.
          </h1>

          <div className="mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[15.5px] sm:text-[17px] font-medium text-[#1b1b4d] leading-relaxed max-w-[34ch]">
                Phòng còn trống quanh trường, rõ đơn giá điện nước tách riêng tiền cọc và nhận giảm trực tiếp tiền thuê tháng đầu khi ký với chủ nhà.
              </p>

              <ul className="flex flex-wrap gap-4 sm:gap-5">
                <li className="flex items-center gap-2.5 text-xs font-semibold text-[#1b1b4d]">
                  <span className="w-10 h-10 rounded-full bg-white text-[#0e3a2c] grid place-items-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span className="leading-snug">
                    Xem phòng trực tiếp
                    <br />
                    Không thu cọc online
                  </span>
                </li>
                <li className="flex items-center gap-2.5 text-xs font-semibold text-[#1b1b4d]">
                  <span className="w-10 h-10 rounded-full bg-white text-[#0e3a2c] grid place-items-center shrink-0">
                    <Tag className="w-4 h-4" />
                  </span>
                  <span className="leading-snug">
                    Giảm tiền tháng đầu
                    <br />
                    Hai bên cùng xác nhận
                  </span>
                </li>
              </ul>
            </div>

            <form
              onSubmit={handleSearch}
              className="lg:col-span-7 bg-white rounded-[22px] p-4 sm:p-5 shadow-[0_12px_32px_rgba(21,40,10,0.09)] space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-lg sm:text-xl text-[#1b1b4d]">
                  Tìm phòng gần trường
                </h2>
                <span className="text-xs font-semibold text-[#0e3a2c] bg-[#ecfbcf] px-2.5 py-1 rounded-full">
                  {rooms.length} phòng đang mở
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="home-keyword" className="block text-xs font-semibold text-[#1b1b4d] mb-1">
                    Khu vực / tên đường
                  </label>
                  <input
                    id="home-keyword"
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Phố Nhổn, Tây Tựu..."
                    className="ss-input !min-h-[44px]"
                  />
                </div>

                <div>
                  <label htmlFor="home-uni" className="block text-xs font-semibold text-[#1b1b4d] mb-1">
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
                        {u.MaVietTat ? `${u.MaVietTat} — ${u.CoSo}` : `${u.TenTruong} (${u.CoSo})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="home-price" className="block text-xs font-semibold text-[#1b1b4d] mb-1">
                    Mức giá thuê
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1b1b4d] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyVoucher}
                    onChange={(e) => setOnlyVoucher(e.target.checked)}
                    className="w-4 h-4 accent-[#0e3a2c] rounded"
                  />
                  <span>Chỉ xem phòng có ưu đãi tháng đầu</span>
                </label>

                <button type="submit" className="ss-btn ss-btn-navy !min-h-[44px] w-full sm:w-auto">
                  <Search className="w-4 h-4" />
                  <span>Tìm phòng ngay</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        <ul className="mt-4 rounded-[22px] bg-[#f2f4f1] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[rgba(27,27,77,0.1)]">
          <li className="flex items-center gap-3.5 px-5 py-4">
            <span className="w-11 h-11 rounded-[14px] bg-white text-[#0e3a2c] grid place-items-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div>
              <strong className="block text-sm font-semibold text-[#1b1b4d]">Điện nước rõ đơn vị</strong>
              <small className="text-xs text-[#545a6b]">Phân tách theo kWh, m³, người hay phòng</small>
            </div>
          </li>
          <li className="flex items-center gap-3.5 px-5 py-4">
            <span className="w-11 h-11 rounded-[14px] bg-white text-[#0e3a2c] grid place-items-center shrink-0">
              <Tag className="w-5 h-5" />
            </span>
            <div>
              <strong className="block text-sm font-semibold text-[#1b1b4d]">Giảm tiền thuê tháng đầu</strong>
              <small className="text-xs text-[#545a6b]">Giữ suất 24 giờ, khóa mức giảm cam kết</small>
            </div>
          </li>
          <li className="flex items-center gap-3.5 px-5 py-4">
            <span className="w-11 h-11 rounded-[14px] bg-white text-[#0e3a2c] grid place-items-center shrink-0">
              <Calendar className="w-5 h-5" />
            </span>
            <div>
              <strong className="block text-sm font-semibold text-[#1b1b4d]">Hẹn xem trực tiếp</strong>
              <small className="text-xs text-[#545a6b]">Khung 07:00 – 21:00, nhắn thẳng chủ nhà</small>
            </div>
          </li>
          <li className="flex items-center gap-3.5 px-5 py-4">
            <span className="w-11 h-11 rounded-[14px] bg-white text-[#0e3a2c] grid place-items-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <strong className="block text-sm font-semibold text-[#1b1b4d]">Kiểm duyệt tin & báo cáo</strong>
              <small className="text-xs text-[#545a6b]">Tin sai giá hoặc hết phòng được xử lý ngay</small>
            </div>
          </li>
        </ul>
      </section>

      <section className="ss-wrap py-10 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#1b1b4d]">
              Chọn nhanh theo nhu cầu
            </h2>
            <p className="text-sm text-[#545a6b] mt-1">
              Lọc theo cơ sở trường học, mức giá sinh viên hoặc phòng có giảm giá tháng đầu.
            </p>
          </div>
          <Link to="/rooms" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1b1b4d] hover:underline underline-offset-4">
            <span>Xem tất cả phòng</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {NEED_TILES.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link key={tile.title} to={tile.to} className="group grid gap-2.5">
                <div className={`relative aspect-[5/4] rounded-[18px] ${tile.bg} p-4 flex flex-col justify-between overflow-hidden transition-transform duration-200 group-hover:-translate-y-1`}>
                  <span className="w-11 h-11 rounded-[14px] bg-white/85 text-[#1b1b4d] grid place-items-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="self-end w-8 h-8 rounded-full bg-white text-[#1b1b4d] grid place-items-center opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="px-0.5">
                  <strong className="block text-sm font-semibold text-[#1b1b4d] leading-snug">{tile.title}</strong>
                  <small className="block text-xs text-[#6b7182]">{tile.sub}</small>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="ss-wrap py-6 sm:py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#1b1b4d]">
              Phòng đang còn trống
            </h2>
            <p className="text-sm text-[#545a6b] mt-1">
              {voucherRooms.length > 0
                ? `Hiện có ${voucherRooms.length} phòng áp dụng giảm trực tiếp tiền thuê tháng đầu.`
                : 'Chỉ hiển thị tin đã duyệt, còn phòng và còn hạn.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `Tất cả (${rooms.length})` },
              { id: 'voucher', label: `Có ưu đãi (${voucherRooms.length})` },
              { id: 'budget', label: 'Dưới 2,5 triệu' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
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
              <div key={n} className="h-80 rounded-[22px] bg-[#f2f4f1] animate-pulse" />
            ))}
          </div>
        ) : roomsError ? (
          <div className="rounded-[22px] bg-[#f2f4f1] p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-[#b4232f] mx-auto" />
            <p className="text-sm font-semibold text-[#1b1b4d]">{roomsError}</p>
            <button type="button" onClick={loadHomeData} className="ss-btn ss-btn-navy">
              <RefreshCw className="w-4 h-4" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : filteredHomeRooms.length === 0 ? (
          <div className="rounded-[22px] bg-[#f2f4f1] p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#1b1b4d]">Chưa có phòng nào khớp mục lọc này.</p>
            <button type="button" onClick={() => setRoomTab('all')} className="ss-btn ss-btn-outline">
              Xem lại tất cả phòng
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredHomeRooms.map((room) => (
              <RoomCard key={room.MaTin} room={room} />
            ))}
          </div>
        )}
      </section>

      <section className="ss-wrap py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-[32px] bg-[#ffe58c] p-7 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#1b1b4d] text-xs font-semibold">
                <Tag className="w-3.5 h-3.5 text-[#0e3a2c]" />
                Ưu đãi tháng đầu
              </span>
              <h2 className="font-display font-bold text-[clamp(26px,2.8vw,36px)] text-[#1b1b4d] leading-tight">
                Giữ suất giảm giá, ký trực tiếp mới xác nhận
              </h2>
              <p className="text-sm text-[#1b1b4d]/80 leading-relaxed max-w-[44ch]">
                Không cần chuyển tiền trước trên web. Hệ thống giữ suất trong 24 giờ và khóa số tiền giảm để hai bên cùng kiểm tra lúc ký hợp đồng thuê phòng.
              </p>
              <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-xs">
                <li className="p-3 rounded-[16px] bg-white/75 text-[#1b1b4d]">
                  <strong className="block font-mono text-[#0e3a2c]">01</strong>
                  Bấm Dùng ưu đãi ngay tại tin phòng
                </li>
                <li className="p-3 rounded-[16px] bg-white/75 text-[#1b1b4d]">
                  <strong className="block font-mono text-[#0e3a2c]">02</strong>
                  Đến xem phòng & trừ thẳng tháng đầu
                </li>
                <li className="p-3 rounded-[16px] bg-white/75 text-[#1b1b4d]">
                  <strong className="block font-mono text-[#0e3a2c]">03</strong>
                  Chủ trọ và khách cùng bấm xác nhận
                </li>
              </ol>
            </div>
            <div>
              <Link to="/rooms?hasVoucher=1" className="ss-btn ss-btn-navy">
                <span>Xem phòng có ưu đãi</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-[32px] bg-[#fdd1bd] p-7 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#1b1b4d] text-xs font-semibold">
                <Building2 className="w-3.5 h-3.5 text-[#0e3a2c]" />
                Dành cho chủ nhà trọ
              </span>
              <h2 className="font-display font-bold text-[clamp(26px,2.8vw,36px)] text-[#1b1b4d] leading-tight">
                Đăng phòng cho thuê và quản lý lịch hẹn gọn gàng
              </h2>
              <p className="text-sm text-[#1b1b4d]/80 leading-relaxed max-w-[44ch]">
                Cập nhật tình trạng còn phòng hay đã cho thuê chỉ bằng một chạm, trao đổi trực tiếp với khách hẹn xem và chủ động mở ưu đãi tháng đầu để lấp phòng nhanh.
              </p>
              <ul className="space-y-2 pt-2 text-xs sm:text-sm text-[#1b1b4d] font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0e3a2c] shrink-0" />
                  <span>Biểu mẫu đăng tin 3 bước, lưu nháp khi chưa đủ ảnh</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0e3a2c] shrink-0" />
                  <span>Xác nhận, đổi giờ xem hoặc nhắn tin thẳng cho khách</span>
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={isLandlord ? '/landlord' : isAuthenticated ? '/profile?tab=become-landlord' : '/login?next=%2Fprofile%3Ftab%3Dbecome-landlord'}
                className="ss-btn ss-btn-navy"
              >
                <span>{isLandlord ? 'Vào Kênh chủ trọ' : 'Đăng ký cho thuê phòng'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="ss-wrap py-6 sm:py-8">
        <div className="rounded-[32px] bg-[#aee6e1] overflow-hidden">
          <div className="p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-display font-bold text-[clamp(26px,3vw,40px)] text-[#1b1b4d]">
                So sánh chi phí & Hỏi nhanh theo ngân sách
              </h2>
              <p className="text-sm sm:text-[15px] text-[#1b1b4d]/80 max-w-[52ch]">
                Đặt tối đa 4 phòng cạnh nhau để tính tổng tiền thuê, điện, nước, gửi xe khi ở 1 hay 2 người, hoặc tra cứu nhanh theo trường học và điểm từng ghi nhận ngập.
              </p>
            </div>
            <div className="lg:col-span-5">
              <ul className="divide-y divide-[rgba(27,27,77,0.14)] text-sm font-medium text-[#1b1b4d]">
                <li className="py-2.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0e3a2c] shrink-0" />
                  <span>Không cộng tiền cọc vào chi phí sinh hoạt tháng</span>
                </li>
                <li className="py-2.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0e3a2c] shrink-0" />
                  <span>Tách riêng số người ở và số xe gửi</span>
                </li>
                <li className="py-2.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0e3a2c] shrink-0" />
                  <span>Đánh dấu rõ nếu tin còn thiếu đơn giá phí</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2">
            <Link
              to="/compare"
              className="px-7 sm:px-10 py-5 bg-[#ffe58c] hover:brightness-95 transition-all flex items-center justify-between gap-3 font-display font-bold text-lg text-[#1b1b4d]"
            >
              <span className="inline-flex items-center gap-2.5">
                <GitCompare className="w-5 h-5 text-[#0e3a2c]" />
                <span>So sánh tối đa 4 phòng</span>
              </span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/chatbot"
              className="px-7 sm:px-10 py-5 bg-[#fdd1bd] hover:brightness-95 transition-all flex items-center justify-between gap-3 font-display font-bold text-lg text-[#1b1b4d]"
            >
              <span className="inline-flex items-center gap-2.5">
                <MessageCircleQuestion className="w-5 h-5 text-[#0e3a2c]" />
                <span>Hỏi về phòng theo khu vực</span>
              </span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="ss-wrap py-10 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <h2 className="font-display font-bold text-[clamp(26px,3vw,38px)] text-[#1b1b4d]">
              Câu hỏi thường gặp
            </h2>
            <p className="text-sm text-[#545a6b] leading-relaxed max-w-[38ch]">
              Những điều người đi thuê hay thắc mắc nhất trước khi hẹn xem phòng và nhận ưu đãi tháng đầu.
            </p>
            <Link
              to="/community"
              className="flex items-center gap-3.5 p-3.5 rounded-[20px] bg-[#f2f4f1] hover:bg-[#e8ece6] transition-colors max-w-md"
            >
              <span className="w-12 h-12 rounded-full bg-[#c4f26a] text-[#0e3a2c] grid place-items-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <strong className="block text-sm font-semibold text-[#1b1b4d]">Phản ánh & điểm từng ngập</strong>
                <span className="block text-xs text-[#545a6b]">Xem góp ý thực tế quanh Nhổn, Cầu Diễn, Tây Tựu</span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#1b1b4d] shrink-0" />
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`ss-acc-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-[15px] sm:text-base text-[#1b1b4d]"
                  >
                    <span>{item.q}</span>
                    <span className="w-8 h-8 rounded-full bg-white grid place-items-center shrink-0 transition-transform duration-200">
                      <ChevronDown className={`w-4 h-4 text-[#1b1b4d] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  <div className="ss-acc-body">
                    <div>
                      <p className="px-5 pb-5 text-sm text-[#1b1b4d]/85 leading-relaxed">{item.a}</p>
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
