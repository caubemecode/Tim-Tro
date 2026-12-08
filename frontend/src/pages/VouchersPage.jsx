import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Tag,
  MapPin,
  Copy,
  Check,
  Search,
  Clock,
  Building2,
  ArrowRight,
  X,
  FileText,
  ImageOff,
} from 'lucide-react';
import api from '../services/api';
import { formatVndPrice } from '../components/rooms/RoomCard';

const REGION_OPTIONS = [
  { id: '', label: 'Cả 3 miền' },
  { id: 'BAC', label: 'Miền Bắc' },
  { id: 'TRUNG', label: 'Miền Trung' },
  { id: 'NAM', label: 'Miền Nam' },
];

function formatShortDiscountStub(vc) {
  if (vc.loaiGiam === 'PHAN_TRAM') {
    return {
      big: `-${vc.giaTriGiam}%`,
      sub: vc.giamToiDa ? `Tối đa ${Math.round(vc.giamToiDa / 1000)}K` : 'Tiền phòng tháng đầu',
    };
  }
  const val = Number(vc.giaTriGiam || 0);
  if (val >= 1000000 && val % 1000000 === 0) {
    return { big: `-${val / 1000000}Tr`, sub: 'Tháng đầu tiên' };
  }
  return { big: `-${Math.round(val / 1000)}K`, sub: 'Tháng đầu tiên' };
}

export function VoucherCatalogSection({ embedded = false }) {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [regionFilter, setRegionFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [activeVoucherModal, setActiveVoucherModal] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get('/vouchers/public')
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setVouchers(res.data.vouchers || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allAreas = useMemo(() => {
    const map = new Map();
    for (const v of vouchers) {
      for (const a of v.areas || []) {
        if (regionFilter && a.mien !== regionFilter) continue;
        if (!map.has(a.maKhuVuc)) map.set(a.maKhuVuc, a);
      }
    }
    return Array.from(map.values());
  }, [vouchers, regionFilter]);

  const filteredVouchers = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (typeFilter && v.loaiGiam !== typeFilter) return false;
      if (regionFilter && !(v.areas || []).some((a) => a.mien === regionFilter)) return false;
      if (areaFilter && !(v.areas || []).some((a) => String(a.maKhuVuc) === String(areaFilter))) return false;
      if (q) {
        const matchCode = String(v.maCode || '').toLowerCase().includes(q);
        const matchTitle = String(v.tenUuDai || '').toLowerCase().includes(q);
        const matchArea = (v.areas || []).some(
          (a) =>
            String(a.tenKhuVuc || '').toLowerCase().includes(q) ||
            String(a.tinhThanh || '').toLowerCase().includes(q) ||
            String(a.quanHuyen || '').toLowerCase().includes(q)
        );
        const matchRoom = (v.rooms || []).some((r) => String(r.tieuDe || '').toLowerCase().includes(q));
        if (!matchCode && !matchTitle && !matchArea && !matchRoom) return false;
      }
      return true;
    });
  }, [vouchers, regionFilter, areaFilter, typeFilter, keyword]);

  const handleCopyCode = (code) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? '' : prev));
    }, 2500);
  };

  return (
    <div className="space-y-5">
      {/* Thanh lọc gọn */}
      <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {REGION_OPTIONS.map((opt) => (
              <button
                key={opt.id || 'all'}
                type="button"
                onClick={() => {
                  setRegionFilter(opt.id);
                  setAreaFilter('');
                }}
                className={`h-9 px-4 rounded-full text-[13px] font-semibold leading-none whitespace-nowrap transition-colors ${
                  regionFilter === opt.id
                    ? 'bg-[#0e3a2c] text-white'
                    : 'bg-[#f4f2ec] text-[#14201b] hover:bg-[#e5e1d6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {embedded && (
            <span className="text-xs font-medium text-[#6b766f]">
              Bấm “Chi tiết & Thể lệ” để xem danh sách nhà trọ áp dụng
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6b766f] absolute left-3.5 top-3" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm mã giảm giá, tên trọ, khu vực..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[rgba(20,32,27,0.16)] bg-white text-xs sm:text-sm"
            />
          </div>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.16)] bg-white text-xs sm:text-sm"
          >
            <option value="">Tất cả khu vực ({allAreas.length})</option>
            {allAreas.map((a) => (
              <option key={a.maKhuVuc} value={a.maKhuVuc}>
                {a.tenKhuVuc} · {a.tinhThanh}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.16)] bg-white text-xs sm:text-sm"
          >
            <option value="">Tất cả loại giảm (% & tiền mặt)</option>
            <option value="PHAN_TRAM">Giảm theo phần trăm (%)</option>
            <option value="SO_TIEN">Giảm tiền mặt trực tiếp</option>
          </select>
        </div>
      </div>

      {/* Lưới thẻ mã giảm giá dạng vé gọn đẹp */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="h-36 rounded-2xl bg-slate-200" />
          <div className="h-36 rounded-2xl bg-slate-200" />
        </div>
      ) : filteredVouchers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#14201b]">
            Không có mã giảm giá nào khớp bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setRegionFilter('');
              setAreaFilter('');
              setTypeFilter('');
              setKeyword('');
            }}
            className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold"
          >
            Xem lại tất cả mã
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredVouchers.map((vc) => {
            const stub = formatShortDiscountStub(vc);
            const areaSummary =
              (vc.areas || []).length > 0
                ? vc.areas
                    .slice(0, 2)
                    .map((a) => `${a.tenKhuVuc} (${a.tinhThanh})`)
                    .join(', ') + (vc.areas.length > 2 ? ` +${vc.areas.length - 2} khu vực` : '')
                : 'Nhiều khu vực';

            return (
              <article
                key={vc.maUuDai}
                className="bg-white rounded-2xl border border-[rgba(20,32,27,0.12)] hover:border-[#0e3a2c] transition-all shadow-sm overflow-hidden flex items-stretch"
              >
                {/* Cuống vé bên trái */}
                <div className="w-28 sm:w-32 shrink-0 bg-[#0e3a2c] text-white px-3 py-4 flex flex-col items-center justify-center text-center border-r border-dashed border-white/30">
                  <span className="font-display font-bold text-2xl sm:text-[26px] text-[#c4f26a] leading-none tracking-tight">
                    {stub.big}
                  </span>
                  <span className="text-[11px] text-white/85 font-medium mt-1.5 leading-tight">
                    {stub.sub}
                  </span>
                </div>

                {/* Nội dung vé bên phải */}
                <div className="flex-1 min-w-0 p-4 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] font-mono font-bold text-xs text-[#0e3a2c] tracking-wide">
                          {vc.maCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(vc.maCode)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[rgba(20,32,27,0.14)] text-[11px] font-semibold text-[#14201b] hover:bg-[#f4f2ec] whitespace-nowrap"
                        >
                          {copiedCode === vc.maCode ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-700" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Sao chép
                            </>
                          )}
                        </button>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                          vc.remainingSlots > 0
                            ? 'bg-[#f4f2ec] text-[#14201b]'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {vc.remainingSlots > 0
                          ? `Còn lại: ${vc.remainingSlots}/${vc.tongSoSuat}`
                          : `Đã hết (${vc.tongSoSuat})`}
                      </span>
                    </div>

                    <h3 className="font-sans font-bold text-[14.5px] sm:text-[15px] text-[#14201b] leading-snug line-clamp-2">
                      {vc.tenUuDai}
                    </h3>

                    <p className="text-xs text-[#6b766f] truncate flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0e3a2c] shrink-0" />
                      <span className="truncate">{areaSummary}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[11.5px] text-[#6b766f]">
                      HSD: <strong className="text-[#14201b]">{vc.ketThucLuc ? new Date(vc.ketThucLuc).toLocaleDateString('vi-VN') : 'Đang mở'}</strong>
                    </span>

                    <button
                      type="button"
                      onClick={() => setActiveVoucherModal(vc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eef8d9] hover:bg-[#c4f26a] text-[#0e3a2c] font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Chi tiết & Thể lệ ({(vc.rooms || []).length} trọ)</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Hộp thoại Chi tiết, Thể lệ & Danh sách nhà trọ áp dụng */}
      {activeVoucherModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết & Thể lệ mã ${activeVoucherModal.maCode}`}
          className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
          onClick={() => setActiveVoucherModal(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[rgba(20,32,27,0.14)] shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Đầu hộp thoại */}
            <div className="px-5 py-4 bg-[#0e3a2c] text-white flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-[#c4f26a] text-[#0e3a2c] font-mono font-bold text-xs tracking-wide">
                    {activeVoucherModal.maCode}
                  </span>
                  <span className="text-xs text-white/85 font-medium">
                    {activeVoucherModal.discountLabel} · Còn lại {activeVoucherModal.remainingSlots}/{activeVoucherModal.tongSoSuat}
                  </span>
                </div>
                <h2 className="font-sans font-bold text-base sm:text-lg leading-snug">
                  {activeVoucherModal.tenUuDai}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveVoucherModal(null)}
                aria-label="Đóng hộp thoại"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Thân hộp thoại cuộn được */}
            <div className="p-5 overflow-y-auto space-y-5 text-xs sm:text-sm">
              {/* Khối Thể lệ */}
              <div className="p-4 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-2">
                <h3 className="font-bold text-[#14201b] text-sm flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#0e3a2c]" />
                  <span>Thể lệ & Điều kiện sử dụng</span>
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#33403a] list-disc pl-4 leading-relaxed">
                  <li>
                    <strong>Mức ưu đãi:</strong> {activeVoucherModal.discountLabel}, trừ trực tiếp vào tiền thuê phòng tháng đầu tiên khi ký hợp đồng.
                  </li>
                  <li>
                    <strong>Điều kiện áp dụng:</strong>{' '}
                    {activeVoucherModal.moTaDieuKien ||
                      'Áp dụng cho khách thuê mới đặt lịch xem trực tiếp và ký hợp đồng tại các nhà trọ trong danh sách bên dưới. Không trừ vào tiền điện, nước hay tiền đặt cọc.'}
                  </li>
                  <li>
                    <strong>Đơn vị tài trợ:</strong> {activeVoucherModal.benTaiTroLabel} · Hạn dùng đến{' '}
                    <strong>
                      {activeVoucherModal.ketThucLuc
                        ? new Date(activeVoucherModal.ketThucLuc).toLocaleDateString('vi-VN')
                        : 'khi hết số lượng'}
                    </strong>
                    .
                  </li>
                  <li>
                    <Clock className="w-3.5 h-3.5 inline mr-1 text-[#0e3a2c]" />
                    Sau khi bấm nhận mã tại trang phòng, mã được giữ trong <strong>{activeVoucherModal.thoiGianGiuGio} giờ</strong> để bạn qua xem phòng và chốt với chủ nhà.
                  </li>
                </ul>

                {(activeVoucherModal.areas || []).length > 0 && (
                  <div className="pt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold text-[#14201b]">Khu vực áp dụng:</span>
                    {activeVoucherModal.areas.map((a) => (
                      <Link
                        key={a.maKhuVuc}
                        to={`/rooms?areaId=${a.maKhuVuc}&hasVoucher=1`}
                        onClick={() => setActiveVoucherModal(null)}
                        className="px-2.5 py-0.5 rounded-full bg-white border border-[rgba(20,32,27,0.15)] text-[#14201b] hover:border-[#0e3a2c] font-medium"
                      >
                        {a.tenKhuVuc} ({a.tinhThanh})
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Khối Danh sách nhà trọ áp dụng */}
              <div className="space-y-3">
                <h3 className="font-bold text-[#14201b] text-sm flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#0e3a2c]" />
                  <span>
                    Danh sách nhà trọ áp dụng mã {activeVoucherModal.maCode} ({(activeVoucherModal.rooms || []).length} nhà trọ)
                  </span>
                </h3>

                {(activeVoucherModal.rooms || []).length === 0 ? (
                  <p className="text-xs text-[#6b766f] py-4 text-center">
                    Các nhà trọ áp dụng mã này hiện đã cho thuê hết phòng trống.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeVoucherModal.rooms.map((r) => (
                      <Link
                        key={r.maTin}
                        to={`/rooms/${r.maTin}`}
                        onClick={() => setActiveVoucherModal(null)}
                        className="group rounded-xl border border-[rgba(20,32,27,0.12)] hover:border-[#0e3a2c] bg-[#faf9f5] hover:bg-white p-3 flex gap-3 transition-all"
                      >
                        <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#ebe8df] shrink-0 flex items-center justify-center">
                          {r.thumbnail ? (
                            <img src={r.thumbnail} alt={r.tieuDe} className="w-full h-full object-cover" />
                          ) : (
                            <ImageOff className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <p className="font-bold text-[#14201b] group-hover:text-[#0e3a2c] line-clamp-2 leading-snug">
                            #{r.maTin} · {r.tieuDe}
                          </p>
                          <p className="text-[11px] text-[#6b766f] truncate">
                            {r.tenKhuVuc} · {r.tinhThanh} ({r.dienTich} m²)
                          </p>
                          <div className="pt-0.5 flex flex-wrap items-baseline gap-1.5">
                            <span className="line-through text-[11px] text-[#6b766f] font-mono">
                              {formatVndPrice(r.giaThue)}
                            </span>
                            <strong className="font-mono text-xs text-[#0e3a2c]">
                              Tháng đầu còn {formatVndPrice(r.firstMonthRentAfterDiscount)}
                            </strong>
                          </div>
                          <span className="inline-block text-[11px] font-semibold text-[#0e3a2c] group-hover:underline">
                            Xem phòng & Dùng mã →
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Chân hộp thoại */}
            <div className="px-5 py-3 border-t border-slate-200 bg-[#faf9f5] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleCopyCode(activeVoucherModal.maCode)}
                className="h-9 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs font-semibold text-[#14201b] inline-flex items-center gap-1.5"
              >
                {copiedCode === activeVoucherModal.maCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" /> Đã sao chép mã {activeVoucherModal.maCode}
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Sao chép mã {activeVoucherModal.maCode}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveVoucherModal(null)}
                className="h-9 px-4 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VouchersPage() {
  return (
    <div className="ss-wrap py-6 sm:py-8 space-y-6">
      <div className="ss-phead flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef8d9] text-[#0e3a2c] text-xs font-semibold border border-[rgba(14,58,44,0.18)]">
            <Tag className="w-3.5 h-3.5" /> Ưu đãi trừ thẳng tiền phòng tháng đầu
          </span>
          <h1 className="font-display font-bold text-[clamp(26px,3.6vw,40px)] text-[#14201b] leading-[1.12] tracking-[-0.02em]">
            Mã giảm giá tiền thuê tháng đầu
          </h1>
          <p className="text-sm text-[#4a5650] max-w-2xl leading-relaxed">
            Chọn mã phù hợp theo miền hoặc khu vực, bấm <strong>Chi tiết & Thể lệ</strong> để xem điều kiện và toàn bộ danh sách nhà trọ đang áp dụng.
          </p>
        </div>

        <Link
          to="/profile?tab=vouchers"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[rgba(20,32,27,0.16)] bg-white hover:bg-[#f4f2ec] text-xs sm:text-sm font-semibold text-[#14201b] self-start lg:self-auto whitespace-nowrap"
        >
          <span>Mã tôi đã lưu</span>
          <ArrowRight className="w-4 h-4 text-[#0e3a2c]" />
        </Link>
      </div>

      <VoucherCatalogSection />
    </div>
  );
}
