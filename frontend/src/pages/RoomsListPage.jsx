import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Search, Filter, SlidersHorizontal, ArrowUpDown, 
  MapPin, X, Check, GitCompare, Building, ChevronDown
} from 'lucide-react';
import api from '../services/api';
import RoomCard from '../components/rooms/RoomCard';
import { FALLBACK_ROOMS, FALLBACK_UNIVERSITIES } from '../data/fallbackData';

export default function RoomsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState({ universities: [], areas: [], roomTypes: [], amenities: [] });
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Compare selection tray
  const [compareList, setCompareList] = useState([]);

  // Filter state
  const [universityId, setUniversityId] = useState(searchParams.get('universityId') || '1');
  const [areaId, setAreaId] = useState(searchParams.get('areaId') || '');
  const [roomTypeId, setRoomTypeId] = useState(searchParams.get('roomTypeId') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [maxDistanceKm, setMaxDistanceKm] = useState(searchParams.get('maxDistanceKm') || '3');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'distance');
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [freeTime, setFreeTime] = useState(false);
  const [petFriendly, setPetFriendly] = useState(false);

  // Fetch categories
  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await api.get('/categories/all');
        if (res.data.success) {
          setCategories(res.data);
        }
      } catch (err) {
        console.error('Categories error:', err);
      }
    }
    loadCategories();
  }, []);

  // Fetch rooms whenever filter changes
  useEffect(() => {
    async function fetchRooms() {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams();
        if (universityId) queryParams.append('universityId', universityId);
        if (areaId) queryParams.append('areaId', areaId);
        if (roomTypeId) queryParams.append('roomTypeId', roomTypeId);
        if (maxPrice) queryParams.append('maxPrice', maxPrice);
        if (maxDistanceKm) queryParams.append('maxDistanceKm', maxDistanceKm);
        if (sortBy) queryParams.append('sortBy', sortBy);
        if (selectedAmenities.length > 0) queryParams.append('amenities', selectedAmenities.join(','));
        if (freeTime) queryParams.append('freeTime', '1');
        if (petFriendly) queryParams.append('petFriendly', '1');

        const res = await api.get(`/rooms?${queryParams.toString()}`, { timeout: 2500 });
        if (res.data.success) {
          setRooms(res.data.data);
        }
      } catch (err) {
        const filtered = FALLBACK_ROOMS.filter((r) => {
          if (universityId && String(r.TruongGanNhatId) !== String(universityId) && universityId !== 'all') return true;
          if (maxPrice && Number(r.GiaThueThang) > Number(maxPrice)) return false;
          return true;
        }).map((r) => ({ ...r, MaTin: r.PhongTroId }));
        setRooms(filtered);
      } finally {
        setLoading(false);
      }
    }
    fetchRooms();
  }, [universityId, areaId, roomTypeId, maxPrice, maxDistanceKm, sortBy, selectedAmenities, freeTime, petFriendly]);

  const toggleAmenity = (id) => {
    if (selectedAmenities.includes(id)) {
      setSelectedAmenities(selectedAmenities.filter(a => a !== id));
    } else {
      setSelectedAmenities([...selectedAmenities, id]);
    }
  };

  const handleAddToCompare = (room) => {
    if (compareList.some(r => r.MaTin === room.MaTin)) {
      setCompareList(compareList.filter(r => r.MaTin !== room.MaTin));
    } else {
      if (compareList.length >= 4) {
        alert('Hệ thống hỗ trợ so sánh tối đa 4 phòng cùng lúc.');
        return;
      }
      setCompareList([...compareList, room]);
    }
  };

  const executeCompare = () => {
    if (compareList.length < 2) {
      alert('Vui lòng chọn ít nhất 2 phòng để so sánh.');
      return;
    }
    const ids = compareList.map(r => r.MaTin).join(',');
    navigate(`/compare?ids=${ids}&universityId=${universityId}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Title & Stats */}
      <div className="flex flex-col md:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tìm kiếm phòng trọ sinh viên</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Tìm thấy <strong className="text-brand-600">{rooms.length} phòng</strong> đã kiểm duyệt quanh cơ sở học tập của bạn
          </p>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
            className="md:hidden flex-1 flex items-center justify-center gap-2 py-2 px-3 border border-slate-200 rounded-lg bg-white text-xs font-semibold text-slate-700"
          >
            <SlidersHorizontal className="w-4 h-4 text-brand-600" />
            <span>Bộ lọc nâng cao</span>
          </button>

          <div className="flex items-center gap-2 flex-1 md:flex-none">
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap hidden sm:inline">Sắp xếp:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full md:w-auto bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="distance">Gần trường nhất</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
              <option value="newest">Mới đăng gần đây</option>
              <option value="views">Lượt xem nhiều nhất</option>
              <option value="rating">Đánh giá chủ trọ cao</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* LEFT SIDEBAR: FILTERS */}
        <aside className={`lg:block ${mobileFilterOpen ? 'block' : 'hidden'} space-y-6 bg-white p-5 rounded-2xl border border-slate-200 h-fit sticky top-20`}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Filter className="w-4 h-4 text-brand-600" />
              <span>Bộ lọc chi tiết</span>
            </div>
            <button
              onClick={() => {
                setSelectedAmenities([]);
                setMaxPrice('');
                setAreaId('');
                setFreeTime(false);
                setPetFriendly(false);
              }}
              className="text-xs text-slate-400 hover:text-brand-600"
            >
              Xóa bộ lọc
            </button>
          </div>

          {/* 1. Trường ĐH */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">Trường Đại học</label>
            <select
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl p-2.5 outline-none font-medium"
            >
              {categories.universities.map(u => (
                <option key={u.MaTruong} value={u.MaTruong}>
                  {u.MaVietTat} - {u.CoSo}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Bán kính */}
          <div>
            <div className="flex justify-between items-center text-xs font-bold text-slate-700 mb-2">
              <span className="uppercase tracking-wider">Bán kính tối đa</span>
              <span className="text-brand-600 font-bold">{maxDistanceKm} km</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.5"
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(e.target.value)}
              className="w-full accent-brand-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>500m</span>
              <span>2km</span>
              <span>5km</span>
            </div>
          </div>

          {/* 3. Mức giá tối đa */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">Khoảng giá thuê</label>
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl p-2.5 outline-none font-medium"
            >
              <option value="">Tất cả mức giá</option>
              <option value="2000000">Dưới 2 triệu</option>
              <option value="2500000">Dưới 2.5 triệu</option>
              <option value="3000000">Dưới 3 triệu</option>
              <option value="3500000">Dưới 3.5 triệu</option>
              <option value="4500000">Dưới 4.5 triệu</option>
            </select>
          </div>

          {/* 4. Loại phòng */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">Loại phòng</label>
            <select
              value={roomTypeId}
              onChange={(e) => setRoomTypeId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl p-2.5 outline-none font-medium"
            >
              <option value="">Tất cả loại phòng</option>
              {categories.roomTypes.map(t => (
                <option key={t.MaLoaiPhong} value={t.MaLoaiPhong}>{t.TenLoaiPhong}</option>
              ))}
            </select>
          </div>

          {/* 5. Tiện ích */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">Tiện ích mong muốn</label>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {categories.amenities.map(am => (
                <label key={am.MaTienIch} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedAmenities.includes(am.MaTienIch)}
                    onChange={() => toggleAmenity(am.MaTienIch)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span className="truncate">{am.TenTienIch}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 6. Nội quy */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={freeTime}
                onChange={(e) => setFreeTime(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Giờ giấc tự do 24/7</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={petFriendly}
                onChange={(e) => setPetFriendly(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Cho phép nuôi thú cưng</span>
            </label>
          </div>
        </aside>

        {/* RIGHT AREA: ROOMS GRID */}
        <main className="lg:col-span-3">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-80 bg-slate-200/80 rounded-2xl animate-pulse"></div>
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
              <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center mb-4">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-slate-800 text-lg mb-1">Không tìm thấy phòng trọ phù hợp</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                Hãy thử nới lỏng mức giá tối đa, mở rộng bán kính tìm kiếm quanh trường hoặc bỏ bớt các tiêu chí tiện ích.
              </p>
              <button
                onClick={() => {
                  setMaxPrice('');
                  setMaxDistanceKm('5');
                  setSelectedAmenities([]);
                }}
                className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold hover:bg-brand-700 transition"
              >
                Đặt lại bộ lọc tìm kiếm
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map(room => (
                <RoomCard
                  key={room.MaTin}
                  room={room}
                  onAddToCompare={handleAddToCompare}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {/* FLOATING COMPARE BAR */}
      {compareList.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-6 border border-slate-800 animate-slide-up">
          <div className="flex items-center gap-3">
            <GitCompare className="w-5 h-5 text-brand-400" />
            <div>
              <span className="text-xs font-bold block">Đã chọn {compareList.length}/4 phòng</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">So sánh chi phí, khoảng cách và tiện ích</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={executeCompare}
              className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold px-4 py-2 rounded-xl transition"
            >
              So sánh ngay ({compareList.length})
            </button>
            <button
              onClick={() => setCompareList([])}
              className="text-slate-400 hover:text-white p-1"
              title="Xóa danh sách so sánh"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
