import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  RefreshCw,
  ImageOff,
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import { formatVndPrice } from '../components/rooms/RoomCard';

// Bản đồ trực quan vị trí phòng trọ, trường học và điểm ngập
export default function MapPage() {
  const [universities, setUniversities] = useState([]);
  const [selectedRegion, setSelectedRegion] = useState('BAC');
  const [selectedUni, setSelectedUni] = useState('1');
  const [radiusKm, setRadiusKm] = useState('5');
  const [showFloodPoints, setShowFloodPoints] = useState(true);
  const [showRooms, setShowRooms] = useState(true);

  const [mapData, setMapData] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/categories/all')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.universities)) {
          setUniversities(res.data.universities);
        }
      })
      .catch(() => {});
  }, []);

  const regionUnis = useMemo(() => {
    return universities.filter((u) => (u.Mien || 'BAC') === selectedRegion);
  }, [universities, selectedRegion]);

  const fetchMap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/maps/map-data?universityId=${selectedUni}&radiusKm=${radiusKm}`);
      if (res.data?.success) {
        setMapData(res.data);
        setActiveRoom(res.data.rooms?.[0] || null);
      } else {
        setError('Chưa tải được dữ liệu bản đồ.');
      }
    } catch {
      setError('Không kết nối được tới dịch vụ bản đồ. Kiểm tra mạng và thử lại.');
    } finally {
      setLoading(false);
    }
  }, [selectedUni, radiusKm]);

  useEffect(() => {
    fetchMap();
  }, [fetchMap]);

  const centerLat = mapData?.university?.ViDo || 21.0537;
  const centerLng = mapData?.university?.KinhDo || 105.7351;

  function toSvgCoords(lat, lng, width = 800, height = 560) {
    const scale = 6500;
    return {
      x: Math.max(45, Math.min(width - 45, width / 2 + (Number(lng) - centerLng) * scale)),
      y: Math.max(45, Math.min(height - 45, height / 2 - (Number(lat) - centerLat) * scale)),
    };
  }

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(28px,3.8vw,44px)] text-[#14201b] leading-[1.08]">
            Bản đồ phòng quanh trường & điểm ngập
          </h1>
          <p className="text-sm text-[#4a5650] mt-2 max-w-[58ch]">
            Chọn miền Bắc · Trung · Nam và trường đại học làm tâm để xem vị trí các phòng đang trống theo đường chim bay cùng các đoạn đường từng ghi nhận đọng nước.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Chọn miền"
            value={selectedRegion}
            onChange={(e) => {
              const nextReg = e.target.value;
              setSelectedRegion(nextReg);
              const firstInRegion = universities.find((u) => (u.Mien || 'BAC') === nextReg && !u.NoiTruBatBuoc) ||
                universities.find((u) => (u.Mien || 'BAC') === nextReg);
              if (firstInRegion) setSelectedUni(String(firstInRegion.MaTruong));
            }}
            className="h-10 !py-0 px-3.5 rounded-full border border-[rgba(20,32,27,0.16)] bg-white font-semibold text-[#14201b]"
          >
            <option value="BAC">Miền Bắc</option>
            <option value="TRUNG">Miền Trung</option>
            <option value="NAM">Miền Nam</option>
          </select>

          <select
            aria-label="Chọn trường đại học làm tâm"
            value={selectedUni}
            onChange={(e) => setSelectedUni(e.target.value)}
            className="h-10 !py-0 px-3.5 rounded-full border border-[rgba(20,32,27,0.16)] bg-white font-semibold text-[#14201b] max-w-[270px]"
          >
            {(regionUnis.length > 0 ? regionUnis : [{ MaTruong: 1, TenTruong: 'ĐH Công nghiệp Hà Nội', TinhThanh: 'Hà Nội' }]).map((u) => (
              <option key={u.MaTruong} value={String(u.MaTruong)}>
                {u.NoiTruBatBuoc ? '[Nội trú] ' : ''}
                {u.TenTruong} ({u.TinhThanh})
              </option>
            ))}
          </select>

          <select
            aria-label="Chọn bán kính"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            className="h-10 !py-0 px-3.5 rounded-full border border-[rgba(20,32,27,0.16)] bg-white font-semibold text-[#14201b]"
          >
            <option value="2">Bán kính 2 km</option>
            <option value="5">Bán kính 5 km</option>
            <option value="10">Bán kính 10 km</option>
          </select>

          <label className="inline-flex items-center gap-1.5 bg-white px-3.5 h-10 rounded-full border border-[rgba(20,32,27,0.14)] cursor-pointer font-semibold text-[#14201b]">
            <input type="checkbox" checked={showFloodPoints} onChange={(e) => setShowFloodPoints(e.target.checked)} className="accent-[#0e3a2c]" />
            <span>Điểm từng ngập</span>
          </label>
          <label className="inline-flex items-center gap-1.5 bg-white px-3.5 h-10 rounded-full border border-[rgba(20,32,27,0.14)] cursor-pointer font-semibold text-[#14201b]">
            <input type="checkbox" checked={showRooms} onChange={(e) => setShowRooms(e.target.checked)} className="accent-[#0e3a2c]" />
            <span>Phòng trống</span>
          </label>
        </div>
      </div>

      {mapData?.boardingOnly && (
        <div className="p-5 rounded-2xl bg-[#ffe9a8]/65 border border-[rgba(74,53,0,0.2)] flex items-start gap-3 text-xs sm:text-sm text-[#14201b]">
          <ShieldAlert className="w-5 h-5 text-[#4a3500] shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold block">
              {mapData.university?.TenTruong} — Trường nội trú tập trung (0 phòng thuê ngoài)
            </strong>
            <span className="text-[#4a5650]">{mapData.boardingNotice}</span>
          </div>
        </div>
      )}

      {error ? (
        <div className="rounded-[22px] bg-[#f4f2ec] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#14201b]">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={fetchMap} className="ss-btn ss-btn-primary !min-h-[40px] !text-xs">
              <RefreshCw className="w-3.5 h-3.5" /> Thử lại
            </button>
            <Link to="/rooms" className="ss-btn ss-btn-outline !min-h-[40px] !text-xs">
              Xem danh sách phòng
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-[#0e3a2c] rounded-[26px] border border-[#0a2a20] overflow-hidden relative min-h-[440px] flex items-center justify-center">
            {loading ? (
              <span className="text-sm text-[#eef8d9]">Đang tải tọa độ quanh trường...</span>
            ) : (
              <svg viewBox="0 0 800 560" className="w-full h-full select-none">
                <rect width="800" height="560" fill="#0e3a2c" />
                <circle cx="400" cy="280" r={Math.min(240, parseFloat(radiusKm) * 42)} fill="#c4f26a" fillOpacity="0.09" stroke="#c4f26a" strokeDasharray="5 5" />

                {activeRoom && activeRoom.ViDo && activeRoom.KinhDo && (() => {
                  const p = toSvgCoords(activeRoom.ViDo, activeRoom.KinhDo);
                  return <line x1="400" y1="280" x2={p.x} y2={p.y} stroke="#c4f26a" strokeWidth="2" strokeDasharray="5 4" />;
                })()}

                {showFloodPoints && mapData?.floodPoints?.map((fp) => {
                  const dist = Math.abs(Number(fp.ViDo) - centerLat) + Math.abs(Number(fp.KinhDo) - centerLng);
                  if (dist > 0.25) return null;
                  const pos = toSvgCoords(fp.ViDo, fp.KinhDo);
                  return (
                    <g key={fp.MaDiemNgap} transform={`translate(${pos.x}, ${pos.y})`}>
                      <circle r="10" fill={fp.MucDoNgap === 'NGHIEM_TRONG' ? '#b4232f' : '#ffe9a8'} stroke="#fff" strokeWidth="2" />
                      <text x="0" y="3.5" fill={fp.MucDoNgap === 'NGHIEM_TRONG' ? '#fff' : '#14201b'} fontSize="10" fontWeight="bold" textAnchor="middle">!</text>
                      <title>{`${fp.TenDiemNgap}: ${fp.MoTa || ''}`}</title>
                    </g>
                  );
                })}

                {showRooms && mapData?.rooms?.map((room, rIdx) => {
                  if (!room.ViDo || !room.KinhDo) return null;
                  const pos = toSvgCoords(room.ViDo, room.KinhDo);
                  const offsetY = (rIdx % 3 - 1) * 14;
                  const selected = activeRoom?.MaTin === room.MaTin;
                  return (
                    <g key={room.MaTin} transform={`translate(${pos.x}, ${pos.y + offsetY})`} onClick={() => setActiveRoom(room)} className="cursor-pointer">
                      <rect x="-40" y="-26" width="80" height="22" rx="11" fill={selected ? '#c4f26a' : '#ffffff'} stroke={selected ? '#14201b' : '#17503e'} strokeWidth="1.5" />
                      <text x="0" y="-12" fill="#14201b" fontSize="10" fontWeight="bold" textAnchor="middle">
                        {(room.GiaThue / 1000000).toFixed(1)} tr
                      </text>
                      <circle cx="0" cy="0" r="3.5" fill="#c4f26a" />
                    </g>
                  );
                })}

                <g transform="translate(400, 280)">
                  <rect x="-12" y="-12" width="24" height="24" rx="7" fill="#c4f26a" stroke="#fff" strokeWidth="2" />
                  <text x="0" y="28" fill="#eef8d9" fontSize="11" fontWeight="bold" textAnchor="middle">
                    {String(mapData?.university?.MaVietTat || 'Trường ĐH').replace(/_/g, ' ')}
                  </text>
                </g>
              </svg>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            {activeRoom ? (
              <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 space-y-3 text-xs">
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#ebe8df] flex items-center justify-center">
                  {activeRoom.thumbnail ? (
                    <img src={activeRoom.thumbnail} alt={activeRoom.TieuDe} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-slate-400 flex flex-col items-center gap-1">
                      <ImageOff className="w-6 h-6" />
                      <span>Chưa có ảnh</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0e3a2c]">Phòng #{activeRoom.MaTin}</span>
                  <span className="font-mono font-bold text-sm text-[#14201b]">{formatVndPrice(activeRoom.GiaThue)}</span>
                </div>

                <h2 className="font-bold text-sm text-[#14201b] leading-snug">{activeRoom.TieuDe}</h2>
                <p className="text-[#4a5650]">{String(activeRoom.distanceLabel || '').replace(/_/g, ' ')}</p>

                <Link
                  to={`/rooms/${activeRoom.MaTin}`}
                  className="w-full h-10 rounded-full bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Xem chi tiết phòng</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 text-center text-xs text-[#4a5650] space-y-2">
                <p className="font-semibold text-[#14201b]">
                  {mapData?.boardingOnly
                    ? 'Trường nội trú tập trung nên không có ghim phòng thuê ngoài.'
                    : 'Chưa có phòng trống nằm trong bán kính đang chọn quanh trường này.'}
                </p>
                {!mapData?.boardingOnly && (
                  <p>Thử tăng bán kính lên 10 km hoặc chọn trường đại học khác.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
