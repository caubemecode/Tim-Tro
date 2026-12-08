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
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import RoomCard from '../components/rooms/RoomCard';

// Danh sách phòng trọ và bộ lọc đa tiêu chí
export default function RoomsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [boardingInfo, setBoardingInfo] = useState({ boardingOnly: false, boardingNotice: '', targetUniversity: null });
  const [categories, setCategories] = useState({ universities: [], areas: [], roomTypes: [], amenities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [showMapView, setShowMapView] = useState(false);
  const [compareList, setCompareList] = useState([]);
  const closeFilterBtnRef = useRef(null);

  const keyword = searchParams.get('keyword') || '';
  const region = searchParams.get('region') || '';
  const province = searchParams.get('province') || '';
  const universityId = searchParams.get('universityId') || 'all';
  const areaId = searchParams.get('areaId') || '';
  const roomTypeId = searchParams.get('roomTypeId') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const maxDistanceKm = searchParams.get('maxDistanceKm') || '';
  const sortBy = searchParams.get('sortBy') || (universityId !== 'all' ? 'distance' : 'newest');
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
      if (v === '' || v === null || v === undefined || v === false || (k === 'universityId' && v === 'all')) {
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
    if (region) c++;
    if (province) c++;
    if (universityId && universityId !== 'all') c++;
    if (areaId) c++;
    if (roomTypeId) c++;
    if (maxPrice) c++;
    if (maxDistanceKm) c++;
    if (hasVoucher) c++;
    if (freeTime) c++;
    if (petFriendly) c++;
    if (selectedAmenities.length > 0) c += selectedAmenities.length;
    return c;
  }, [keyword, region, province, universityId, areaId, roomTypeId, maxPrice, maxDistanceKm, hasVoucher, freeTime, petFriendly, selectedAmenities]);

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

  const availableProvinces = useMemo(() => {
    const set = new Set();
    categories.universities.forEach((u) => {
      if (!region || (u.Mien || 'BAC') === region) {
        if (u.TinhThanh) set.add(u.TinhThanh);
      }
    });
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }, [categories.universities, region]);

  const filteredUniversities = useMemo(() => {
    return categories.universities.filter((u) => {
      if (region && (u.Mien || 'BAC') !== region) return false;
      if (province && u.TinhThanh !== province) return false;
      return true;
    });
  }, [categories.universities, region, province]);

  const filteredAreas = useMemo(() => {
    return categories.areas.filter((a) => {
      if (region && (a.Mien || 'BAC') !== region) return false;
      if (province && a.TinhThanh !== province) return false;
      return true;
    });
  }, [categories.areas, region, province]);

  const fetchRooms = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      qs.set('limit', '40');
      if (keyword) qs.set('keyword', keyword);
      if (region) qs.set('region', region);
      if (province) qs.set('province', province);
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
        setBoardingInfo({
          boardingOnly: Boolean(res.data.boardingOnly),
          boardingNotice: res.data.boardingNotice || '',
          targetUniversity: res.data.targetUniversity || null,
        });
      } else {
        setRooms([]);
        setError('Chưa tải được danh sách phòng.');
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
      setRooms([]);
      setError(err.response?.data?.message || 'Không kết nối được tới máy chủ phòng trọ. Kiểm tra mạng và thử lại.');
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
    if (compareList.length >= 4) return;
    setCompareList([...compareList, room]);
  };

  const executeCompare = () => {
    if (compareList.length < 2) return;
    const ids = compareList.map((r) => r.MaTin).join(',');
    navigate(`/compare?ids=${ids}&universityId=${universityId === 'all' ? '1' : universityId}`);
  };

  const filterFormBody = (
    <div className="space-y-4 text-sm">
      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] cursor-pointer">
        <input
          type="checkbox"
          checked={hasVoucher}
          onChange={(e) => updateFilter({ hasVoucher: e.target.checked ? '1' : '' })}
          className="rounded accent-[#0e3a2c]"
        />
        <span className="text-xs font-semibold text-[#0e3a2c] flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#0e3a2c]" />
          Có giảm tiền tháng đầu
        </span>
      </label>

      <div>
        <label htmlFor="filter-province" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Tỉnh / Thành phố
        </label>
        <select
          id="filter-province"
          value={province}
          onChange={(e) => updateFilter({ province: e.target.value, universityId: 'all', areaId: '' })}
          className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Tất cả tỉnh / thành</option>
          {availableProvinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-uni" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Trường đại học ({filteredUniversities.length})
        </label>
        <select
          id="filter-uni"
          value={universityId}
          onChange={(e) => updateFilter({ universityId: e.target.value, areaId: '' })}
          className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="all">Tất cả trường đại học</option>
          {filteredUniversities.map((u) => (
            <option key={u.MaTruong} value={u.MaTruong}>
              {u.NoiTruBatBuoc ? '[Nội trú QĐ/CA] ' : ''}
              {u.TenTruong} ({u.TinhThanh})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-area" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Khu vực / Phường ({filteredAreas.length})
        </label>
        <select
          id="filter-area"
          value={areaId}
          onChange={(e) => updateFilter({ areaId: e.target.value })}
          className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Tất cả khu vực</option>
          {filteredAreas.map((a) => (
            <option key={a.MaKhuVuc} value={a.MaKhuVuc}>
              {a.TenKhuVuc} ({a.TinhThanh})
            </option>
          ))}
        </select>
      </div>

      {universityId !== 'all' && !boardingInfo.boardingOnly && (
        <div>
          <label htmlFor="filter-dist" className="block text-xs font-semibold text-[#14201b] mb-1.5">
            Bán kính quanh cổng trường
          </label>
          <select
            id="filter-dist"
            value={maxDistanceKm}
            onChange={(e) => updateFilter({ maxDistanceKm: e.target.value })}
            className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
          >
            <option value="">Trong phạm vi 25 km</option>
            <option value="1">Dưới 1 km (đi bộ)</option>
            <option value="2">Dưới 2 km</option>
            <option value="5">Dưới 5 km</option>
            <option value="10">Dưới 10 km</option>
          </select>
        </div>
      )}

      <div>
        <label htmlFor="filter-type" className="block text-xs font-semibold text-[#14201b] mb-1.5">
          Loại hình phòng
        </label>
        <select
          id="filter-type"
          value={roomTypeId}
          onChange={(e) => updateFilter({ roomTypeId: e.target.value })}
          className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b]"
        >
          <option value="">Tất cả loại hình</option>
          {categories.roomTypes.map((rt) => (
            <option key={rt.MaLoaiPhong} value={rt.MaLoaiPhong}>
              {rt.TenLoaiPhong}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-100">
        <span className="block text-xs font-semibold text-[#14201b]">Quy định sinh hoạt</span>
        <label className="flex items-center gap-2 text-xs text-[#4a5650] cursor-pointer">
          <input
            type="checkbox"
            checked={freeTime}
            onChange={(e) => updateFilter({ freeTime: e.target.checked ? '1' : '' })}
            className="rounded accent-[#0e3a2c]"
          />
          Giờ giấc tự do 24/7
        </label>
        <label className="flex items-center gap-2 text-xs text-[#4a5650] cursor-pointer">
          <input
            type="checkbox"
            checked={petFriendly}
            onChange={(e) => updateFilter({ petFriendly: e.target.checked ? '1' : '' })}
            className="rounded accent-[#0e3a2c]"
          />
          Cho nuôi mèo / thú cưng
        </label>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-100">
        <span className="block text-xs font-semibold text-[#14201b]">Tiện ích bàn giao</span>
        <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
          {categories.amenities.map((am) => (
            <label key={am.MaTienIch} className="flex items-center gap-2 text-xs text-[#4a5650] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(am.MaTienIch)}
                onChange={() => toggleAmenity(am.MaTienIch)}
                className="rounded accent-[#0e3a2c]"
              />
              {am.TenTienIch}
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="ss-wrap py-6 space-y-5">
      <div className="ss-phead space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display font-bold text-[clamp(28px,3.8vw,44px)] text-[#14201b] leading-[1.08]">
              Tìm phòng trọ theo trường đại học 3 miền
            </h1>
            <p className="text-sm text-[#4a5650] mt-1">
              Lọc theo miền Bắc · Trung · Nam, tỉnh thành, trường đại học và mức giá thực tế.
            </p>
          </div>
          <span className="text-xs font-semibold bg-white text-[#14201b] px-3 py-1.5 rounded-full self-start sm:self-auto border border-[rgba(20,32,27,0.1)]">
            {rooms.length} phòng đang trống
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { code: '', label: 'Cả 3 miền' },
            { code: 'BAC', label: 'Miền Bắc' },
            { code: 'TRUNG', label: 'Miền Trung' },
            { code: 'NAM', label: 'Miền Nam' },
          ].map((reg) => (
            <button
              key={reg.label}
              type="button"
              onClick={() => updateFilter({ region: reg.code, province: '', universityId: 'all', areaId: '' })}
              className={`ss-chip !min-h-[36px] ${region === reg.code ? 'is-active' : ''}`}
            >
              {reg.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleTopSearchSubmit} className="bg-white rounded-[20px] p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end border border-[rgba(20,32,27,0.08)]">
          <div className="sm:col-span-2">
            <label htmlFor="rooms-keyword" className="block text-xs font-semibold text-[#14201b] mb-1">
              Tên đường, khu vực hoặc tỉnh thành
            </label>
            <input
              id="rooms-keyword"
              type="text"
              value={draftKeyword}
              onChange={(e) => setDraftKeyword(e.target.value)}
              placeholder="Ví dụ: Nhổn, Bách Khoa, Hòa Khánh, Lê Thánh Tôn Pleiku, Thủ Đức..."
              className="ss-input !min-h-[42px]"
            />
          </div>

          <div>
            <label htmlFor="rooms-price" className="block text-xs font-semibold text-[#14201b] mb-1">
              Giá thuê tối đa
            </label>
            <select
              id="rooms-price"
              value={maxPrice}
              onChange={(e) => updateFilter({ maxPrice: e.target.value })}
              className="ss-input !min-h-[42px]"
            >
              <option value="">Tất cả mức giá</option>
              <option value="1800000">Dưới 1.800.000 đ</option>
              <option value="2500000">Dưới 2.500.000 đ</option>
              <option value="3500000">Dưới 3.500.000 đ</option>
              <option value="4500000">Dưới 4.500.000 đ</option>
            </select>
          </div>

          <button type="submit" className="ss-btn ss-btn-primary !min-h-[42px]">
            <Search className="w-4 h-4" />
            <span>Tìm phòng</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#14201b]">
            {loading
              ? 'Đang tải danh sách...'
              : boardingInfo.targetUniversity
              ? `${boardingInfo.targetUniversity.TenTruong} (${rooms.length} phòng)`
              : `Danh sách phòng (${rooms.length})`}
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
            className="lg:hidden inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-semibold text-[#14201b]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0e3a2c]" />
            <span>Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMapView((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold ${
              showMapView
                ? 'border-[#14201b] bg-[#eef8d9] text-[#0e3a2c]'
                : 'border-[rgba(20,32,27,0.18)] bg-white text-[#14201b]'
            }`}
          >
            {showMapView ? <List className="w-3.5 h-3.5" /> : <MapIcon className="w-3.5 h-3.5 text-[#0e3a2c]" />}
            <span>{showMapView ? 'Ẩn bản đồ' : 'Xem tọa độ'}</span>
          </button>

          <select
            aria-label="Sắp xếp kết quả"
            value={sortBy}
            onChange={(e) => updateFilter({ sortBy: e.target.value })}
            className="h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-medium text-[#14201b] flex-1 sm:flex-none"
          >
            <option value="newest">Mới đăng nhất</option>
            <option value="distance">Gần trường đã chọn</option>
            <option value="price_asc">Giá thấp đến cao</option>
            <option value="price_desc">Giá cao đến thấp</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white p-5 rounded-2xl border border-[rgba(20,32,27,0.1)] sticky top-20 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-sm font-bold text-[#14201b]">
              Bộ lọc chi tiết {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-[#0e3a2c] hover:underline"
              >
                Đặt lại
              </button>
            )}
          </div>
          {filterFormBody}
        </aside>

        <div className={showMapView ? 'lg:col-span-9 grid grid-cols-1 xl:grid-cols-12 gap-5' : 'lg:col-span-9'}>
          {showMapView && (
            <div className="xl:col-span-5 xl:order-2 bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 space-y-3 h-fit xl:sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#14201b]">Vị trí phòng đang hiển thị</h2>
                <Link to="/map" className="text-xs font-semibold text-[#0e3a2c] hover:underline">
                  Mở bản đồ lớn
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
                        {r.distanceToTargetUniversity?.distanceLabel || `${r.TenKhuVuc} · ${r.TinhThanh || ''}`}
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
            ) : boardingInfo.boardingOnly ? (
              <div className="bg-[#ffe9a8]/55 rounded-2xl border border-[rgba(74,53,0,0.22)] p-8 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-7 h-7 text-[#4a3500] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-[#14201b]">
                      {boardingInfo.targetUniversity?.TenTruong} quy định ở nội trú tập trung trong trường
                    </h2>
                    <p className="text-sm text-[#4a5650] leading-relaxed">
                      {boardingInfo.boardingNotice ||
                        'Các trường khối Quân đội và Công an quản lý học viên ăn ở nội trú 100% tại doanh trại hoặc ký túc xá đơn vị nên không phát sinh phòng trọ cho thuê bên ngoài.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {boardingInfo.targetUniversity?.TinhThanh && (
                    <button
                      type="button"
                      onClick={() =>
                        updateFilter({
                          universityId: 'all',
                          province: boardingInfo.targetUniversity.TinhThanh,
                        })
                      }
                      className="ss-btn ss-btn-primary !min-h-[40px] !text-xs"
                    >
                      Xem phòng quanh các trường dân sự tại {boardingInfo.targetUniversity.TinhThanh}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="ss-btn ss-btn-outline !min-h-[40px] !text-xs"
                  >
                    Xem toàn bộ phòng 3 miền
                  </button>
                </div>
              </div>
            ) : rooms.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-10 text-center space-y-3">
                <Search className="w-8 h-8 text-slate-400 mx-auto" />
                <h2 className="text-base font-bold text-[#14201b]">Chưa có phòng trống khớp tiêu chí đang chọn</h2>
                <p className="text-xs sm:text-sm text-[#4a5650] max-w-md mx-auto">
                  Thử nới mức giá thuê, mở rộng bán kính quanh trường hoặc xem toàn bộ các khu vực khác.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold hover:bg-[#17503e]"
                >
                  Xem lại toàn bộ phòng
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
                Bộ lọc {activeFilterCount > 0 ? `(${activeFilterCount} đang chọn)` : ''}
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
                Xóa lọc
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
            <GitCompare className="w-4 h-4 text-[#c4f26a] shrink-0" />
            <span className="text-xs font-semibold truncate">
              Đã chọn {compareList.length}/4 phòng để kẻ bảng so sánh
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={executeCompare}
              disabled={compareList.length < 2}
              className="px-3.5 py-1.5 rounded-lg bg-[#c4f26a] disabled:bg-slate-600 text-[#0e3a2c] disabled:text-slate-300 text-xs font-bold"
            >
              Mở bảng ({compareList.length})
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
