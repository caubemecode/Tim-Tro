import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  MapPin, AlertTriangle, Building2, Compass, Layers, 
  ShieldCheck, Eye, ArrowRight, Info
} from 'lucide-react';
import api from '../services/api';

export default function MapPage() {
  const [mapData, setMapData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedUni, setSelectedUni] = useState('1'); // HaUI CS1
  const [radiusKm, setRadiusKm] = useState('5');
  const [activeRoom, setActiveRoom] = useState(null);
  const [showFloodPoints, setShowFloodPoints] = useState(true);
  const [showRooms, setShowRooms] = useState(true);

  useEffect(() => {
    async function fetchMap() {
      setLoading(true);
      try {
        const res = await api.get(`/maps/map-data?universityId=${selectedUni}&radiusKm=${radiusKm}`);
        if (res.data.success) {
          setMapData(res.data);
          if (res.data.rooms?.length > 0) setActiveRoom(res.data.rooms[0]);
        }
      } catch (err) {
        console.error('Map data error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchMap();
  }, [selectedUni, radiusKm]);

  // Transform GPS (lat, lng) to SVG container coordinates (Hanoi HaUI area centered around ~21.053, 105.735)
  const centerLat = mapData?.university?.ViDo || 21.05374;
  const centerLng = mapData?.university?.KinhDo || 105.73511;

  function toSvgCoords(lat, lng, width = 800, height = 600) {
    // 0.01 deg lat ~ 1.11 km, 0.01 deg lng ~ 1.05 km
    const scale = 4500; // pixels per degree
    const x = width / 2 + (lng - centerLng) * scale;
    const y = height / 2 - (lat - centerLat) * scale;
    return { x, y };
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Title & Controls */}
      <div className="flex flex-col md:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <MapPin className="w-6 h-6 text-brand-600" />
            <span>Bản đồ phòng trọ & Cảnh báo ngập lụt</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Trực quan hóa vị trí phòng trọ, cổng trường và các điểm ngập cục bộ quanh khu vực Đại học Công nghiệp Hà Nội
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <select
              value={selectedUni}
              onChange={(e) => setSelectedUni(e.target.value)}
              className="bg-white border border-slate-200 text-xs font-semibold rounded-xl px-3 py-2 text-slate-800 outline-none"
            >
              <option value="1">HaUI Cơ sở 1 (Nhổn)</option>
              <option value="2">HaUI Cơ sở 2 (Tây Tựu)</option>
              <option value="3">ĐH Thương mại (Mai Dịch)</option>
            </select>
          </div>

          <div>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="bg-white border border-slate-200 text-xs font-semibold rounded-xl px-3 py-2 text-slate-800 outline-none"
            >
              <option value="1">Bán kính 1 km</option>
              <option value="2">Bán kính 2 km</option>
              <option value="3">Bán kính 3 km</option>
              <option value="5">Bán kính 5 km</option>
            </select>
          </div>

          {/* Toggle Layers */}
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={showFloodPoints}
                onChange={(e) => setShowFloodPoints(e.target.checked)}
                className="rounded border-slate-300 text-amber-500"
              />
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
                Điểm ngập
              </span>
            </label>
            <span className="text-slate-300">|</span>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={showRooms}
                onChange={(e) => setShowRooms(e.target.checked)}
                className="rounded border-slate-300 text-brand-600"
              />
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-brand-600 inline-block"></span>
                Phòng trọ
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* MAP CANVAS & SIDE PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* INTERACTIVE VECTOR MAP CONTAINER */}
        <div className="lg:col-span-8 bg-slate-900 rounded-3xl border border-slate-800 shadow-xl overflow-hidden relative min-h-[560px] flex items-center justify-center">
          
          {loading ? (
            <div className="text-white text-sm animate-pulse flex items-center gap-2">
              <Compass className="w-5 h-5 animate-spin text-brand-400" />
              <span>Đang định vị dữ liệu bản đồ...</span>
            </div>
          ) : (
            <svg viewBox="0 0 800 600" className="w-full h-full select-none">
              
              {/* Background grid */}
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.8" />
                </pattern>
                {/* Glow filter */}
                <filter id="glow">
                  <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                  <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                  </feMerge>
                </filter>
              </defs>
              <rect width="800" height="600" fill="#0f172a" />
              <rect width="800" height="600" fill="url(#grid)" />

              {/* Radius ring from university */}
              <circle
                cx="400"
                cy="300"
                r={parseFloat(radiusKm) * 45}
                fill="#0284c7"
                fillOpacity="0.04"
                stroke="#0284c7"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Major Roads representation (Highway 32, Nhổn - Cầu Diễn) */}
              <path
                d="M 50 480 Q 400 300 750 120"
                fill="none"
                stroke="#334155"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <text x="560" y="200" fill="#64748b" fontSize="10" transform="rotate(-23 560 200)">
                Quốc Lộ 32 (Đường Cầu Diễn - Tuyến Metro Nhổn)
              </text>

              {/* Connect line from active room to university */}
              {activeRoom && (
                (() => {
                  const p = toSvgCoords(activeRoom.ViDo, activeRoom.KinhDo);
                  return (
                    <line
                      x1="400"
                      y1="300"
                      x2={p.x}
                      y2={p.y}
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                      className="animate-pulse"
                    />
                  );
                })()
              )}

              {/* FLOOD POINTS MARKERS */}
              {showFloodPoints && mapData?.floodPoints?.map(fp => {
                const pos = toSvgCoords(fp.ViDo, fp.KinhDo);
                const isSevere = fp.MucDoNgap === 'NGHIEM_TRONG';
                return (
                  <g key={fp.MaDiemNgap} transform={`translate(${pos.x}, ${pos.y})`} className="cursor-pointer">
                    <circle r="16" fill={isSevere ? '#ef4444' : '#f59e0b'} fillOpacity="0.25" className="animate-ping" />
                    <circle r="10" fill={isSevere ? '#ef4444' : '#f59e0b'} stroke="#ffffff" strokeWidth="2" />
                    <text x="0" y="3.5" fill="#ffffff" fontSize="9" fontWeight="bold" textAnchor="middle">!</text>
                    <title>{`${fp.TenDiemNgap} (${fp.MucDoNgap}): ${fp.MoTa}`}</title>
                  </g>
                );
              })}

              {/* ROOM MARKERS */}
              {showRooms && mapData?.rooms?.map(room => {
                const pos = toSvgCoords(room.ViDo, room.KinhDo);
                const isSelected = activeRoom?.MaTin === room.MaTin;
                return (
                  <g
                    key={room.MaTin}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setActiveRoom(room)}
                    className="cursor-pointer group"
                  >
                    {/* Price Bubble Pill */}
                    <rect
                      x="-38"
                      y="-28"
                      width="76"
                      height="24"
                      rx="12"
                      fill={isSelected ? '#0284c7' : '#ffffff'}
                      stroke={isSelected ? '#38bdf8' : '#cbd5e1'}
                      strokeWidth={isSelected ? '2.5' : '1.5'}
                      filter="url(#glow)"
                    />
                    <text
                      x="0"
                      y="-13"
                      fill={isSelected ? '#ffffff' : '#0f172a'}
                      fontSize="10"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {(room.GiaThue / 1000000).toFixed(1)} tr/th
                    </text>
                    {/* Pin pointer anchor */}
                    <circle cx="0" cy="0" r="4" fill={isSelected ? '#38bdf8' : '#0284c7'} />
                  </g>
                );
              })}

              {/* UNIVERSITY CENTER MARKER (HaUI) */}
              <g transform="translate(400, 300)">
                <circle r="22" fill="#0284c7" fillOpacity="0.3" className="animate-pulse" />
                <rect x="-14" y="-14" width="28" height="28" rx="8" fill="#0284c7" stroke="#ffffff" strokeWidth="2.5" />
                <circle cx="0" cy="0" r="5" fill="#ffffff" />
                <rect x="-70" y="20" width="140" height="20" rx="6" fill="#0284c7" fillOpacity="0.95" />
                <text x="0" y="34" fill="#ffffff" fontSize="9" fontWeight="bold" textAnchor="middle">
                  {mapData?.university?.TenTruong || 'HaUI (Trụ sở chính)'}
                </text>
              </g>

            </svg>
          )}

          {/* Map Overlay Controls / Legend */}
          <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md p-3 rounded-2xl border border-slate-700/80 text-[11px] text-slate-300 space-y-1.5 shadow-lg">
            <span className="font-bold text-white block mb-1">Chú giải bản đồ:</span>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-brand-500 border border-white"></span>
              <span>Cổng trường ĐH (Tâm bán kính)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-white border border-slate-300"></span>
              <span>Phòng trọ (Kèm giá thuê)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500"></span>
              <span>Điểm ngập vừa / cục bộ</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-500"></span>
              <span>Điểm ngập sâu khi mưa to</span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: SELECTED ROOM DETAILS & FLOOD ROUTE ANALYSIS */}
        <div className="lg:col-span-4 space-y-4">
          {activeRoom ? (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 animate-fade-in">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100">
                <img
                  src={activeRoom.thumbnail}
                  alt={activeRoom.TieuDe}
                  className="w-full h-full object-cover"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded">
                    Phòng #{activeRoom.MaTin} - {activeRoom.TenLoaiPhong}
                  </span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {activeRoom.GiaThue.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm line-clamp-2">
                  {activeRoom.TieuDe}
                </h3>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{activeRoom.DiaChiChiTiet}</span>
                </p>
              </div>

              {/* Distance and Travel */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Khoảng cách tới HaUI:</span>
                  <span className="font-bold text-slate-800">{activeRoom.distanceKm} km</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Thời gian đi xe máy:</span>
                  <span className="font-bold text-brand-700">~{activeRoom.travelTime.motorbikeMinutes} phút</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Thời gian đi bộ:</span>
                  <span className="font-bold text-slate-700">~{activeRoom.travelTime.walkingMinutes} phút</span>
                </div>
              </div>

              {/* Flood Risk Warning on Route */}
              <div className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                activeRoom.floodAssessment.riskLevel === 'AN_TOAN'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <div className="flex items-center gap-1.5 font-bold">
                  {activeRoom.floodAssessment.riskLevel === 'AN_TOAN' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Tuyến đường an toàn:</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Cảnh báo điểm trũng trên tuyến:</span>
                    </>
                  )}
                </div>
                <p className="leading-relaxed">
                  {activeRoom.floodAssessment.message}
                </p>
              </div>

              <Link
                to={`/rooms/${activeRoom.MaTin}`}
                className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs text-center flex items-center justify-center gap-2 shadow-md transition"
              >
                <span>Xem chi tiết phòng & Đặt lịch</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-500 text-xs">
              <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <span>Bấm vào một điểm phòng trọ trên bản đồ để xem chi tiết tuyến đường và phân tích ngập.</span>
            </div>
          )}

          {/* Quick List of Verified Flood Hotspots */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Điểm nóng ngập lụt quanh HaUI</span>
            </h4>
            <div className="space-y-2 text-xs">
              {mapData?.floodPoints?.map(fp => (
                <div key={fp.MaDiemNgap} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-800">{fp.TenDiemNgap}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      fp.MucDoNgap === 'NGHIEM_TRONG' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {fp.MucDoNgap}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] leading-tight">{fp.MoTa}</p>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
