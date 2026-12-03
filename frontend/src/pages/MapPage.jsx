import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  AlertTriangle,
  ArrowRight,
  ImageOff,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { formatVndPrice } from '../components/rooms/RoomCard';

export default function MapPage() {
  const [mapData, setMapData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedUni, setSelectedUni] = useState('1');
  const [radiusKm, setRadiusKm] = useState('5');
  const [activeRoom, setActiveRoom] = useState(null);
  const [showFloodPoints, setShowFloodPoints] = useState(true);
  const [showRooms, setShowRooms] = useState(true);

  const fetchMap = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/maps/map-data?universityId=${selectedUni}&radiusKm=${radiusKm}`);
      if (res.data?.success) {
        setMapData(res.data);
        setActiveRoom(res.data.rooms?.[0] || null);
      }
    } catch {
      setError('Chưa tải được dữ liệu bản đồ. Bạn vẫn có thể xem danh sách phòng bình thường.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMap();
  }, [selectedUni, radiusKm]);

  const centerLat = mapData?.university?.ViDo || 21.05374;
  const centerLng = mapData?.university?.KinhDo || 105.73511;

  function toSvgCoords(lat, lng, width = 800, height = 560) {
    const scale = 4500;
    return {
      x: width / 2 + (Number(lng) - centerLng) * scale,
      y: height / 2 - (Number(lat) - centerLat) * scale,
    };
  }

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead bg-[#aee6e1] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[clamp(28px,3.8vw,46px)] text-[#1b1b4d] leading-none">
            Bản đồ phòng & điểm ngập
          </h1>
          <p className="text-sm text-[#1b1b4d]/80 mt-2 max-w-[56ch]">
            Khoảng cách trên bản đồ tính theo đường thẳng từ cổng trường. Các điểm ngập là dữ liệu từng ghi nhận, không phải dự báo thời tiết hôm nay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={selectedUni} onChange={(e) => setSelectedUni(e.target.value)} className="h-10 px-3.5 rounded-full border border-[rgba(27,27,77,0.16)] bg-white font-semibold text-[#1b1b4d]">
            <option value="1">HaUI Cơ sở 1 (Nhổn)</option>
            <option value="2">HaUI Cơ sở 2 (Tây Tựu)</option>
            <option value="3">ĐH Thương mại (Mai Dịch)</option>
          </select>
          <select value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} className="h-10 px-3.5 rounded-full border border-[rgba(27,27,77,0.16)] bg-white font-semibold text-[#1b1b4d]">
            <option value="1">Bán kính 1 km</option>
            <option value="2">Bán kính 2 km</option>
            <option value="3">Bán kính 3 km</option>
            <option value="5">Bán kính 5 km</option>
          </select>
          <label className="inline-flex items-center gap-1.5 bg-white px-3.5 h-10 rounded-full border border-[rgba(27,27,77,0.14)] cursor-pointer font-semibold text-[#1b1b4d]">
            <input type="checkbox" checked={showFloodPoints} onChange={(e) => setShowFloodPoints(e.target.checked)} className="accent-[#0e3a2c]" />
            <span>Điểm từng ngập</span>
          </label>
          <label className="inline-flex items-center gap-1.5 bg-white px-3.5 h-10 rounded-full border border-[rgba(27,27,77,0.14)] cursor-pointer font-semibold text-[#1b1b4d]">
            <input type="checkbox" checked={showRooms} onChange={(e) => setShowRooms(e.target.checked)} className="accent-[#0e3a2c]" />
            <span>Phòng còn trống</span>
          </label>
        </div>
      </div>

      {error ? (
        <div className="rounded-[22px] bg-[#f2f4f1] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#1b1b4d]">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={fetchMap} className="ss-btn ss-btn-navy !min-h-[40px] !text-xs">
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
              <span className="text-sm text-[#ecfbcf]">Đang tải tọa độ bản đồ...</span>
            ) : (
              <svg viewBox="0 0 800 560" className="w-full h-full select-none">
                <rect width="800" height="560" fill="#0e3a2c" />
                <circle cx="400" cy="280" r={parseFloat(radiusKm) * 45} fill="#c4f26a" fillOpacity="0.09" stroke="#c4f26a" strokeDasharray="5 5" />

                {activeRoom && activeRoom.ViDo && activeRoom.KinhDo && (() => {
                  const p = toSvgCoords(activeRoom.ViDo, activeRoom.KinhDo);
                  return <line x1="400" y1="280" x2={p.x} y2={p.y} stroke="#c4f26a" strokeWidth="2" strokeDasharray="5 4" />;
                })()}

                {showFloodPoints && mapData?.floodPoints?.map((fp) => {
                  const pos = toSvgCoords(fp.ViDo, fp.KinhDo);
                  return (
                    <g key={fp.MaDiemNgap} transform={`translate(${pos.x}, ${pos.y})`}>
                      <circle r="10" fill={fp.MucDoNgap === 'NGHIEM_TRONG' ? '#b4232f' : '#ffe58c'} stroke="#fff" strokeWidth="2" />
                      <text x="0" y="3.5" fill={fp.MucDoNgap === 'NGHIEM_TRONG' ? '#fff' : '#1b1b4d'} fontSize="10" fontWeight="bold" textAnchor="middle">!</text>
                      <title>{`${fp.TenDiemNgap}: ${fp.MoTa || ''}`}</title>
                    </g>
                  );
                })}

                {showRooms && mapData?.rooms?.map((room) => {
                  if (!room.ViDo || !room.KinhDo) return null;
                  const pos = toSvgCoords(room.ViDo, room.KinhDo);
                  const selected = activeRoom?.MaTin === room.MaTin;
                  return (
                    <g key={room.MaTin} transform={`translate(${pos.x}, ${pos.y})`} onClick={() => setActiveRoom(room)} className="cursor-pointer">
                      <rect x="-40" y="-26" width="80" height="22" rx="11" fill={selected ? '#c4f26a' : '#ffffff'} stroke={selected ? '#1b1b4d' : '#17503e'} strokeWidth="1.5" />
                      <text x="0" y="-12" fill="#1b1b4d" fontSize="10" fontWeight="bold" textAnchor="middle">
                        {(room.GiaThue / 1000000).toFixed(1)} tr
                      </text>
                      <circle cx="0" cy="0" r="3.5" fill="#c4f26a" />
                    </g>
                  );
                })}

                <g transform="translate(400, 280)">
                  <rect x="-12" y="-12" width="24" height="24" rx="7" fill="#c4f26a" stroke="#fff" strokeWidth="2" />
                  <text x="0" y="28" fill="#ecfbcf" fontSize="10.5" fontWeight="bold" textAnchor="middle">
                    {mapData?.university?.MaVietTat || 'Trường học'}
                  </text>
                </g>
              </svg>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            {activeRoom ? (
              <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-4 space-y-3 text-xs">
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#e8ece6] flex items-center justify-center">
                  {activeRoom.thumbnail ? (
                    <img src={activeRoom.thumbnail} alt={activeRoom.TieuDe} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-slate-400 flex flex-col items-center gap-1">
                      <ImageOff className="w-6 h-6" />
                      <span>Chưa có ảnh</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0e3a2c]">Phòng #{activeRoom.MaTin}</span>
                  <strong className="font-mono text-base text-[#1b1b4d]">{formatVndPrice(activeRoom.GiaThue)}</strong>
                </div>
                <h2 className="font-bold text-sm text-[#1b1b4d]">{activeRoom.TieuDe}</h2>
                <p className="text-[#545a6b]">{activeRoom.distanceLabel}</p>

                <div className="p-3 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-1">
                  <p className="font-semibold text-[#1b1b4d]">{activeRoom.floodAssessment?.label}</p>
                  <p className="text-[#545a6b]">{activeRoom.floodAssessment?.message}</p>
                </div>

                <Link
                  to={`/rooms/${activeRoom.MaTin}`}
                  className="w-full py-2.5 rounded-xl bg-[#1b1b4d] hover:bg-[#2a2a66] text-white font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Xem chi tiết phòng</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-6 text-center text-xs text-[#6b7182]">
                Chọn một phòng trên bản đồ để xem khoảng cách đường thẳng và thông tin điểm ngập gần khu vực.
              </div>
            )}

            <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-4 space-y-2.5 text-xs">
              <h3 className="font-bold text-[#1b1b4d] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Điểm từng ghi nhận ngập gần khu vực</span>
              </h3>
              {(mapData?.floodPoints || []).length === 0 ? (
                <p className="text-[#6b7182]">Chưa có thông tin điểm ngập trong dữ liệu.</p>
              ) : (
                mapData.floodPoints.map((fp) => (
                  <div key={fp.MaDiemNgap} className="p-2.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-0.5">
                    <p className="font-semibold text-[#1b1b4d]">{fp.TenDiemNgap}</p>
                    <p className="text-[#545a6b]">{fp.MoTa}</p>
                    <p className="text-[11px] text-[#6b7182]">Nguồn: {fp.NguonDuLieu || 'Chưa rõ'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
