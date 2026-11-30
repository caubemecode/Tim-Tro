import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  GraduationCap,
  Wallet,
  Compass,
  ShieldCheck,
  Sparkles,
  Users,
  CloudRain,
  Calculator,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Bot,
  MessageSquareWarning,
  FileCheck2,
  Zap,
  Droplets,
  ChevronRight,
} from 'lucide-react';
import api from '../services/api';
import RoomCard from '../components/rooms/RoomCard';
import {
  FALLBACK_ROOMS,
  FALLBACK_UNIVERSITIES,
  FALLBACK_FLOOD_ZONES,
  FALLBACK_ROOMMATES,
  FALLBACK_COMMUNITY_48H,
  STANDIN_PHOTOS,
  estimateMonthlyCost,
  formatMillion,
  formatVnd,
} from '../data/fallbackData';

const CAMPUS_CARDS = [
  {
    id: 1,
    short: 'HaUI Cơ sở 1',
    name: 'ĐH Công nghiệp Hà Nội — CS1',
    area: 'Phố Nhổn, Nguyên Xá, Cầu Diễn',
    priceRange: '1,8 – 3,6 triệu/tháng',
    note: 'Đi bộ 350m – 1,2 km tới cổng chính',
    badge: 'Đông sinh viên nhất',
  },
  {
    id: 2,
    short: 'HaUI Cơ sở 2',
    name: 'ĐH Công nghiệp Hà Nội — CS2',
    area: 'Đường Tây Tựu, Bắc Từ Liêm',
    priceRange: '1,9 – 3,2 triệu/tháng',
    note: 'Nền đường cao, ít đọng nước mùa mưa',
    badge: 'Đường thoáng',
  },
  {
    id: 3,
    short: 'ĐH Thương mại',
    name: 'Trường Đại học Thương mại',
    area: 'Hồ Tùng Mậu, Mai Dịch, Cầu Giấy',
    priceRange: '1,6 – 3,8 triệu/tháng',
    note: 'Trục tuyến buýt 32 kết nối thẳng Nhổn',
    badge: 'Tiện xe buýt',
  },
  {
    id: 4,
    short: 'ĐH Quốc gia HN',
    name: 'Cụm trường Xuân Thủy — Cầu Giấy',
    area: 'Xuân Thủy, Dịch Vọng Hậu',
    priceRange: '2,2 – 4,0 triệu/tháng',
    note: 'Nhiều KTX tư nhân & căn hộ chung cư mini',
    badge: 'Khu trung tâm',
  },
];

const SAFETY_STEPS = [
  {
    num: '01',
    title: 'Xem phòng trực tiếp',
    desc: 'Tuyệt đối không chuyển khoản tiền giữ chỗ khi chưa tới tận nơi kiểm tra phòng và giấy tờ chủ nhà.',
  },
  {
    num: '02',
    title: 'Chụp công tơ điện nước',
    desc: 'Kiểm tra công tơ riêng, ghi rõ đơn giá điện (đ/kWh), nước (đ/m³) và phí dịch vụ vào hợp đồng.',
  },
  {
    num: '03',
    title: 'Thử nước & sóng di động',
    desc: 'Mở vòi nước kiểm tra áp lực, kiểm tra sóng 4G/Wifi trong phòng kín và quan sát lối thoát hiểm.',
  },
  {
    num: '04',
    title: 'Đối chiếu bản đồ ngập',
    desc: 'Xem trước các điểm hay đọng nước trên trục Quốc lộ 32 – Nhổn – Kiều Mai vào giờ tan tầm.',
  },
  {
    num: '05',
    title: 'Biên nhận cọc 2 chữ ký',
    desc: 'Ghi rõ điều kiện hoàn cọc, thời hạn báo trước khi chuyển đi và lưu ảnh hiện trạng bàn giao.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Tổng chi phí dự kiến trên SafeStay có cộng tiền đặt cọc không?',
    a: 'Không. Công thức chỉ cộng tiền thuê phòng, điện sinh hoạt ước tính (80 kWh), nước (3 m³) và phí dịch vụ hàng tháng. Khoản tiền đặt cọc hoàn lại luôn được tách riêng để sinh viên dễ chuẩn bị tài chính.',
  },
  {
    q: 'Chủ trọ đăng tin lên hệ thống có hiển thị ngay lập tức không?',
    a: 'Không. Mọi tin đăng mới đều ở trạng thái chờ duyệt. Chủ trọ không thể tự duyệt tin của mình; quản trị viên kiểm tra thông tin giá thuê, điện nước và vị trí trước khi hiển thị công khai.',
  },
  {
    q: 'Chatbot SafeStay AI lấy thông tin phòng trọ từ đâu?',
    a: 'SafeStay AI chỉ truy vấn trực tiếp từ các tin phòng đã được duyệt và dữ liệu điểm ngập có thật trong cơ sở dữ liệu SQL Server, không tự bịa giá thuê hay khẳng định tuyến đường an toàn khi thiếu xác minh.',
  },
  {
    q: 'Cơ chế phản ánh cộng đồng 48 giờ hoạt động như thế nào?',
    a: 'Khi sinh viên gửi cảnh báo (rủi ro cọc, thu sai giá điện nước hoặc điểm ngập mới), bài đăng gắn nhãn "Đang xác minh 48 giờ" để cộng đồng lưu ý thận trọng trong lúc quản trị viên đối chiếu thực tế.',
  },
];

export default function HomePage() {
  const navigate = useNavigate();

  const [rooms, setRooms] = useState(FALLBACK_ROOMS);
  const [universities, setUniversities] = useState(FALLBACK_UNIVERSITIES);
  const [floodZones, setFloodZones] = useState(FALLBACK_FLOOD_ZONES);
  const [roommates, setRoommates] = useState(FALLBACK_ROOMMATES);
  const [communityPosts, setCommunityPosts] = useState(FALLBACK_COMMUNITY_48H);

  // Hero multi-tab search widget state (Agoda + Batdongsan style)
  const [heroTab, setHeroTab] = useState('rooms');
  const [searchCampus, setSearchCampus] = useState('1');
  const [searchArea, setSearchArea] = useState('');
  const [searchMaxPrice, setSearchMaxPrice] = useState('');
  const [searchRadius, setSearchRadius] = useState('1.5');
  const [aiQuickInput, setAiQuickInput] = useState('');

  // Listing tabs
  const [listingTab, setListingTab] = useState('all');

  // Cost calculator state
  const [calcRoomId, setCalcRoomId] = useState(FALLBACK_ROOMS[0].PhongTroId);
  const [peopleCount, setPeopleCount] = useState(1);

  useEffect(() => {
    if (!import.meta.env.DEV && !import.meta.env.VITE_API_URL) return;
    let cancelled = false;

    async function hydrateLive() {
      try {
        const [catRes, roomsRes] = await Promise.all([
          api.get('/categories/all', { timeout: 2500 }),
          api.get('/rooms?limit=6', { timeout: 2500 }),
        ]);
        if (cancelled) return;
        if (catRes.data?.success && Array.isArray(catRes.data.universities) && catRes.data.universities.length > 0) {
          setUniversities(catRes.data.universities);
        }
        if (roomsRes.data?.success && Array.isArray(roomsRes.data.data) && roomsRes.data.data.length > 0) {
          const merged = roomsRes.data.data.slice(0, 6).map((r, idx) => ({
            ...FALLBACK_ROOMS[idx % FALLBACK_ROOMS.length],
            ...r,
            PhongTroId: r.MaTin || r.PhongTroId || idx + 1,
            photo: FALLBACK_ROOMS[idx % FALLBACK_ROOMS.length].photo,
          }));
          setRooms(merged);
          setCalcRoomId(merged[0].PhongTroId);
        }
      } catch {
        // Keep seeded HaUI fallback catalog when backend is offline
      }

      try {
        const mapRes = await api.get('/maps/map-data', { timeout: 2500 });
        if (!cancelled && mapRes.data?.success && Array.isArray(mapRes.data.floods) && mapRes.data.floods.length > 0) {
          setFloodZones(
            mapRes.data.floods.slice(0, 4).map((f, i) => ({
              id: f.CanhBaoId || i + 1,
              ten: f.TenKhuVuc || FALLBACK_FLOOD_ZONES[i % FALLBACK_FLOOD_ZONES.length].ten,
              mucDo: f.MucDoNgap || 'Trung bình',
              mucNuoc: f.MucNuocUocTinh || '15–30 cm',
              luuY: f.MoTa || FALLBACK_FLOOD_ZONES[i % FALLBACK_FLOOD_ZONES.length].luuY,
            }))
          );
        }
      } catch {
        // Keep seeded flood zones
      }

      try {
        const [rmRes, postRes] = await Promise.all([
          api.get('/roommates/matches', { timeout: 2500 }),
          api.get('/community/posts?limit=3', { timeout: 2500 }),
        ]);
        if (!cancelled && rmRes.data?.success && Array.isArray(rmRes.data.data) && rmRes.data.data.length > 0) {
          setRoommates(
            rmRes.data.data.slice(0, 3).map((m, i) => ({
              id: m.HoSoId || i + 1,
              ten: m.HoTen || FALLBACK_ROOMMATES[i % FALLBACK_ROOMMATES.length].ten,
              truong: m.TruongHoc || FALLBACK_ROOMMATES[i % FALLBACK_ROOMMATES.length].truong,
              khuVuc: m.KhuVucMongMuon || FALLBACK_ROOMMATES[i % FALLBACK_ROOMMATES.length].khuVuc,
              nganSach: m.NganSachToiDa
                ? `${formatMillion(m.NganSachToiDa)}/tháng`
                : FALLBACK_ROOMMATES[i % FALLBACK_ROOMMATES.length].nganSach,
              loiSong: m.MoTaNgan || FALLBACK_ROOMMATES[i % FALLBACK_ROOMMATES.length].loiSong,
              diemPhuHop: m.DiemPhuHop || 88,
            }))
          );
        }
        if (!cancelled && postRes.data?.success && Array.isArray(postRes.data.data) && postRes.data.data.length > 0) {
          setCommunityPosts(
            postRes.data.data.slice(0, 3).map((p, i) => ({
              id: p.PhanAnhId || i + 1,
              loai: p.LoaiPhanAnh || FALLBACK_COMMUNITY_48H[i % FALLBACK_COMMUNITY_48H.length].loai,
              khuVuc: p.KhuVuc || FALLBACK_COMMUNITY_48H[i % FALLBACK_COMMUNITY_48H.length].khuVuc,
              noiDung: p.NoiDung || FALLBACK_COMMUNITY_48H[i % FALLBACK_COMMUNITY_48H.length].noiDung,
              thoiHan: p.TrangThai === 'CHO_XAC_MINH' ? 'Đang xác minh 48 giờ' : 'Đã xác thực',
            }))
          );
        }
      } catch {
        // Keep seeded roommates & community posts
      }
    }

    hydrateLive();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    if (heroTab === 'roommates') {
      navigate('/roommates');
      return;
    }
    if (heroTab === 'flood') {
      navigate('/map');
      return;
    }
    if (heroTab === 'ai') {
      navigate('/chatbot');
      return;
    }
    const params = new URLSearchParams();
    if (searchCampus && searchCampus !== 'all') params.set('universityId', searchCampus);
    if (searchArea) params.set('areaId', searchArea);
    if (searchMaxPrice) params.set('maxPrice', searchMaxPrice);
    if (searchRadius) params.set('maxDistanceKm', searchRadius);
    navigate(`/rooms?${params.toString()}`);
  };

  const filteredListings = useMemo(() => {
    if (listingTab === 'budget') return rooms.filter((r) => Number(r.GiaThueThang) <= 2500000);
    if (listingTab === 'haui1') return rooms.filter((r) => String(r.TruongGanNhatId) === '1');
    if (listingTab === 'studio')
      return rooms.filter(
        (r) =>
          r.TronGoi ||
          /mini|studio|ktx/i.test(`${r.LoaiPhong || ''} ${r.TieuDe || ''}`)
      );
    return rooms;
  }, [rooms, listingTab]);

  const activeCalcRoom = useMemo(
    () => rooms.find((r) => r.PhongTroId === calcRoomId) || rooms[0],
    [rooms, calcRoomId]
  );

  const activeCost = useMemo(
    () => estimateMonthlyCost(activeCalcRoom, peopleCount),
    [activeCalcRoom, peopleCount]
  );

  return (
    <>
      {/* =====================================================================
          1. HERO + MULTI-TAB SEARCH ENGINE (Agoda / Batdongsan / TroMoi style)
         ===================================================================== */}
      <section className="relative bg-slate-900 overflow-hidden">
        {/* Daylight architectural backdrop with balanced contrast layer */}
        <img
          src={STANDIN_PHOTOS.cauDien.src}
          srcSet={STANDIN_PHOTOS.cauDien.srcSet}
          sizes="100vw"
          width={STANDIN_PHOTOS.cauDien.width}
          height={STANDIN_PHOTOS.cauDien.height}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-900/60 to-slate-950/85"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-16">
          {/* Headline */}
          <div className="max-w-3xl mx-auto text-center space-y-3 mb-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900/65 backdrop-blur-sm border border-white/20 text-sky-100 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Dữ liệu phòng duyệt & cảnh báo ngập khu vực Bắc Từ Liêm – Cầu Giấy</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-bold text-white tracking-tight leading-[1.2] drop-shadow-sm">
              Tìm phòng phù hợp gần trường – An tâm hơn cùng SafeStay AI
            </h1>

            <p className="text-sm sm:text-base text-slate-100/90 max-w-2xl mx-auto leading-relaxed">
              Tra cứu theo cổng trường đại học, tính sẵn tiền điện nước hàng tháng tách rời tiền cọc và kiểm tra điểm ngập trước khi đặt lịch đi xem.
            </p>
          </div>

          {/* Agoda / Batdongsan Elevated Search Box */}
          <div className="max-w-5xl mx-auto bg-white rounded-2xl p-4 sm:p-5 ss-hero-search-shadow border border-slate-200">
            {/* Search Mode Tabs */}
            <div className="flex flex-wrap items-center gap-2 pb-3.5 mb-4 border-b border-slate-200">
              {[
                { id: 'rooms', label: 'Tìm phòng trọ', icon: Search },
                { id: 'roommates', label: 'Tìm người ở ghép', icon: Users },
                { id: 'flood', label: 'Tra cứu điểm ngập', icon: CloudRain },
                { id: 'ai', label: 'Hỏi SafeStay AI', icon: Sparkles },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = heroTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHeroTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                      active
                        ? 'bg-[#006ce4] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {heroTab === 'ai' ? (
              <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 relative">
                  <Bot className="w-5 h-5 text-[#006ce4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={aiQuickInput}
                    onChange={(e) => setAiQuickInput(e.target.value)}
                    placeholder="Ví dụ: Tìm phòng khép kín gần HaUI CS1 dưới 2,6 triệu, đường đi ít ngập..."
                    className="w-full h-12 pl-11 pr-4 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#006ce4] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <button
                  type="submit"
                  className="h-12 px-6 rounded-xl bg-[#006ce4] hover:bg-[#0057b8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Hỏi SafeStay AI
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleHeroSearch}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[2.4fr_1.9fr_1.4fr_1.2fr_auto] gap-3 items-end"
              >
                {/* Field 1: University */}
                <div>
                  <label
                    htmlFor="hero-campus"
                    className="block text-xs font-semibold text-slate-600 mb-1.5"
                  >
                    Trường đại học
                  </label>
                  <div className="relative">
                    <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="hero-campus"
                      value={searchCampus}
                      onChange={(e) => setSearchCampus(e.target.value)}
                      className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white hover:border-slate-400 text-sm font-medium text-slate-900 focus:outline-none focus:border-[#006ce4]"
                    >
                      <option value="all">Tất cả trường đại học</option>
                      {universities.map((u) => (
                        <option key={u.TruongHocId} value={u.TruongHocId}>
                          {u.TenTruong}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Field 2: Area */}
                <div>
                  <label
                    htmlFor="hero-area"
                    className="block text-xs font-semibold text-slate-600 mb-1.5"
                  >
                    Khu vực
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="hero-area"
                      value={searchArea}
                      onChange={(e) => setSearchArea(e.target.value)}
                      className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white hover:border-slate-400 text-sm font-medium text-slate-900 focus:outline-none focus:border-[#006ce4]"
                    >
                      <option value="">Mọi khu vực quanh trường</option>
                      <option value="1">Phố Nhổn – Minh Khai</option>
                      <option value="2">Nguyên Xá – Quốc lộ 32</option>
                      <option value="3">Đường Cầu Diễn – Phúc Diễn</option>
                      <option value="4">Đường Tây Tựu (HaUI CS2)</option>
                      <option value="5">Hồ Tùng Mậu – Mai Dịch</option>
                    </select>
                  </div>
                </div>

                {/* Field 3: Price */}
                <div>
                  <label
                    htmlFor="hero-price"
                    className="block text-xs font-semibold text-slate-600 mb-1.5"
                  >
                    Khoảng giá
                  </label>
                  <div className="relative">
                    <Wallet className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="hero-price"
                      value={searchMaxPrice}
                      onChange={(e) => setSearchMaxPrice(e.target.value)}
                      className="w-full h-11 pl-9 pr-2 rounded-xl border border-slate-300 bg-white hover:border-slate-400 text-sm font-medium text-slate-900 focus:outline-none focus:border-[#006ce4]"
                    >
                      <option value="">Mọi mức giá</option>
                      <option value="2000000">Dưới 2 triệu</option>
                      <option value="2600000">Dưới 2,6 triệu</option>
                      <option value="3500000">Dưới 3,5 triệu</option>
                      <option value="4500000">Dưới 4,5 triệu</option>
                    </select>
                  </div>
                </div>

                {/* Field 4: Radius */}
                <div>
                  <label
                    htmlFor="hero-radius"
                    className="block text-xs font-semibold text-slate-600 mb-1.5"
                  >
                    Bán kính
                  </label>
                  <div className="relative">
                    <select
                      id="hero-radius"
                      value={searchRadius}
                      onChange={(e) => setSearchRadius(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white hover:border-slate-400 text-sm font-medium text-slate-900 focus:outline-none focus:border-[#006ce4]"
                    >
                      <option value="0.8">Dưới 800m</option>
                      <option value="1.5">Dưới 1,5 km</option>
                      <option value="3">Dưới 3 km</option>
                      <option value="5">Dưới 5 km</option>
                    </select>
                  </div>
                </div>

                {/* Submit CTA */}
                <div className="sm:col-span-2 lg:col-span-1">
                  <button
                    type="submit"
                    className="w-full h-11 px-5 rounded-xl bg-[#006ce4] hover:bg-[#0057b8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    Tìm phòng ngay
                  </button>
                </div>
              </form>
            )}

            {/* Quick Filter Pills (TroMoi / NhaTot style) */}
            <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Tìm nhanh:</span>
              <Link
                to="/rooms?universityId=1&maxDistanceKm=0.8"
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#006ce4] text-slate-700 font-medium transition-colors"
              >
                Đi bộ tới HaUI CS1 (&lt; 800m)
              </Link>
              <Link
                to="/rooms?maxPrice=2500000"
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#006ce4] text-slate-700 font-medium transition-colors"
              >
                Ngân sách dưới 2,5 triệu
              </Link>
              <Link
                to="/map"
                className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition-colors"
              >
                Kiểm tra 4 điểm ngập Bắc Từ Liêm
              </Link>
              <Link
                to="/roommates"
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#006ce4] text-slate-700 font-medium transition-colors"
              >
                Ghép phòng chia tiền thuê
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. FIND ROOMS BY UNIVERSITY CAMPUS (TroMoi / Agoda Destination Cards)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Tìm phòng theo cổng trường đại học
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Chọn đúng cơ sở đang theo học để lọc khoảng cách thực tế và mức giá phổ biến quanh trường.
            </p>
          </div>
          <Link
            to="/map"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#006ce4] hover:text-[#0057b8]"
          >
            Xem trên bản đồ trực quan
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CAMPUS_CARDS.map((c) => (
            <Link
              key={c.id}
              to={`/rooms?universityId=${c.id}`}
              className="group bg-white rounded-2xl p-4 border border-slate-200 hover:border-[#006ce4] ss-card-shadow transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-[#006ce4]">
                    <GraduationCap className="w-3.5 h-3.5" />
                    {c.short}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">{c.badge}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 group-hover:text-[#006ce4] transition-colors">
                  {c.name}
                </h3>
                <p className="text-xs text-slate-600">{c.area}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 font-mono">{c.priceRange}</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#006ce4]">
                  Xem phòng <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* =====================================================================
          3. VERIFIED LISTINGS GRID (NhaTot / Batdongsan Marketplace Cards)
         ===================================================================== */}
      <section id="listings" className="bg-white border-y border-slate-200/80 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                100% tin hiển thị đã qua kiểm duyệt
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Phòng mới duyệt phù hợp ngân sách sinh viên
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Công khai giá thuê, đơn giá điện nước và cảnh báo ngập trên từng thẻ phòng.
              </p>
            </div>

            {/* Category filter pills */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'Tất cả tin duyệt' },
                { id: 'budget', label: 'Dưới 2,5 triệu' },
                { id: 'haui1', label: 'Gần HaUI CS1' },
                { id: 'studio', label: 'CCMN / Studio / KTX' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setListingTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                    listingTab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredListings.slice(0, 6).map((room, idx) => (
              <RoomCard key={room.PhongTroId || idx} room={room} index={idx} />
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#006ce4] hover:bg-[#0057b8] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Xem toàn bộ danh sách phòng
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/compare"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-slate-400 text-slate-800 text-sm font-semibold transition-colors"
            >
              Mở bảng so sánh chi tiết
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. TRANSPARENT MONTHLY COST & ROUTE CALCULATOR (Agoda Transparency)
         ===================================================================== */}
      <section id="workspace" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#006ce4] bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full mb-2">
              <Calculator className="w-3.5 h-3.5" />
              Chống bẫy giá thuê ban đầu thấp nhưng phí phụ thu cao
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Ước tính tổng chi phí thực trả & kiểm tra tuyến đi học
            </h2>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 ss-card-shadow overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Room picker */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 sm:p-5 bg-slate-50/70 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Chọn phòng để tính thử ({rooms.length} phòng mẫu)
            </p>
            {rooms.slice(0, 5).map((r) => {
              const selected = activeCalcRoom?.PhongTroId === r.PhongTroId;
              return (
                <button
                  key={r.PhongTroId}
                  type="button"
                  onClick={() => setCalcRoomId(r.PhongTroId)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    selected
                      ? 'bg-white border-[#006ce4] ring-2 ring-blue-100 shadow-sm'
                      : 'bg-white/70 border-slate-200 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{r.TieuDe}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {r.TenKhuVuc} · {String(r.KhoangCachKm).replace('.', ',')} km tới {r.TruongGanNhat}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#006ce4] font-mono">
                      {formatMillion(r.GiaThueThang)}
                    </p>
                    <span
                      className={`inline-block text-[11px] font-medium px-1.5 py-0.5 rounded mt-0.5 ${
                        r.MucDoNgap === 'An toàn'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {r.MucDoNgap}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Invoice breakdown */}
          {activeCalcRoom && (
            <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{activeCalcRoom.TieuDe}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    {activeCalcRoom.TenKhuVuc} · {activeCalcRoom.DienTich} m² · Cách{' '}
                    {activeCalcRoom.TruongGanNhat}{' '}
                    {String(activeCalcRoom.KhoangCachKm).replace('.', ',')} km
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
                  {[
                    { n: 1, label: 'Ở 1 người' },
                    { n: 2, label: 'Ở ghép 2 người' },
                  ].map((opt) => (
                    <button
                      key={opt.n}
                      type="button"
                      onClick={() => setPeopleCount(opt.n)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        peopleCount === opt.n
                          ? 'bg-white text-[#006ce4] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cost rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-slate-600">Tiền thuê cứng</span>
                  <strong className="text-sm font-semibold text-slate-900 font-mono">
                    {formatVnd(activeCost.rent)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-slate-600 inline-flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-500" /> Điện (~80 kWh)
                  </span>
                  <strong className="text-sm font-semibold text-slate-900 font-mono">
                    {activeCalcRoom.TronGoi ? 'Đã gộp' : formatVnd(activeCost.electric)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-slate-600 inline-flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-sky-500" /> Nước (~3 m³)
                  </span>
                  <strong className="text-sm font-semibold text-slate-900 font-mono">
                    {activeCalcRoom.TronGoi ? 'Đã gộp' : formatVnd(activeCost.water)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-slate-600">Dịch vụ (rác, mạng, xe)</span>
                  <strong className="text-sm font-semibold text-slate-900 font-mono">
                    {activeCalcRoom.TronGoi ? 'Đã gộp' : formatVnd(activeCost.service)}
                  </strong>
                </div>
              </div>

              {/* Highlighted Total */}
              <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Tổng thực trả hàng tháng ({peopleCount === 2 ? 'mỗi người khi ở đôi' : ' ở 1 mình'})
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Khoản đặt cọc hoàn lại tính riêng: <strong>{formatVnd(activeCalcRoom.TienCoc)}</strong>
                  </p>
                </div>
                <span className="text-2xl font-bold text-[#006ce4] font-mono">
                  {formatVnd(activeCost.perPerson)}
                </span>
              </div>

              {/* Flood Route Advisory */}
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                  activeCalcRoom.MucDoNgap === 'An toàn'
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <Compass
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    activeCalcRoom.MucDoNgap === 'An toàn' ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <div className="text-xs sm:text-sm leading-relaxed">
                  <p className="font-semibold">
                    Lộ trình tới {activeCalcRoom.TruongGanNhat} · Mức độ ngập: {activeCalcRoom.MucDoNgap}
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {activeCalcRoom.TuyenDuong}. {activeCalcRoom.CanhBaoTuyen}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to={`/rooms/${activeCalcRoom.PhongTroId}`}
                  className="px-4 py-2.5 rounded-xl bg-[#006ce4] hover:bg-[#0057b8] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  Xem chi tiết & Đặt lịch xem phòng
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/map"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:border-slate-400 text-slate-700 text-sm font-semibold transition-colors"
                >
                  Xem tuyến đường trên bản đồ
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          5. FLOOD HOTSPOTS MAP PREVIEW + SAFESTAY AI ASSISTANT (2-Column Utility)
         ===================================================================== */}
      <section className="bg-white border-y border-slate-200/80 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Flood Map Hotspots */}
          <div className="lg:col-span-6 bg-slate-50 rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  <CloudRain className="w-3.5 h-3.5" />
                  Cảnh báo ngập mùa mưa
                </span>
                <Link
                  to="/map"
                  className="text-xs font-semibold text-[#006ce4] hover:underline inline-flex items-center gap-1"
                >
                  Mở bản đồ đầy đủ <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                4 điểm hay đọng nước quanh Bắc Từ Liêm – Quốc lộ 32
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Tổng hợp từ phản ánh thực tế của sinh viên để chọn hướng đi học an toàn khi mưa lớn.
              </p>

              <div className="mt-4 space-y-2.5">
                {floodZones.map((z) => {
                  const high = z.mucDo === 'Nghiêm trọng' || z.mucDo === 'Cao';
                  const med = z.mucDo === 'Trung bình';
                  return (
                    <div
                      key={z.id}
                      className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900">{z.ten}</p>
                        <p className="text-xs text-slate-600">
                          Mực nước ghi nhận: <strong>{z.mucNuoc}</strong> · {z.luuY}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                          high
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : med
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        {z.mucDo}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <Link
              to="/map"
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4 text-sky-400" />
              Tra cứu bản đồ phòng trọ & vùng ngập
            </Link>
          </div>

          {/* Right: SafeStay AI Grounded Assistant */}
          <div className="lg:col-span-6 bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 border border-slate-800">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 bg-teal-500/15 border border-teal-400/25 px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  SafeStay AI · Tích hợp Google Gemini & SQL
                </span>
                <span className="text-xs text-slate-400 font-mono">Chống ảo giác dữ liệu</span>
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Hỏi đáp & so sánh phòng trọ bằng ngôn ngữ tự nhiên
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Chatbot chỉ trích dẫn các phòng đã kiểm duyệt trong hệ thống, tính sẵn chi phí điện nước và cảnh báo rõ những tuyến đường thiếu dữ liệu.
                </p>
              </div>

              {/* Sample Grounded Conversation */}
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3 text-xs sm:text-sm">
                <div className="flex justify-end">
                  <div className="bg-[#006ce4] text-white px-3.5 py-2 rounded-2xl rounded-br-sm max-w-[85%]">
                    So sánh phòng Phố Nhổn và Nguyên Xá khi ở ghép 2 người?
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-sm p-3 text-slate-200 space-y-2 leading-relaxed">
                    <p>
                      • <strong className="text-white">Phòng khép kín Phố Nhổn</strong>: chia đôi khoảng{' '}
                      <span className="text-teal-300 font-mono font-semibold">1,50 triệu/người/tháng</span>, đi bộ 350m tới HaUI CS1, tuyến ít ngập.
                      <br />• <strong className="text-white">Phòng trọ khu Nguyên Xá</strong>: chia đôi khoảng{' '}
                      <span className="text-teal-300 font-mono font-semibold">1,16 triệu/người/tháng</span>, rẻ hơn ~340k nhưng cần lưu ý thoát nước chậm ở ngã tư Nhổn khi mưa to.
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                        Nguồn: Tin #1 (Đã duyệt)
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                        Nguồn: Tin #3 (Đã duyệt)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/chatbot"
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#006ce4] hover:bg-[#0057b8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Bot className="w-4 h-4" />
                Mở trợ lý SafeStay AI
              </Link>
              <Link
                to="/compare?ids=1,3"
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors"
              >
                So sánh trực tiếp
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. ROOMMATE MATCHING + 48H COMMUNITY ALERTS
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Roommates */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 ss-card-shadow flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    Tìm người ở ghép hợp ngân sách & lối sống
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Chấm điểm tương hợp dựa trên ngân sách, trường học, giờ giấc sinh hoạt và thói quen gọn gàng.
                  </p>
                </div>
                <Link
                  to="/roommates"
                  className="shrink-0 text-xs sm:text-sm font-semibold text-[#006ce4] hover:underline inline-flex items-center gap-1"
                >
                  Xem tất cả <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="space-y-3 mt-4">
                {roommates.map((rm) => (
                  <div
                    key={rm.id}
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 text-[#006ce4] font-bold text-sm flex items-center justify-center shrink-0">
                        {rm.ten
                          .split(' ')
                          .slice(-1)[0]
                          .slice(0, 1)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">{rm.ten}</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Phù hợp {rm.diemPhuHop}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {rm.truong} · Khu vực mong muốn: {rm.khuVuc}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{rm.loiSong}</p>
                      </div>
                    </div>

                    <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200/70">
                      <span className="text-sm font-bold text-[#006ce4] font-mono">{rm.nganSach}</span>
                      <Link
                        to="/roommates"
                        className="text-xs font-semibold text-slate-700 hover:text-[#006ce4]"
                      >
                        Kết nối →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Trọng số ghép cặp: Ngân sách 25% · Khu vực 20% · Giờ ngủ 20% · Vệ sinh 15% · Hút thuốc/Nấu ăn 20%</span>
              <Link to="/roommates" className="font-semibold text-[#006ce4] hover:underline">
                Tạo hồ sơ ở ghép
              </Link>
            </div>
          </div>

          {/* 48h Community Reports */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 ss-card-shadow flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                  <MessageSquareWarning className="w-3.5 h-3.5" />
                  Bảng tin phản ánh 48 giờ
                </span>
                <Link
                  to="/community"
                  className="text-xs font-semibold text-[#006ce4] hover:underline"
                >
                  Gửi phản ánh mới
                </Link>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Cảnh báo sớm từ cộng đồng sinh viên
              </h2>

              <div className="space-y-3 mt-4">
                {communityPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {post.loai} · {post.khuVuc}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          post.thoiHan.includes('Đã')
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {post.thoiHan}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {post.noiDung}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Link
              to="/community"
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-[#006ce4] hover:text-[#006ce4] text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              Xem toàn bộ phản ánh & kinh nghiệm thuê trọ
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. SAFE RENTAL 5-STEP CHECKLIST & FAQ (Compact, Zero Empty Space)
         ===================================================================== */}
      <section id="guide" className="bg-white border-t border-slate-200/80 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* 5 Steps */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full mb-2">
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Cẩm nang chống lừa đảo đặt cọc cho tân sinh viên
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  5 nguyên tắc kiểm tra trước khi ký hợp đồng thuê trọ
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {SAFETY_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#006ce4] text-white text-xs font-bold font-mono">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-4 border-t border-slate-100">
            <div className="lg:col-span-4 space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Câu hỏi thường gặp</h3>
              <p className="text-sm text-slate-600">
                Giải đáp nhanh về cách tính chi phí, quy trình duyệt tin và bảo vệ sinh viên trên SafeStay.
              </p>
              <div className="pt-2">
                <Link
                  to="/chatbot"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006ce4] hover:underline"
                >
                  Còn thắc mắc? Hỏi ngay SafeStay AI <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-2.5">
              {FAQ_ITEMS.map((item, i) => (
                <details
                  key={item.q}
                  open={i === 0}
                  className="group rounded-xl border border-slate-200 bg-slate-50/60 open:bg-white px-4 py-3.5"
                >
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-slate-900">
                    <span>{item.q}</span>
                    <span className="text-slate-400 group-open:rotate-90 transition-transform">
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </summary>
                  <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
