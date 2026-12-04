import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  Map as MapIcon,
  List,
  X,
  GitCompare,
  AlertCircle,
  RefreshCw,
  Tag,
} from 'lucide-react';
import api from '../services/api';
import RoomCard from '../components/rooms/RoomCard';

export default function RoomsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState({ universities: [], areas: [], roomTypes: [], amenities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [showMapView, setShowMapView] = useState(false);
  const [compareList, setCompareList] = useState([]);
  const closeFilterBtnRef = useRef(null);

  const keyword = searchParams.get('keyword') || '';
  const universityId = searchParams.get('universityId') || '1';
  const areaId = searchParams.get('areaId') || '';
  const roomTypeId = searchParams.get('roomTypeId') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const maxDistanceKm = searchParams.get('maxDistanceKm') || '';
  const sortBy = searchParams.get('sortBy') || 'distance';
  const hasVoucher = searchParams.get('hasVoucher') === '1';
  const freeTime = searchParams.get('freeTime') === '1';
  const petFriendly = searchParams.get('petFriendly') === '1';
  const amenitiesParam = searchParams.get('amenities') || '';

  const selectedAmenities = useMemo(
    () =>
      amenitiesParam
        .split(',')
        .map((x) => parseInt(x, 10))
        .filter((n) => Number.isInteger(n)),
    [amenitiesParam]
  );

  const [draftKeyword, setDraftKeyword] = useState(keyword);
  useEffect(() => {
    setDraftKeyword(keyword);
  }, [keyword]);

  const updateFilter = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    setSearchParams(next, { replace: false });
  };

  const clearAllFilters = () => {
    setDraftKeyword('');
    setSearchParams(new URLSearchParams(), { replace: false });
  };

  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (keyword) c++;
    if (areaId) c++;
    if (roomTypeId) c++;
    if (maxPrice) c++;
    if (maxDistanceKm) c++;
    if (hasVoucher) c++;
    if (freeTime) c++;
    if (petFriendly) c++;
    if (selectedAmenities.length > 0) c += selectedAmenities.length;
    return c;
  }, [keyword, areaId, roomTypeId, maxPrice, maxDistanceKm, hasVoucher, freeTime, petFriendly, selectedAmenities]);

  useEffect(() => {
    if (!filterDrawerOpen) return;
    closeFilterBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFilterDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filterDrawerOpen]);

  useEffect(() => {
    api
      .get('/categories/all')
      .then((res) => {
        if (res.data?.success) setCategories(res.data);
      })
      .catch(() => {});
  }, []);

  const fetchRooms = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (keyword) qs.set('keyword', keyword);
      if (universityId && universityId !== 'all') qs.set('universityId', universityId);
      if (areaId) qs.set('areaId', areaId);
      if (roomTypeId) qs.set('roomTypeId', roomTypeId);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (maxDistanceKm) qs.set('maxDistanceKm', maxDistanceKm);
      if (sortBy) qs.set('sortBy', sortBy);
      if (hasVoucher) qs.set('hasVoucher', '1');
      if (freeTime) qs.set('freeTime', '1');
      if (petFriendly) qs.set('petFriendly', '1');
      if (selectedAmenities.length > 0) qs.set('amenities', selectedAmenities.join(','));

      const res = await api.get(`/rooms?${qs.toString()}`, { signal });
      if (res.data?.success) {
        setRooms(res.data.data || []);
      } else {
        setRooms([]);
        setError('Chưa tải được danh sách phòng.');
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
      setRooms([]);
      setError('Không kết nối được tới máy chủ phòng trọ. Kiểm tra mạng và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchRooms(controller.signal);
    return () => controller.abort();
  }, [searchParams.toString()]);

  const handleTopSearchSubmit = (e) => {
    e.preventDefault();
    updateFilter({ keyword: draftKeyword.trim() });
  };

  const toggleAmenity = (amId) => {
    const nextList = selectedAmenities.includes(amId)
      ? selectedAmenities.filter((id) => id !== amId)
      : [...selectedAmenities, amId];
    updateFilter({ amenities: nextList.join(',') });
  };

  const handleAddToCompare = (room) => {
    if (compareList.some((r) => r.MaTin === room.MaTin)) {
      setCompareList(compareList.filter((r) => r.MaTin !== room.MaTin));
      return;
    }
    if (compareList.length >= 4) {
      return;
    }
    setCompareList([...compareList, room]);
  };

  const executeCompare = () => {
    if (compareList.length < 2) return;
    const ids = compareList.map((r) => r.MaTin).join(',');
    navigate(`/compare?ids=${ids}&universityId=${universityId === 'all' ? '1' : universityId}`);
  };

  const filterFormBody = (
    <div className="space-y-5 text-sm">
      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] cursor-pointer">
        <input
          type="checkbox"
          checked={hasVoucher}
          onChange={(e) => updateFilter({ hasVoucher: e.target.checked ? '1' : '' })}
          className="rounded border-emerald-400 text-[#17694a] focus:ring-emerald-500"
        />
        <span className="text-xs font-semibold text-[#0e3a2c] flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#0e3a2c]" />
          Có ưu đãi tháng đầu
        </span>
      </label>

      <div>
        <label htmlFor="filter-uni" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Trường học làm mốc
        </label>
        <select
          id="filter-uni"
          value={universityId}
          onChange={(e) => updateFilter({ universityId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="all">Tất cả trường</option>
          {categories.universities.map((u) => (
            <option key={u.MaTruong} value={u.MaTruong}>
              {String(u.MaVietTat || '').replace(/_/g, ' ')}, {u.CoSo}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-area" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Khu vực / Phường
        </label>
        <select
          id="filter-area"
          value={areaId}
          onChange={(e) => updateFilter({ areaId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Tất cả khu vực</option>
          {categories.areas.map((a) => (
            <option key={a.MaKhuVuc} value={a.MaKhuVuc}>
              {a.TenKhuVuc}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-dist" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Khoảng cách đường thẳng tối đa
        </label>
        <select
          id="filter-dist"
          value={maxDistanceKm}
          onChange={(e) => updateFilter({ maxDistanceKm: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Không giới hạn</option>
          <option value="1">Dưới 1 km</option>
          <option value="2">Dưới 2 km</option>
          <option value="3">Dưới 3 km</option>
          <option value="5">Dưới 5 km</option>
        </select>
      </div>

      <div>
        <label htmlFor="filter-roomtype" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Loại phòng
        </label>
        <select
          id="filter-roomtype"
          value={roomTypeId}
          onChange={(e) => updateFilter({ roomTypeId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Tất cả loại phòng</option>
          {categories.roomTypes.map((t) => (
            <option key={t.MaLoaiPhong} value={t.MaLoaiPhong}>
              {t.TenLoaiPhong}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#14201b] mb-2">Tiện ích</span>
        <div className="grid grid-cols-2 gap-2">
          {categories.amenities.map((am) => (
            <label key={am.MaTienIch} className="flex items-center gap-2 text-xs text-[#14201b] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(am.MaTienIch)}
                onChange={() => toggleAmenity(am.MaTienIch)}
                className="rounded border-[rgba(20,32,27,0.18)] text-[#0e3a2c]"
              />
              <span className="truncate">{am.TenTienIch}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 space-y-2">
        <label className="flex items-center gap-2 text-xs text-[#14201b] cursor-pointer">
          <input
            type="checkbox"
            checked={freeTime}
            onChange={(e) => updateFilter({ freeTime: e.target.checked ? '1' : '' })}
            className="rounded border-[rgba(20,32,27,0.18)] text-[#0e3a2c]"
          />
          <span>Giờ giấc tự do</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-[#14201b] cursor-pointer">
          <input
            type="checkbox"
            checked={petFriendly}
            onChange={(e) => updateFilter({ petFriendly: e.target.checked ? '1' : '' })}
            className="rounded border-[rgba(20,32,27,0.18)] text-[#0e3a2c]"
          />
          <span>Cho nuôi thú cưng</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="ss-wrap py-5 sm:py-7 space-y-6 pb-24">
      <div className="ss-phead space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display font-bold text-[clamp(30px,4vw,48px)] text-[#14201b] leading-[1.08]">
              Tìm phòng còn trống
            </h1>
            <p className="text-sm text-[#14201b]/80 mt-2">
              Chỉ hiển thị các tin đã duyệt, còn phòng trống và rõ đơn giá điện nước.
            </p>
          </div>
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white text-xs font-bold text-[#14201b] self-start sm:self-end tabular-nums">
            {loading ? 'Đang tìm...' : `${rooms.length} phòng phù hợp`}
          </span>
        </div>

        <form
          onSubmit={handleTopSearchSubmit}
          className="bg-white rounded-[20px] p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-[2fr_1.2fr_auto] gap-2.5 items-end shadow-sm"
        >
          <div>
            <label htmlFor="rooms-keyword" className="block text-xs font-semibold text-[#14201b] mb-1">
              Khu vực hoặc trường học
            </label>
            <input
              id="rooms-keyword"
              type="text"
              value={draftKeyword}
              onChange={(e) => setDraftKeyword(e.target.value)}
              placeholder="Phố Nhổn, Tây Tựu, Cầu Diễn..."
              className="ss-input !min-h-[42px]"
            />
          </div>

          <div>
            <label htmlFor="rooms-price" className="block text-xs font-semibold text-[#14201b] mb-1">
              Khoảng giá
            </label>
            <select
              id="rooms-price"
              value={maxPrice}
              onChange={(e) => updateFilter({ maxPrice: e.target.value })}
              className="ss-input !min-h-[42px]"
            >
              <option value="">Tất cả mức giá</option>
              <option value="2000000">Dưới 2.000.000 đ</option>
              <option value="2500000">Dưới 2.500.000 đ</option>
              <option value="3000000">Dưới 3.000.000 đ</option>
              <option value="3500000">Dưới 3.500.000 đ</option>
              <option value="4500000">Dưới 4.500.000 đ</option>
            </select>
          </div>

          <button
            type="submit"
            className="ss-btn ss-btn-primary !min-h-[42px]"
          >
            <Search className="w-4 h-4" />
            <span>Tìm phòng</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#14201b]">
            {loading ? 'Đang tải danh sách...' : `Danh sách phòng (${rooms.length})`}
          </h2>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-1 rounded-full bg-[#eef8d9] hover:bg-[#c4f26a] text-xs font-semibold text-[#14201b] transition-colors"
            >
              Xóa {activeFilterCount} bộ lọc
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            aria-expanded={filterDrawerOpen}
            className="lg:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-semibold text-[#14201b]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0e3a2c]" />
            <span>Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMapView((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold ${
              showMapView
                ? 'border-[#14201b] bg-[#eef8d9] text-[#0e3a2c]'
                : 'border-[rgba(20,32,27,0.18)] bg-white text-[#14201b]'
            }`}
          >
            {showMapView ? <List className="w-3.5 h-3.5" /> : <MapIcon className="w-3.5 h-3.5 text-[#0e3a2c]" />}
            <span>{showMapView ? 'Ẩn bản đồ' : 'Xem bản đồ'}</span>
          </button>

          <select
            aria-label="Sắp xếp kết quả"
            value={sortBy}
            onChange={(e) => updateFilter({ sortBy: e.target.value })}
            className="h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b] flex-1 sm:flex-none"
          >
            <option value="distance">Gần trường nhất</option>
            <option value="price_asc">Giá thấp đến cao</option>
            <option value="price_desc">Giá cao đến thấp</option>
            <option value="newest">Mới đăng nhất</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white p-5 rounded-2xl border border-[rgba(20,32,27,0.1)] sticky top-20 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-sm font-bold text-[#14201b]">
              Bộ lọc {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-[#0e3a2c] hover:underline"
              >
                Xóa lọc
              </button>
            )}
          </div>
          {filterFormBody}
        </aside>

        <div className={showMapView ? 'lg:col-span-9 grid grid-cols-1 xl:grid-cols-12 gap-5' : 'lg:col-span-9'}>
          {showMapView && (
            <div className="xl:col-span-5 xl:order-2 bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 space-y-3 h-fit xl:sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#14201b]">Vị trí phòng trên bản đồ</h2>
                <Link to="/map" className="text-xs font-semibold text-[#0e3a2c] hover:underline">
                  Mở bản đồ đầy đủ
                </Link>
              </div>
              <div className="rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] p-3 space-y-2 max-h-96 overflow-y-auto text-xs">
                {rooms.length === 0 ? (
                  <p className="text-[#6b766f]">Không có phòng để hiển thị tọa độ.</p>
                ) : (
                  rooms.map((r) => (
                    <Link
                      key={r.MaTin}
                      to={`/rooms/${r.MaTin}`}
                      className="block p-2.5 rounded-lg bg-white border border-[rgba(20,32,27,0.1)] hover:border-[#14201b]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#14201b] truncate">{r.TieuDe}</span>
                        <span className="font-mono font-bold text-[#0e3a2c] shrink-0">
                          {Math.round(r.GiaThue).toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6b766f] mt-0.5">
                        {r.distanceToTargetUniversity?.distanceLabel || r.TenKhuVuc}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}

          <div className={showMapView ? 'xl:col-span-7 xl:order-1' : ''}>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-80 rounded-2xl bg-slate-200/80 animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-10 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                <p className="text-sm font-semibold text-[#14201b]">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchRooms()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold hover:bg-[#17503e]"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : rooms.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-10 text-center space-y-3">
                <Search className="w-8 h-8 text-slate-400 mx-auto" />
                <h2 className="text-base font-bold text-[#14201b]">Không có phòng phù hợp với bộ lọc hiện tại</h2>
                <p className="text-xs sm:text-sm text-[#4a5650] max-w-md mx-auto">
                  Thử tăng mức giá tối đa, mở rộng khoảng cách hoặc gỡ bớt tiêu chí lọc.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold hover:bg-[#17503e]"
                >
                  Gỡ toàn bộ bộ lọc
                </button>
              </div>
            ) : (
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${showMapView ? '' : 'lg:grid-cols-3'} gap-5`}>
                {rooms.map((room) => (
                  <RoomCard
                    key={room.MaTin}
                    room={room}
                    onAddToCompare={handleAddToCompare}
                    isInCompare={compareList.some((c) => c.MaTin === room.MaTin)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {filterDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bộ lọc tìm phòng"
          className="fixed inset-0 z-50 bg-[#0e3a2c]/50 flex justify-end"
        >
          <div className="w-full max-w-sm bg-white h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[rgba(20,32,27,0.1)] flex items-center justify-between">
              <span className="font-bold text-[#14201b] text-sm">
                Bộ lọc {activeFilterCount > 0 ? `(${activeFilterCount} đang áp dụng)` : ''}
              </span>
              <button
                ref={closeFilterBtnRef}
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Đóng bộ lọc"
                className="p-1.5 rounded-lg text-[#4a5650] hover:bg-[#ebe8df]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{filterFormBody}</div>
            <div className="p-4 border-t border-[rgba(20,32,27,0.1)] flex gap-2.5">
              <button
                type="button"
                onClick={clearAllFilters}
                className="flex-1 h-10 rounded-xl border border-[rgba(20,32,27,0.18)] text-[#14201b] text-sm font-semibold"
              >
                Xóa bộ lọc
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="flex-1 h-10 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold"
              >
                Xem {rooms.length} phòng
              </button>
            </div>
          </div>
        </div>
      )}

      {compareList.length > 0 && (
        <div className="fixed bottom-4 inset-x-3 sm:left-1/2 sm:inset-x-auto sm:-translate-x-1/2 z-40 bg-[#0e3a2c] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-4 max-w-lg w-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <GitCompare className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-semibold truncate">
              Đã chọn {compareList.length}/4 phòng
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={executeCompare}
              disabled={compareList.length < 2}
              className="px-3.5 py-1.5 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-700 text-white text-xs font-semibold"
            >
              So sánh ({compareList.length})
            </button>
            <button
              type="button"
              onClick={() => setCompareList([])}
              aria-label="Xóa danh sách so sánh"
              className="p-1 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
