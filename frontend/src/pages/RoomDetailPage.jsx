import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  ShieldCheck,
  Heart,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Phone,
  Calculator,
  ArrowLeft,
  Tag,
  MessageSquare,
  ImageOff,
  RefreshCw,
  Star,
  Clock,
  Flag,
  Building2,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

const APPT_STATUS_TEXT = {
  CHO_XAC_NHAN: 'Đang chờ chủ trọ',
  DA_XAC_NHAN: 'Đã xác nhận lịch',
  DE_XUAT_GIO_KHAC: 'Chủ trọ hẹn giờ khác',
  DA_HOAN_THANH: 'Đã xem phòng',
  DA_HUY: 'Đã hủy',
  TU_CHOI: 'Chủ trọ từ chối',
};

const LISTING_STATUS_TEXT = {
  DA_DUYET: 'Đang hiển thị công khai',
  CHO_DUYET: 'Đang chờ quản trị viên duyệt',
  BI_TU_CHOI: 'Chưa được duyệt',
  VI_PHAM: 'Đã ẩn do vi phạm',
  TAM_AN: 'Đang tạm ẩn',
  NHAP: 'Bản nháp',
};

// Chi tiết phòng trọ, tính chi phí, giữ mã ưu đãi và đặt lịch xem
export default function RoomDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, isAdmin } = useAuth();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [brokenPhotos, setBrokenPhotos] = useState({});

  const [occupants, setOccupants] = useState(1);
  const [vehicles, setVehicles] = useState(1);
  const [estKwh, setEstKwh] = useState(100);
  const [estM3, setEstM3] = useState(2.5);
  const [costCalc, setCostCalc] = useState(null);
  const [costLoading, setCostLoading] = useState(false);
  const costReqSeq = useRef(0);

  const [manualVoucherCode, setManualVoucherCode] = useState('');
  const [claimingVoucher, setClaimingVoucher] = useState(false);
  const [voucherFeedback, setVoucherFeedback] = useState({ type: '', text: '' });
  const [claimedRecord, setClaimedRecord] = useState(null);
  const [saved, setSaved] = useState(false);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('09:00');
  const [bookingPhone, setBookingPhone] = useState('');
  const [bookingNote, setBookingNote] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState('');

  const [chatOpening, setChatOpening] = useState(false);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState({ type: '', text: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Phòng đã cho thuê nhưng chưa gỡ');
  const [reportDetail, setReportDetail] = useState('');
  const [reportMsg, setReportMsg] = useState({ type: '', text: '' });
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const [adminModMsg, setAdminModMsg] = useState('');
  const [adminRejectReason, setAdminRejectReason] = useState('');
  const [adminRejectOpen, setAdminRejectOpen] = useState(false);

  const loadRoom = async () => {
    setLoading(true);
    setNotFound(false);
    setLoadError('');
    try {
      const res = await api.get(`/rooms/${id}`);
      if (res.data?.success) {
        const r = res.data.room;
        setRoom(r);
        setCostCalc(r.costCalculation);
        setSaved(Boolean(r.isSaved));
        setClaimedRecord(r.userVoucherClaim || null);
        if (user?.SoDienThoai) setBookingPhone(user.SoDienThoai);
      } else {
        setNotFound(true);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        setLoadError('Chưa tải được thông tin phòng. Kiểm tra kết nối và thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoom();
  }, [id, user?.MaNguoiDung]);

  useEffect(() => {
    if (room && isAuthenticated && searchParams.get('action') === 'book') {
      setBookingOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [room, isAuthenticated, searchParams]);

  useEffect(() => {
    if (!room) return;
    const seq = ++costReqSeq.current;
    const controller = new AbortController();
    setCostLoading(true);

    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({
          occupantCount: String(occupants),
          vehicleCount: String(vehicles),
          estimatedKwh: String(estKwh),
          estimatedM3: String(estM3),
        });
        const res = await api.get(`/rooms/${room.MaTin}/cost-estimate?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (seq === costReqSeq.current && res.data?.success) {
          setCostCalc(res.data.costCalculation);
        }
      } catch {
      } finally {
        if (seq === costReqSeq.current) setCostLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [room?.MaTin, occupants, vehicles, estKwh, estM3]);

  const handleToggleSave = async () => {
    if (!isAuthenticated) {
      navigate(`/login?next=${encodeURIComponent(`/rooms/${id}`)}`);
      return;
    }
    try {
      const res = await api.post(`/rooms/${room.MaTin}/favorite`);
      if (res.data?.success) setSaved(res.data.saved);
    } catch {
    }
  };

  const handleClaimVoucher = async (voucherObj = null, codeOverride = null) => {
    const targetVoucherId = voucherObj?.maUuDai || null;
    const targetCode = codeOverride ? codeOverride.trim().toUpperCase() : null;

    if (!isAuthenticated) {
      const returnUrl = `/rooms/${id}${targetVoucherId ? `?voucherId=${targetVoucherId}` : ''}`;
      navigate(`/login?next=${encodeURIComponent(returnUrl)}`);
      return;
    }

    setVoucherFeedback({ type: '', text: '' });
    setClaimingVoucher(true);
    try {
      const idemKey = `claim-${room.MaTin}-${targetVoucherId || targetCode}-${user.MaNguoiDung}`;
      const res = await api.post('/vouchers/claim', {
        maTin: room.MaTin,
        maUuDai: targetVoucherId,
        maCode: targetCode,
        idempotencyKey: idemKey,
      });
      if (res.data?.success) {
        setClaimedRecord(res.data.claim);
        setVoucherFeedback({ type: 'success', text: res.data.message });
        setManualVoucherCode('');
        const refreshed = await api.get(`/rooms/${room.MaTin}`);
        if (refreshed.data?.success) setRoom(refreshed.data.room);
      }
    } catch (err) {
      setVoucherFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Chưa giữ được ưu đãi lúc này. Bạn vẫn có thể liên hệ chủ trọ theo giá thường.',
      });
    } finally {
      setClaimingVoucher(false);
    }
  };

  const handleStartChatWithLandlord = async () => {
    if (!isAuthenticated) {
      navigate(`/login?next=${encodeURIComponent(`/rooms/${id}`)}`);
      return;
    }
    setChatOpening(true);
    try {
      const res = await api.post('/messages/start', { maTin: room.MaTin });
      if (res.data?.success) {
        navigate(`/profile?tab=messages&conv=${res.data.conversationId}`);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Chưa mở được hội thoại với chủ trọ.');
    } finally {
      setChatOpening(false);
    }
  };

  const handleOpenBooking = () => {
    if (!isAuthenticated) {
      navigate(`/login?next=${encodeURIComponent(`/rooms/${id}?action=book`)}`);
      return;
    }
    setBookingError('');
    setBookingSuccessMsg('');
    setBookingOpen(true);
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingSuccessMsg('');
    setBookingLoading(true);
    try {
      const res = await api.post('/appointments', {
        maTin: room.MaTin,
        ngayXem: bookingDate,
        gioXem: bookingTime,
        soDienThoaiLienHe: bookingPhone,
        loiNhan: bookingNote,
      });
      if (res.data?.success) {
        setBookingSuccessMsg(res.data.message);
        loadRoom();
      }
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Chưa gửi được lịch. Thử lại.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewFeedback({ type: '', text: '' });
    setReviewSubmitting(true);
    try {
      const res = await api.post(`/rooms/${room.MaTin}/reviews`, {
        soSao: reviewStars,
        binhLuan: reviewComment,
      });
      if (res.data?.success) {
        setReviewFeedback({ type: 'success', text: res.data.message });
        setReviewComment('');
        loadRoom();
      }
    } catch (err) {
      setReviewFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Chưa gửi được đánh giá.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate(`/login?next=${encodeURIComponent(`/rooms/${room.MaTin}`)}`);
      return;
    }
    setReportMsg({ type: '', text: '' });
    setReportSubmitting(true);
    try {
      const fullReason = reportDetail.trim() ? `${reportReason} — ${reportDetail.trim()}` : reportReason;
      const isDepositScam = reportReason.includes('chuyển tiền cọc trước');
      const res = await api.post(`/rooms/${room.MaTin}/report`, {
        lyDo: fullReason,
        bangChung: reportDetail.trim() || null,
        mucDoKhan: isDepositScam,
      });
      if (res.data?.success) {
        setReportMsg({ type: 'success', text: res.data.message });
        setReportDetail('');
      }
    } catch (err) {
      setReportMsg({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được báo cáo.' });
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleAdminModerateHere = async (action, reason = '') => {
    try {
      const res = await api.put(`/admin/listings/${room.MaTin}/moderate`, { action, reason });
      if (res.data?.success) {
        setAdminModMsg(res.data.message);
        setAdminRejectOpen(false);
        setAdminRejectReason('');
        loadRoom();
      }
    } catch (err) {
      setAdminModMsg(err.response?.data?.message || 'Chưa cập nhật được trạng thái tin.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-5 animate-pulse">
        <div className="h-72 sm:h-96 bg-slate-200 rounded-2xl" />
        <div className="h-8 bg-slate-200 rounded w-2/3" />
        <div className="h-44 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 space-y-3">
          <h1 className="text-xl font-bold text-[#14201b]">Tin không còn hiển thị</h1>
          <p className="text-sm text-[#4a5650]">
            Tin phòng này có thể đã hết phòng, tạm ẩn hoặc không tồn tại trên hệ thống.
          </p>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold hover:bg-[#17503e]"
          >
            Xem phòng đang còn trống
          </Link>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 space-y-3">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[#14201b]">{loadError}</p>
          <button
            type="button"
            onClick={loadRoom}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Thử lại
          </button>
        </div>
      </div>
    );
  }

  const images = Array.isArray(room.images) ? room.images : [];
  const currentImg = images[selectedPhoto] || images[0] || null;
  const bestVoucher = room.bestVoucher || null;
  const activeVouchers = room.activeVouchers || [];
  const totals = costCalc?.totals;
  const components = costCalc?.components;
  const isAvailable = Boolean(room.isPubliclyAvailable);
  const isOwner = user && Number(user.MaNguoiDung) === Number(room.MaChutro);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link to="/rooms" className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#4a5650] hover:text-[#0e3a2c]">
          <ArrowLeft className="w-4 h-4" /> Danh sách phòng
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSave}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
              saved
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-white border-[rgba(20,32,27,0.1)] text-[#14201b] hover:border-[#14201b]'
            }`}
          >
            <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            <span>{saved ? 'Đã lưu' : 'Lưu phòng'}</span>
          </button>
          <Link
            to={`/compare?ids=${room.MaTin}`}
            className="px-3 py-1.5 rounded-xl border border-[rgba(20,32,27,0.1)] bg-white text-xs font-semibold text-[#14201b] hover:border-[#14201b]"
          >
            So sánh
          </Link>
        </div>
      </div>

      {!isAvailable && (
        <div role="status" className="p-4 rounded-2xl bg-[#ffe9a8]/55 border border-[rgba(154,91,0,0.22)] text-[#14201b] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong>Trạng thái tin: {room.availabilityStatus?.label || 'Không còn trống'}.</strong>{' '}
            Bạn vẫn có thể xem lại trạng thái lịch hẹn hoặc phiếu ưu đãi đã tạo trước đó.
          </div>
          <Link to="/profile" className="text-xs font-semibold text-[#0e3a2c] hover:underline shrink-0">
            Mở Lịch hẹn & Mã của tôi →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-8 aspect-[16/10] bg-[#ebe8df] rounded-2xl overflow-hidden border border-[rgba(20,32,27,0.1)]">
          {currentImg && !brokenPhotos[selectedPhoto] ? (
            <img
              src={currentImg}
              alt={room.TieuDe}
              onError={() => setBrokenPhotos((prev) => ({ ...prev, [selectedPhoto]: true }))}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400">
              <ImageOff className="w-10 h-10" />
              <span className="text-sm font-medium text-[#6b766f]">Chưa có ảnh</span>
            </div>
          )}
        </div>
        {images.length > 1 && (
          <div className="lg:col-span-4 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto lg:max-h-[420px]">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedPhoto(idx)}
                className={`rounded-xl overflow-hidden aspect-[16/10] lg:aspect-auto lg:h-28 w-36 lg:w-full shrink-0 border-2 ${
                  selectedPhoto === idx ? 'border-[#14201b]' : 'border-[rgba(20,32,27,0.1)] opacity-75 hover:opacity-100'
                }`}
              >
                {brokenPhotos[idx] ? (
                  <div className="w-full h-full bg-[#ebe8df] flex items-center justify-center text-[11px] text-slate-400">
                    Ảnh lỗi
                  </div>
                ) : (
                  <img
                    src={img}
                    alt={`Ảnh ${idx + 1}`}
                    onError={() => setBrokenPhotos((prev) => ({ ...prev, [idx]: true }))}
                    className="w-full h-full object-cover"
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                  isAvailable ? 'bg-[#eef8d9] text-[#0e3a2c] border border-[rgba(14,58,44,0.18)]' : 'bg-[#ebe8df] text-[#14201b]'
                }`}
              >
                {room.availabilityStatus?.label || (isAvailable ? 'Còn phòng' : 'Hết phòng')}
              </span>
              {room.TenLoaiPhong && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ebe8df] text-[#14201b] font-medium">
                  {room.TenLoaiPhong}
                </span>
              )}
              <span className="text-[#6b766f]">Mã tin #{room.MaTin}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-[#14201b] leading-snug">{room.TieuDe}</h1>
            <p className="text-sm text-[#4a5650] flex items-start gap-1.5">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                {room.DiaChiChiTiet}
                {room.TenKhuVuc ? ` (${room.TenKhuVuc}${room.TinhThanh ? ` · ${room.TinhThanh}` : ''})` : ''}
              </span>
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div>
                <span className="text-[#6b766f] block">Giá thuê gốc</span>
                <strong className="text-base text-[#0e3a2c] font-mono">{formatVndPrice(room.GiaThue)}</strong>
              </div>
              <div>
                <span className="text-[#6b766f] block">Diện tích</span>
                <strong className="text-sm text-[#14201b]">{room.DienTich} m²</strong>
              </div>
              <div>
                <span className="text-[#6b766f] block">Sức chứa</span>
                <strong className="text-sm text-[#14201b]">Tối đa {room.SoNguoiToiDa || 2} người</strong>
              </div>
              <div>
                <span className="text-[#6b766f] block">Chung chủ / Giờ giấc</span>
                <strong className="text-sm text-[#14201b]">
                  {room.GioMoCong || (room.ChungChu ? 'Có chung chủ' : 'Không chung chủ')}
                </strong>
              </div>
            </div>

            {(room.KyThanhToan || room.NoiThatBanGiao) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs">
                {room.KyThanhToan && (
                  <div className="p-2.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.08)]">
                    <span className="text-[#6b766f] block">Kỳ đóng tiền & đặt cọc</span>
                    <strong className="text-[#14201b]">{room.KyThanhToan}</strong>
                  </div>
                )}
                {room.NoiThatBanGiao && (
                  <div className="p-2.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.08)]">
                    <span className="text-[#6b766f] block">Nội thất bàn giao</span>
                    <strong className="text-[#14201b]">{room.NoiThatBanGiao}</strong>
                  </div>
                )}
              </div>
            )}
          </div>

          {(bestVoucher || claimedRecord) && (
            <div className="bg-[#eef8d9]/70 rounded-2xl border border-[rgba(14,58,44,0.18)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0e3a2c]">
                    <Tag className="w-4 h-4" />
                    <span>Ưu đãi tiền thuê tháng đầu</span>
                  </div>
                  {bestVoucher && (
                    <>
                      <h2 className="text-lg font-bold text-[#14201b]">{bestVoucher.shortHeadline}</h2>
                      <p className="text-sm text-[#14201b]">
                        Tiền thuê tháng đầu còn{' '}
                        <strong className="font-mono text-[#0e3a2c]">
                          {formatVndPrice(bestVoucher.firstMonthRentAfterDiscount)}
                        </strong>{' '}
                        · Từ tháng thứ 2: <strong className="font-mono">{formatVndPrice(room.GiaThue)}</strong>/tháng.
                      </p>
                      <p className="text-xs text-[#4a5650]">
                        {bestVoucher.benTaiTroLabel} · Kỳ áp dụng: {bestVoucher.kyApDung} · Còn lại{' '}
                        <strong>{bestVoucher.remainingSlots}/{bestVoucher.tongSoSuat}</strong> · Giữ mã {bestVoucher.thoiGianGiuGio} giờ.
                      </p>
                      {bestVoucher.moTaDieuKien && (
                        <p className="text-xs text-[#4a5650] bg-white/80 p-2.5 rounded-xl border border-emerald-100">
                          Điều kiện: {bestVoucher.moTaDieuKien}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {!claimedRecord && bestVoucher && isAvailable && !isOwner && !isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleClaimVoucher(bestVoucher)}
                    disabled={claimingVoucher}
                    className="h-11 px-5 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-400 text-white text-sm font-semibold shrink-0 transition-colors"
                  >
                    {claimingVoucher ? 'Đang lưu mã...' : 'Dùng ưu đãi'}
                  </button>
                )}
              </div>

              {voucherFeedback.text && (
                <div
                  role="alert"
                  className={`p-3 rounded-xl text-xs sm:text-sm border ${
                    voucherFeedback.type === 'success'
                      ? 'bg-white border-[rgba(14,58,44,0.26)] text-[#0e3a2c]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {voucherFeedback.text}
                </div>
              )}

              {claimedRecord && (
                <div className="bg-white rounded-xl border border-[rgba(14,58,44,0.26)] p-4 space-y-2 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#14201b]">
                      Mã tham chiếu: <span className="font-mono text-[#0e3a2c]">{claimedRecord.MaThamChieu}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eef8d9] text-[#0e3a2c] font-semibold text-xs">
                      {claimedRecord.TrangThai === 'DANG_GIU'
                        ? 'Chờ xác nhận thuê'
                        : claimedRecord.TrangThai === 'CHO_DOI_SOAT'
                        ? 'Chờ hai bên xác nhận'
                        : claimedRecord.TrangThai === 'DA_DUNG'
                        ? 'Đã áp dụng ưu đãi'
                        : claimedRecord.TrangThai}
                    </span>
                  </div>
                  <p className="text-[#14201b]">
                    Cam kết giảm <strong className="font-mono">{formatVndPrice(claimedRecord.SoTienGiam)}</strong> (tiền thuê tháng đầu còn{' '}
                    <strong className="font-mono">{formatVndPrice(claimedRecord.GiaThueThangDau)}</strong>). Không bị thay đổi nếu tin đổi giá sau này.
                  </p>
                  <Link
                    to="/profile?tab=vouchers"
                    className="inline-block text-xs font-semibold text-[#0e3a2c] hover:underline"
                  >
                    Mở phiếu xác nhận số tiền →
                  </Link>
                </div>
              )}

              {!claimedRecord && isAvailable && !isOwner && !isAdmin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (manualVoucherCode.trim()) handleClaimVoucher(null, manualVoucherCode);
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={manualVoucherCode}
                    onChange={(e) => setManualVoucherCode(e.target.value)}
                    placeholder="Có mã khác? Nhập mã ưu đãi (tuỳ chọn)"
                    className="flex-1 h-9 px-3 rounded-xl border border-[rgba(14,58,44,0.18)] bg-white text-xs text-[#14201b]"
                  />
                  <button
                    type="submit"
                    disabled={claimingVoucher || !manualVoucherCode.trim()}
                    className="h-9 px-3.5 rounded-xl border border-[#0e3a2c] text-[#0e3a2c] text-xs font-semibold hover:bg-[#c4f26a] disabled:opacity-50"
                  >
                    Áp dụng mã
                  </button>
                </form>
              )}

              {activeVouchers.length > 1 && (
                <p className="text-[11px] text-[#4a5650]">
                  Mỗi giao dịch áp dụng tối đa một mã; hệ thống đang đề xuất mã có mức giảm thực tế cao nhất.
                </p>
              )}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#14201b] flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#0e3a2c]" />
                <span>Chi phí tháng đầu, tháng sau và tiền cọc</span>
              </h2>
              {costLoading && <span className="text-xs text-[#6b766f]">Đang tính...</span>}
            </div>

            {costCalc?.hasMissingFees && (
              <div className="p-3 rounded-xl bg-[#ffe9a8]/55 border border-[rgba(154,91,0,0.22)] text-xs text-[#14201b] space-y-1">
                <p className="font-semibold">Một số khoản phí chưa rõ đơn giá/đơn vị (không tự quy về 0 đ):</p>
                <p>{costCalc.missingFees.join(' · ')}. Hãy hỏi chủ trọ trước khi ký thuê.</p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f4f2ec] p-3.5 rounded-xl border border-[rgba(20,32,27,0.1)] text-xs">
              <div>
                <label htmlFor="calc-occ" className="font-semibold text-[#14201b] block mb-1">
                  Số người ở
                </label>
                <input
                  id="calc-occ"
                  type="number"
                  min={1}
                  max={6}
                  value={occupants}
                  onChange={(e) => setOccupants(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full h-9 px-2.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white font-mono"
                />
              </div>
              <div>
                <label htmlFor="calc-veh" className="font-semibold text-[#14201b] block mb-1">
                  Số xe gửi
                </label>
                <input
                  id="calc-veh"
                  type="number"
                  min={0}
                  max={6}
                  value={vehicles}
                  onChange={(e) => setVehicles(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full h-9 px-2.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white font-mono"
                />
              </div>
              <div>
                <label htmlFor="calc-kwh" className="font-semibold text-[#14201b] block mb-1">
                  Điện dự kiến (kWh)
                </label>
                <input
                  id="calc-kwh"
                  type="number"
                  min={0}
                  max={500}
                  step={10}
                  value={estKwh}
                  onChange={(e) => setEstKwh(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-2.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white font-mono"
                />
              </div>
              <div>
                <label htmlFor="calc-m3" className="font-semibold text-[#14201b] block mb-1">
                  Nước / người (m³)
                </label>
                <input
                  id="calc-m3"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={estM3}
                  onChange={(e) => setEstM3(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-2.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white font-mono"
                />
              </div>
            </div>

            {components && (
              <div className="divide-y divide-slate-100 text-xs sm:text-sm">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4a5650]">Tiền thuê phòng gốc</span>
                  <strong className="font-mono text-[#14201b]">{formatVndPrice(components.rent.amount)}</strong>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4a5650]">
                    Tiền điện <span className="text-slate-400 text-xs">({components.electric.formula})</span>
                  </span>
                  <strong className={`font-mono ${components.electric.isMissing ? 'text-amber-700' : 'text-[#14201b]'}`}>
                    {components.electric.isMissing ? 'Chưa rõ' : formatVndPrice(components.electric.amount)}
                  </strong>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4a5650]">
                    Tiền nước <span className="text-slate-400 text-xs">({components.water.formula})</span>
                  </span>
                  <strong className={`font-mono ${components.water.isMissing ? 'text-amber-700' : 'text-[#14201b]'}`}>
                    {components.water.isMissing ? 'Chưa rõ' : formatVndPrice(components.water.amount)}
                  </strong>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4a5650]">
                    Phí dịch vụ <span className="text-slate-400 text-xs">({components.service.formula})</span>
                  </span>
                  <strong className={`font-mono ${components.service.isMissing ? 'text-amber-700' : 'text-[#14201b]'}`}>
                    {components.service.isMissing ? 'Chưa rõ' : formatVndPrice(components.service.amount)}
                  </strong>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4a5650]">
                    Phí gửi xe <span className="text-slate-400 text-xs">({components.parking.formula})</span>
                  </span>
                  <strong className={`font-mono ${components.parking.isMissing ? 'text-amber-700' : 'text-[#14201b]'}`}>
                    {components.parking.isMissing ? 'Chưa rõ' : formatVndPrice(components.parking.amount)}
                  </strong>
                </div>
              </div>
            )}

            {totals && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-[#eef8d9]/80 border border-[rgba(14,58,44,0.2)] space-y-1">
                  <span className="text-xs font-semibold text-[#14201b] block">Tháng đầu tiên (ước tính)</span>
                  <strong className="text-lg font-bold text-[#0e3a2c] font-mono block">
                    {formatVndPrice(totals.firstMonth.estimatedTotal)}
                  </strong>
                  <span className="text-[11px] text-[#4a5650] block">
                    {totals.firstMonth.discount > 0
                      ? `Đã trừ ${formatVndPrice(totals.firstMonth.discount)} ưu đãi vào tiền thuê`
                      : 'Chưa áp dụng ưu đãi tháng đầu'}{' '}
                    · Tiền thuê + phí cố định: {formatVndPrice(totals.firstMonth.withFixedFees)}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-1">
                  <span className="text-xs font-semibold text-[#14201b] block">Từ tháng thứ hai (ước tính)</span>
                  <strong className="text-lg font-bold text-[#14201b] font-mono block">
                    {formatVndPrice(totals.subsequentMonth.estimatedTotal)}
                  </strong>
                  <span className="text-[11px] text-[#4a5650] block">
                    Tiền thuê + phí cố định: {formatVndPrice(totals.subsequentMonth.withFixedFees)} + điện/nước theo dùng
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-1">
                  <span className="text-xs font-semibold text-[#14201b] block">Tiền đặt cọc hoàn lại (tách riêng)</span>
                  <strong className="text-base font-bold text-[#14201b] font-mono block">
                    {totals.deposit !== null ? formatVndPrice(totals.deposit) : 'Chưa ghi rõ'}
                  </strong>
                  <span className="text-[11px] text-[#6b766f] block">Không tham gia phép giảm ưu đãi tháng đầu</span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0e3a2c] text-white space-y-1">
                  <span className="text-xs text-slate-300 block">Cần chuẩn bị lúc nhận phòng</span>
                  <strong className="text-base font-bold font-mono block">
                    {formatVndPrice(totals.firstMonth.moveInCashWithDepositExclMetered)}
                  </strong>
                  <span className="text-[11px] text-slate-300 block">
                    Tháng đầu + phí cố định + cọc (chưa gồm điện nước theo đồng hồ)
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-[#14201b]">Khoảng cách và điểm từng ghi nhận ngập</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {room.nearbyUniversities?.slice(0, 4).map((u) => (
                <div key={u.id} className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] flex items-center justify-between gap-2">
                  <span className="font-medium text-[#14201b]">{u.name}</span>
                  <span className="font-semibold text-[#0e3a2c] shrink-0">
                    {u.distanceKm !== null ? `~${String(u.distanceKm).replace('.', ',')} km đường thẳng` : 'Chưa có tọa độ'}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#6b766f]">
              Khoảng cách đo theo đường thẳng (Haversine), chưa gồm quãng đường di chuyển thực tế qua các ngõ/nút giao.
            </p>

            <div className="p-4 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-2 text-xs">
              <p className="font-bold text-[#14201b]">{room.floodAssessment?.label || 'Chưa có thông tin'}</p>
              <p className="text-[#4a5650]">{room.floodAssessment?.message}</p>
              {room.floodAssessment?.points?.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {room.floodAssessment.points.map((fp) => (
                    <li key={fp.maDiemNgap} className="p-2.5 rounded-lg bg-white border border-[rgba(154,91,0,0.22)] text-[#14201b]">
                      <strong>{fp.tenDiemNgap}</strong> ({fp.distanceFromRoomKm} km): {fp.moTa || 'Từng ghi nhận đọng nước'}.{' '}
                      <span className="text-[#6b766f]">Nguồn: {fp.nguonDuLieu}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-[#14201b]">Thông tin chi tiết phòng</h2>
            <p className="text-sm text-[#14201b] whitespace-pre-line leading-relaxed">
              {room.MoTa || 'Chủ trọ chưa nhập mô tả chi tiết.'}
            </p>
            {room.ThongTinPCCC && (
              <div className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-xs text-[#14201b]">
                <strong>Thông tin PCCC (do chủ trọ cung cấp):</strong> {room.ThongTinPCCC}
              </div>
            )}
            {room.amenities?.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-[#6b766f] uppercase mb-2.5">Tiện nghi trong phòng</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {room.amenities.map((am) => (
                    <div key={am.MaTienIch} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#f4f2ec] text-xs font-medium text-[#14201b]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#17694a] shrink-0" />
                      <span>{am.TenTienIch}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-[#14201b]">
              Đánh giá từ người đã xem / đã thuê ({room.reviews?.length || 0})
            </h2>

            {room.reviewEligibility?.canReview && (
              <form onSubmit={handleSubmitReview} className="p-4 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-3 text-xs">
                <p className="font-semibold text-[#14201b]">
                  Viết đánh giá thực tế ({room.reviewEligibility.proofLabel}):
                </p>
                <div className="flex items-center gap-2">
                  <label htmlFor="rev-stars" className="font-medium text-[#14201b]">Số sao:</label>
                  <select
                    id="rev-stars"
                    value={reviewStars}
                    onChange={(e) => setReviewStars(parseInt(e.target.value, 10))}
                    className="h-8 px-2 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((s) => (
                      <option key={s} value={s}>{s} sao</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  minLength={20}
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Nhận xét từ 20 đến 1000 ký tự: phòng có giống ảnh không, điện nước tính đúng như tin không, chủ nhà hỗ trợ thế nào..."
                  className="w-full p-2.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs"
                />
                {reviewFeedback.text && (
                  <p className={reviewFeedback.type === 'success' ? 'text-[#0e3a2c] font-medium' : 'text-red-600 font-medium'}>
                    {reviewFeedback.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white font-semibold"
                >
                  {reviewSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                </button>
              </form>
            )}

            {room.reviews?.length === 0 ? (
              <p className="text-xs text-[#6b766f]">Chưa có đánh giá nào cho phòng này.</p>
            ) : (
              <div className="space-y-3">
                {room.reviews.map((rev) => (
                  <div key={rev.MaDanhGia} className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <strong className="text-[#14201b]">{rev.TenNguoiDanhGia}</strong>
                        <span className="px-2 py-0.5 rounded-full bg-[#eef8d9] text-[#0e3a2c] border border-[rgba(14,58,44,0.18)] text-[11px] font-semibold">
                          {rev.LoaiBangChung === 'DA_THUE' || rev.DaXacThucThue ? 'Đã thuê' : 'Đã xem phòng'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-current" /> {rev.SoSao}/5
                      </span>
                    </div>
                    <p className="text-[#14201b]">{rev.BinhLuan}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4 lg:sticky lg:top-20 shadow-sm">
            <div className="space-y-1">
              <p className="text-xs text-[#6b766f]">Chủ trọ phụ trách</p>
              <h2 className="text-base font-bold text-[#14201b]">{room.TenChuTro || 'Chủ nhà'}</h2>
              <div>
                {room.ChuTroXacMinh ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e3a2c] bg-[#eef8d9] px-2.5 py-0.5 rounded-full border border-[rgba(14,58,44,0.18)]">
                    <ShieldCheck className="w-3.5 h-3.5" /> Đã xác minh chủ trọ
                  </span>
                ) : (
                  <span className="text-xs text-[#6b766f]">Thông tin do chủ trọ cung cấp</span>
                )}
              </div>
            </div>

            {room.userAppointment && (
              <div className="p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] text-xs text-[#14201b] space-y-1">
                <p className="font-semibold text-[#0e3a2c]">Bạn đã có lịch hẹn cho phòng này</p>
                <p>
                  Ngày {String(room.userAppointment.NgayXem).slice(0, 10)} lúc{' '}
                  {String(room.userAppointment.GioXem).slice(0, 5)} ·{' '}
                  <strong>{APPT_STATUS_TEXT[room.userAppointment.TrangThai] || room.userAppointment.TrangThai}</strong>
                </p>
                <Link to="/profile?tab=appointments" className="text-[#0e3a2c] font-semibold hover:underline inline-block">
                  Quản lý lịch hẹn →
                </Link>
              </div>
            )}

            {isOwner && (
              <div className="p-3.5 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] text-xs space-y-2">
                <p className="font-bold text-[#0a2a20] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#0e3a2c]" />
                  <span>Tin đăng của bạn</span>
                </p>
                <p className="text-[#0e3a2c]">
                  Trạng thái: <strong>{LISTING_STATUS_TEXT[room.TrangThai] || room.TrangThai}</strong> ·{' '}
                  {room.PhongTrong ? 'Còn phòng' : 'Đã hết phòng'}
                </p>
                <Link
                  to="/landlord"
                  className="w-full h-9 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold inline-flex items-center justify-center"
                >
                  Quản lý trong Kênh chủ trọ
                </Link>
              </div>
            )}

            {isAdmin && (
              <div className="p-3.5 rounded-xl bg-[#eef8d9]/80 border border-[rgba(14,58,44,0.2)] text-xs space-y-2.5">
                <p className="font-bold text-[#14201b]">
                  Kiểm duyệt tin · <span className="text-[#0e3a2c]">{LISTING_STATUS_TEXT[room.TrangThai] || room.TrangThai}</span>
                </p>
                {adminModMsg && <p className="text-[#0e3a2c] font-semibold">{adminModMsg}</p>}
                <div className="flex flex-wrap gap-2">
                  {room.TrangThai !== 'DA_DUYET' && (
                    <button
                      type="button"
                      onClick={() => handleAdminModerateHere('APPROVE')}
                      className="flex-1 h-9 px-3 rounded-lg bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold"
                    >
                      Duyệt hiển thị
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAdminRejectOpen((v) => !v)}
                    className="flex-1 h-9 px-3 rounded-lg border border-rose-300 bg-white text-rose-700 font-semibold"
                  >
                    {room.TrangThai === 'DA_DUYET' ? 'Ẩn vi phạm' : 'Từ chối'}
                  </button>
                </div>
                {adminRejectOpen && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={adminRejectReason}
                      onChange={(e) => setAdminRejectReason(e.target.value)}
                      placeholder="Nhập lý do gửi chủ trọ..."
                      className="w-full h-9 px-2.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white text-xs"
                    />
                    <button
                      type="button"
                      disabled={adminRejectReason.trim().length < 3}
                      onClick={() =>
                        handleAdminModerateHere(
                          room.TrangThai === 'DA_DUYET' ? 'HIDE_VIOLATION' : 'REJECT',
                          adminRejectReason.trim()
                        )
                      }
                      className="w-full h-8 rounded-lg bg-rose-700 disabled:bg-slate-300 text-white font-semibold"
                    >
                      Xác nhận thực hiện
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              {isAvailable && !isOwner && !isAdmin && (
                <button
                  type="button"
                  onClick={handleOpenBooking}
                  className="w-full h-11 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Hẹn xem phòng</span>
                </button>
              )}

              {!isOwner && (
                <button
                  type="button"
                  onClick={handleStartChatWithLandlord}
                  disabled={chatOpening}
                  className="w-full h-11 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white hover:border-[#14201b] hover:text-[#0e3a2c] text-[#14201b] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{chatOpening ? 'Đang mở hội thoại...' : 'Nhắn chủ trọ'}</span>
                </button>
              )}

              {room.SdtChuTro && (
                <a
                  href={`tel:${room.SdtChuTro}`}
                  className="w-full h-10 rounded-xl bg-[#ebe8df] hover:bg-slate-200 text-[#14201b] font-semibold text-xs inline-flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4 text-[#4a5650]" />
                  <span>Gọi {room.SdtChuTro}</span>
                </a>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-[11px] text-[#4a5650] space-y-1">
              <p className="font-semibold text-[#14201b] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#0e3a2c]" /> Quy định đặt lịch xem phòng:
              </p>
              <p>• Khung giờ xem: 07:00 – 20:00 (giờ Việt Nam).</p>
              <p>• Đặt trước tối thiểu 2 giờ và trong vòng 14 ngày tới.</p>
              <p>• Xem phòng trực tiếp, không chuyển cọc online trước khi kiểm tra phòng.</p>
            </div>

            {!isOwner && !isAdmin && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      navigate(`/login?next=${encodeURIComponent(`/rooms/${room.MaTin}`)}`);
                      return;
                    }
                    setReportMsg({ type: '', text: '' });
                    setReportOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b766f] hover:text-rose-600"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Báo tin chưa đúng thực tế</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {reportOpen && (
        <div role="dialog" aria-modal="true" aria-label="Báo tin chưa đúng thực tế" className="fixed inset-0 z-50 bg-[#0e3a2c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleReportSubmit} className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-[rgba(20,32,27,0.1)] space-y-3.5 text-xs sm:text-sm">
            <h2 className="text-base font-bold text-[#14201b]">Báo tin chưa đúng thực tế</h2>
            <p className="text-xs text-[#4a5650]">
              Báo cáo được chuyển trực tiếp cho quản trị viên kiểm tra và phản hồi qua thông báo tài khoản.
            </p>
            {reportMsg.text && (
              <div className={`p-3 rounded-xl border text-xs ${reportMsg.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {reportMsg.text}
              </div>
            )}
            <div>
              <label className="block font-semibold text-[#14201b] mb-1 text-xs">Vấn đề gặp phải</label>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs sm:text-sm">
                <option value="Phòng đã cho thuê nhưng chưa gỡ">Phòng đã cho thuê nhưng chưa gỡ</option>
                <option value="Giá thuê hoặc phí điện nước khác tin đăng">Giá thuê hoặc phí điện nước khác tin đăng</option>
                <option value="Hình ảnh, địa chỉ không đúng phòng thật">Hình ảnh, địa chỉ không đúng phòng thật</option>
                <option value="Yêu cầu chuyển tiền cọc trước khi xem phòng">Yêu cầu chuyển tiền cọc trước khi xem phòng</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1 text-xs">Chi tiết thêm (tuỳ chọn)</label>
              <textarea
                rows={3}
                value={reportDetail}
                onChange={(e) => setReportDetail(e.target.value)}
                placeholder="Ghi rõ thông tin bạn gặp khi liên hệ hoặc đến xem..."
                className="w-full p-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs sm:text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setReportOpen(false)} className="px-4 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b]">
                Đóng
              </button>
              <button type="submit" disabled={reportSubmitting} className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold">
                {reportSubmitting ? 'Đang gửi...' : 'Gửi báo cáo'}
              </button>
            </div>
          </form>
        </div>
      )}

      {bookingOpen && (
        <div role="dialog" aria-modal="true" aria-label="Hẹn xem phòng" className="fixed inset-0 z-50 bg-[#0e3a2c]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[rgba(20,32,27,0.1)] space-y-4">
            <h2 className="text-lg font-bold text-[#14201b]">Hẹn xem phòng</h2>
            <p className="text-xs text-[#4a5650] bg-[#f4f2ec] p-3 rounded-xl border border-[rgba(20,32,27,0.1)]">
              Khung giờ hỗ trợ: <strong>07:00 – 20:00</strong> (giờ Việt Nam), đặt trước tối thiểu <strong>2 giờ</strong> và tối đa <strong>14 ngày</strong>.
            </p>

            {bookingSuccessMsg ? (
              <div className="space-y-4 py-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#17694a] mx-auto" />
                <p className="text-sm font-semibold text-[#14201b]">{bookingSuccessMsg}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingOpen(false)}
                    className="flex-1 h-10 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm font-semibold text-[#14201b]"
                  >
                    Đóng
                  </button>
                  <Link
                    to="/profile?tab=appointments"
                    className="flex-1 h-10 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold inline-flex items-center justify-center"
                  >
                    Xem lịch của tôi
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-3.5 text-xs">
                {bookingError && (
                  <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label htmlFor="book-date" className="block font-semibold text-[#14201b] mb-1">
                    Ngày xem phòng
                  </label>
                  <input
                    id="book-date"
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="book-time" className="block font-semibold text-[#14201b] mb-1">
                    Giờ xem (07:00 – 20:00)
                  </label>
                  <input
                    id="book-time"
                    type="time"
                    required
                    min="07:00"
                    max="20:00"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="book-phone" className="block font-semibold text-[#14201b] mb-1">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    id="book-phone"
                    type="tel"
                    required
                    value={bookingPhone}
                    onChange={(e) => setBookingPhone(e.target.value)}
                    placeholder="09xxxxxxxx"
                    className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="book-note" className="block font-semibold text-[#14201b] mb-1">
                    Lời nhắn cho chủ trọ (tuỳ chọn)
                  </label>
                  <textarea
                    id="book-note"
                    rows={2}
                    value={bookingNote}
                    onChange={(e) => setBookingNote(e.target.value)}
                    placeholder="Em muốn qua xem phòng và hỏi thêm về hợp đồng..."
                    className="w-full p-2.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-sm"
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBookingOpen(false)}
                    className="flex-1 h-10 rounded-xl border border-[rgba(20,32,27,0.18)] text-[#14201b] font-semibold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={bookingLoading}
                    className="flex-1 h-10 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-400 text-white font-semibold"
                  >
                    {bookingLoading ? 'Đang gửi...' : 'Gửi lịch hẹn'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
