import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Maximize2,
  Users,
  ShieldCheck,
  AlertTriangle,
  GitCompare,
  ArrowUpRight,
} from 'lucide-react';
import {
  estimateMonthlyCost,
  formatMillion,
  resolveRoomPhoto,
} from '../../data/fallbackData';

export default function RoomCard({ room, index = 0, onAddToCompare }) {
  const id = room.MaTin || room.PhongTroId;
  const photo = resolveRoomPhoto(room, index);
  const cost = estimateMonthlyCost(room, 1);

  const rawDist =
    room.distanceToTargetUniversity?.distanceKm ?? room.KhoangCachKm;
  const distanceText =
    rawDist != null
      ? `${String(Number(rawDist).toFixed(2)).replace(/\.?0+$/, '').replace('.', ',')} km`
      : 'Gần trường';

  const campusName =
    room.distanceToTargetUniversity?.universityName ||
    room.TruongGanNhat ||
    'HaUI CS1';

  const floodStatus = room.MucDoNgap || 'An toàn';
  const isSafeFlood = floodStatus === 'An toàn' || floodStatus === 'Thấp';

  const amenities = Array.isArray(room.TienIch)
    ? room.TienIch.slice(0, 3)
    : ['Công tơ riêng', 'Nóng lạnh', 'An ninh'];

  return (
    <article className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden ss-card-shadow hover:border-blue-300 hover:shadow-md transition-all flex flex-col">
      {/* Image Header */}
      <Link to={`/rooms/${id}`} className="relative block aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={photo.src}
          srcSet={photo.srcSet}
          sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
          width={photo.width}
          height={photo.height}
          alt={photo.alt || room.TieuDe}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-600 text-white shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
            Đã duyệt
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold shadow-sm ${
              isSafeFlood
                ? 'bg-white/95 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50/95 text-amber-800 border border-amber-200'
            }`}
          >
            {!isSafeFlood && <AlertTriangle className="w-3 h-3 text-amber-600" />}
            {isSafeFlood ? 'Đường ít ngập' : 'Lưu ý mưa lớn'}
          </span>
        </div>

        {/* Bottom distance chip */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900/80 text-white backdrop-blur-sm">
            <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            Cách {campusName} {distanceText}
          </span>
          {room.LoaiPhong && (
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-white/90 text-slate-800">
              {room.LoaiPhong}
            </span>
          )}
        </div>
      </Link>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Price + Area row */}
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-lg font-bold text-[#006ce4] font-mono">
                {formatMillion(room.GiaThueThang)}
              </span>
              <span className="text-xs text-slate-500">/tháng</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-slate-600 font-medium">
              {room.DienTich && (
                <span className="inline-flex items-center gap-1">
                  <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
                  {room.DienTich} m²
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                {room.SoNguoiToiDa || 2} người
              </span>
            </div>
          </div>

          {/* Title */}
          <h3 className="text-[16px] font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#006ce4] transition-colors">
            <Link to={`/rooms/${id}`}>{room.TieuDe}</Link>
          </h3>

          {/* Location */}
          <p className="text-xs text-slate-500 truncate">
            {room.DiaChiChiTiet || room.TenKhuVuc || 'Bắc Từ Liêm, Hà Nội'}
          </p>

          {/* Amenity chips */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {amenities.map((item) => (
              <span
                key={item}
                className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Agoda-style Transparent Total Cost Box + Actions */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
          <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              {room.TronGoi ? 'Trọn gói điện nước:' : 'Tổng thực trả dự kiến:'}
            </span>
            <strong className="font-semibold text-slate-900 font-mono">
              ~{formatMillion(cost.total)}/tháng
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/rooms/${id}`}
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#006ce4] hover:bg-[#0057b8] text-white text-xs font-semibold transition-colors"
            >
              Xem chi tiết
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            {onAddToCompare ? (
              <button
                type="button"
                onClick={() => onAddToCompare(room)}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-200 hover:border-[#006ce4] hover:text-[#006ce4] text-slate-700 text-xs font-semibold bg-white transition-colors"
              >
                <GitCompare className="w-3.5 h-3.5" />
                So sánh
              </button>
            ) : (
              <Link
                to={`/compare?ids=${id}`}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-200 hover:border-[#006ce4] hover:text-[#006ce4] text-slate-700 text-xs font-semibold bg-white transition-colors"
              >
                <GitCompare className="w-3.5 h-3.5" />
                So sánh
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
