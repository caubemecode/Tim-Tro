import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Maximize2,
  Heart,
  GitCompare,
  ImageOff,
  Tag,
  Check,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export function formatVndPrice(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return 'Chưa rõ';
  return `${Math.round(Number(amount)).toLocaleString('vi-VN')} đ`;
}

// Thẻ tóm tắt thông tin phòng trọ
export default function RoomCard({ room, onAddToCompare, isInCompare = false, onSaveChange }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const id = room.MaTin;

  const [imgBroken, setImgBroken] = useState(false);
  const [saved, setSaved] = useState(Boolean(room.isSaved));
  const [saving, setSaving] = useState(false);

  const hasPhoto = Boolean(room.thumbnail) && !imgBroken;
  const distInfo = room.distanceToTargetUniversity;
  const bestVoucher = room.bestVoucher || null;
  const voucherBadgeText = bestVoucher
    ? Number(bestVoucher.discountAmount) > 0
      ? `Giảm ${Math.round(Number(bestVoucher.discountAmount) / 1000).toLocaleString('vi-VN')}k tháng đầu`
      : (bestVoucher.badgeText || '').replace(/\s*tiền thuê$/i, '')
    : null;
  const costTotals = room.costCalculation?.totals;
  const hasMissingFees = Boolean(room.costCalculation?.hasMissingFees);

  const handleSaveToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate(`/login?next=${encodeURIComponent(`/rooms/${id}`)}`);
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const res = await api.post(`/rooms/${id}/favorite`);
      if (res.data.success) {
        setSaved(res.data.saved);
        if (onSaveChange) onSaveChange(id, res.data.saved);
      }
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToCompare) {
      onAddToCompare(room);
    } else {
      navigate(`/compare?ids=${id}`);
    }
  };

  return (
    <article className="group ss-card p-2.5 flex flex-col">
      <div className="relative aspect-[16/11] rounded-[16px] bg-white overflow-hidden">
        <Link to={`/rooms/${id}`} className="block w-full h-full">
          {hasPhoto ? (
            <img
              src={room.thumbnail}
              alt={room.TieuDe}
              decoding="async"
              onError={() => setImgBroken(true)}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#6b766f] bg-white">
              <ImageOff className="w-7 h-7" />
              <span className="text-xs font-medium">Chưa có ảnh</span>
            </div>
          )}
        </Link>

        {bestVoucher && (
          <div className="absolute top-2.5 left-2.5 pointer-events-none max-w-[calc(100%-58px)]" title={bestVoucher.badgeText}>
            <span className="ss-pill shadow-sm truncate max-w-full">
              <Tag className="w-3 h-3 shrink-0" />
              <span className="truncate">{voucherBadgeText}</span>
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveToggle}
          disabled={saving}
          aria-label={saved ? 'Bỏ lưu phòng' : 'Lưu phòng'}
          aria-pressed={saved}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center border shadow-sm transition-colors ${
            saved
              ? 'bg-[#0e3a2c] text-[#c4f26a] border-[#0e3a2c]'
              : 'bg-white/95 text-[#14201b] border-[rgba(20,32,27,0.12)] hover:border-[#14201b]'
          }`}
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
        </button>

        {distInfo?.distanceKm !== null && distInfo?.distanceKm !== undefined && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 pointer-events-none flex">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-[#14201b]/85 text-white leading-snug">
              <MapPin className="w-3 h-3 text-[#c4f26a] shrink-0" />
              <span>{String(distInfo.distanceLabel || '').replace(/_/g, ' ')}</span>
            </span>
          </div>
        )}
      </div>

      <div className="px-2 pt-3.5 pb-1.5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6b766f]">
            <span className="truncate font-medium text-[#4a5650]">
              {room.TenKhuVuc || 'Khu vực trường'}
              {room.TinhThanh ? ` · ${room.TinhThanh}` : ''}
            </span>
            {room.DienTich && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#14201b] shrink-0 tabular-nums">
                <Maximize2 className="w-3 h-3 text-[#6b766f]" />
                {room.DienTich} m²
              </span>
            )}
          </div>

          <h3 className="font-sans text-[15px] font-semibold text-[#14201b] leading-snug line-clamp-2 ">
            <Link to={`/rooms/${id}`} className="focus:outline-none">
              {room.TieuDe}
            </Link>
          </h3>

          <p className="text-xs text-[#4a5650] truncate">{room.DiaChiChiTiet}</p>
        </div>

        <div className="pt-2.5 border-t border-[rgba(20,32,27,0.09)] space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#4a5650]">
            <span>{hasMissingFees ? 'Ước tính (chưa đủ phí):' : 'Ước tính cả tháng (1 người):'}</span>
            <strong className="font-semibold text-[#14201b] tabular-nums">
              {costTotals ? `~${formatVndPrice(costTotals.monthlyTotal)}` : 'Xem chi tiết'}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div>
              <p className="font-display text-[19px] font-bold text-[#14201b] tabular-nums leading-none tracking-[-0.01em]">
                {formatVndPrice(room.GiaThue)}
                <span className="text-[11.5px] font-normal text-[#6b766f]">/tháng</span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleCompareClick}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors ${
                isInCompare
                  ? 'bg-[#0e3a2c] text-white border-[#0e3a2c]'
                  : 'bg-white text-[#14201b] border-[#14201b] hover:bg-[#0e3a2c] hover:text-white'
              }`}
            >
              {isInCompare ? <Check className="w-3.5 h-3.5" /> : <GitCompare className="w-3.5 h-3.5" />}
              <span>{isInCompare ? 'Đã chọn' : 'So sánh'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
