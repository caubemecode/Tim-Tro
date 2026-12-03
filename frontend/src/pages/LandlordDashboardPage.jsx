import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  PlusCircle,
  Calendar,
  Tag,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Clock,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

const LISTING_STATUS_MAP = {
  DA_DUYET: 'Đang hiển thị',
  CHO_DUYET: 'Chờ duyệt',
  BI_TU_CHOI: 'Chưa duyệt',
  VI_PHAM: 'Ẩn vi phạm',
  TAM_AN: 'Tạm ẩn',
  NHAP: 'Bản nháp',
};

const APPT_STATUS_MAP = {
  CHO_XAC_NHAN: 'Chờ xác nhận',
  DA_XAC_NHAN: 'Đã xác nhận',
  DE_XUAT_GIO_KHAC: 'Đã hẹn giờ khác',
  DA_HOAN_THANH: 'Đã xem phòng',
  DA_HUY: 'Khách đã hủy',
  TU_CHOI: 'Đã từ chối',
};

const VOUCHER_CLAIM_STATUS_MAP = {
  DANG_GIU: 'Chờ xác nhận thuê',
  CHO_DOI_SOAT: 'Chờ khách xác nhận',
  DA_DUNG: 'Đã áp dụng ưu đãi',
  DA_HUY: 'Đã hủy',
  HET_HAN: 'Hết hạn',
  TRANH_CHAP: 'Chờ quản trị kiểm tra',
};

const EMPTY_FORM = {
  editingId: null,
  tieuDe: '',
  moTa: '',
  maLoaiPhong: '1',
  maKhuVuc: '1',
  diaChiChiTiet: '',
  viDo: '21.05374',
  kinhDo: '105.73511',
  dienTich: '22',
  soNguoiToiDa: '2',
  gioGiacTuDo: true,
  choNuoiThuCung: false,
  chungChu: false,
  thongTinPCCC: '',
  tienIchIds: [1, 2, 7, 11],
  giaThue: '2500000',
  tienCoc: '2500000',
  giaDien: '3800',
  donViDien: 'THEO_KWH',
  giaNuoc: '28000',
  donViNuoc: 'THEO_M3',
  phiDichVu: '100000',
  donViPhiDichVu: 'THEO_PHONG',
  phiGuiXe: '0',
  donViGuiXe: 'MIEN_PHI',
  chiPhiKhac: '',
  hinhAnhUrls: [],
};

export default function LandlordDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview'); // overview | listings | appointments | vouchers | form
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [voucherOverview, setVoucherOverview] = useState({ summary: {}, campaigns: [], claims: [] });
  const [categories, setCategories] = useState({ areas: [], roomTypes: [], amenities: [] });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [uploadingImgs, setUploadingImgs] = useState(false);
  const [submittingForm, setSubmittingForm] = useState(false);

  const [apptActionTarget, setApptActionTarget] = useState(null); // { id, type: 'TU_CHOI' | 'DE_XUAT_GIO_KHAC' }
  const [apptReason, setApptReason] = useState('');
  const [proposeDate, setProposeDate] = useState('');
  const [proposeTime, setProposeTime] = useState('10:00');

  const [voucherSearch, setVoucherSearch] = useState('');
  const [disputeTargetId, setDisputeTargetId] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [newCamp, setNewCamp] = useState({
    maCode: '',
    tenUuDai: '',
    loaiGiam: 'PHAN_TRAM',
    giaTriGiam: '15',
    giamToiDa: '300000',
    tongSoSuat: '10',
    thoiGianGiuGio: '24',
    batDauLuc: new Date().toISOString().slice(0, 16),
    ketThucLuc: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    moTaDieuKien: 'Chủ trọ trừ trực tiếp vào tiền thuê tháng đầy đủ đầu tiên khi ký hợp đồng.',
    roomIds: [],
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, lRes, aRes, vRes, cRes] = await Promise.all([
        api.get('/landlord/statistics'),
        api.get('/landlord/listings'),
        api.get('/landlord/appointments'),
        api.get('/vouchers/landlord/overview'),
        api.get('/categories/all'),
      ]);
      if (sRes.data?.success) setStats(sRes.data.statistics);
      if (lRes.data?.success) setListings(lRes.data.data || []);
      if (aRes.data?.success) setAppointments(aRes.data.appointments || []);
      if (vRes.data?.success) setVoucherOverview(vRes.data);
      if (cRes.data?.success) setCategories(cRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa tải được dữ liệu Kênh chủ trọ.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUploadFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImgs(true);
    setFeedback({ type: '', text: '' });
    try {
      const body = new FormData();
      files.forEach((f) => body.append('images', f));
      const res = await api.post('/landlord/upload-images', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        setFormData((prev) => ({
          ...prev,
          hinhAnhUrls: [...prev.hinhAnhUrls, ...(res.data.urls || [])].slice(0, 10),
        }));
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa tải ảnh lên được. Kiểm tra định dạng JPG/PNG/WEBP dưới 5MB.' });
    } finally {
      setUploadingImgs(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const clean = imageUrlDraft.trim();
    if (!clean) return;
    setFormData((prev) => ({
      ...prev,
      hinhAnhUrls: [...prev.hinhAnhUrls, clean].slice(0, 10),
    }));
    setImageUrlDraft('');
  };

  const handleEditListing = (room) => {
    setFormData({
      editingId: room.MaTin,
      tieuDe: room.TieuDe || '',
      moTa: room.MoTa || '',
      maLoaiPhong: String(room.MaLoaiPhong || '1'),
      maKhuVuc: String(room.MaKhuVuc || '1'),
      diaChiChiTiet: room.DiaChiChiTiet || '',
      viDo: room.ViDo != null ? String(room.ViDo) : '',
      kinhDo: room.KinhDo != null ? String(room.KinhDo) : '',
      dienTich: room.DienTich != null ? String(room.DienTich) : '',
      soNguoiToiDa: String(room.SoNguoiToiDa || '2'),
      gioGiacTuDo: Boolean(room.GioGiacTuDo),
      choNuoiThuCung: Boolean(room.ChoNuoiThuCung),
      chungChu: Boolean(room.ChungChu),
      thongTinPCCC: room.ThongTinPCCC || '',
      tienIchIds: room.tienIchIds || [],
      giaThue: room.GiaThue != null ? String(room.GiaThue) : '',
      tienCoc: room.TienCoc != null ? String(room.TienCoc) : '',
      giaDien: room.GiaDien != null ? String(room.GiaDien) : '',
      donViDien: room.DonViDien || 'CHUA_RO',
      giaNuoc: room.GiaNuoc != null ? String(room.GiaNuoc) : '',
      donViNuoc: room.DonViNuoc || 'CHUA_RO',
      phiDichVu: room.PhiDichVu != null ? String(room.PhiDichVu) : '',
      donViPhiDichVu: room.DonViPhiDichVu || 'CHUA_RO',
      phiGuiXe: room.PhiGuiXe != null ? String(room.PhiGuiXe) : '',
      donViGuiXe: room.DonViGuiXe || 'CHUA_RO',
      chiPhiKhac: room.ChiPhiKhac || '',
      hinhAnhUrls: room.images || [],
    });
    setStep(1);
    setActiveTab('form');
    setFeedback({ type: '', text: '' });
  };

  const handleSaveListing = async (targetStatus) => {
    setSubmittingForm(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = { ...formData, trangThai: targetStatus };
      const res = formData.editingId
        ? await api.put(`/landlord/listings/${formData.editingId}`, payload)
        : await api.post('/landlord/listings', payload);
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setFormData(EMPTY_FORM);
        setStep(1);
        setActiveTab('listings');
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa lưu được tin. Kiểm tra lại các mục bắt buộc.' });
    } finally {
      setSubmittingForm(false);
    }
  };

  const handleToggleAvailability = async (room) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.patch(`/landlord/listings/${room.MaTin}/availability`, {
        phongTrong: !room.PhongTrong,
      });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa đổi được tình trạng phòng.' });
    }
  };

  const handleChangeListingStatus = async (roomId, status) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/landlord/listings/${roomId}/status`, { status });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được trạng thái tin.' });
    }
  };

  const handleApptStatus = async (apptId, status, extra = {}) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/appointments/${apptId}/status`, { status, ...extra });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setApptActionTarget(null);
        setApptReason('');
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được lịch hẹn.' });
    }
  };

  const handleConfirmVoucherClaim = async (claim) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post(`/vouchers/claims/${claim.MaYeuCau}/confirm`, {
        phienBanSoTien: claim.PhienBanSoTien,
        soTienGiamXacNhan: claim.SoTienGiam,
      });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xác nhận được ưu đãi.' });
    }
  };

  const handleDisputeClaim = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/vouchers/claims/${disputeTargetId}/dispute`, { lyDo: disputeReason });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setDisputeTargetId(null);
        setDisputeReason('');
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được tranh chấp.' });
    }
  };

  const handleOptInCampaign = async (maUuDai, maTin, accept) => {
    try {
      const res = await api.post('/vouchers/landlord/opt-in', { maUuDai, maTin, accept });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được tham gia ưu đãi.' });
    }
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/vouchers/campaigns', newCamp);
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setNewCamp((p) => ({ ...p, maCode: '', tenUuDai: '', roomIds: [] }));
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa tạo được ưu đãi.' });
    }
  };

  const handleMessageCustomer = async (peerUserId, maTin = null) => {
    try {
      const res = await api.post('/messages/start', { peerUserId, maTin });
      if (res.data?.success && res.data.conversationId) {
        navigate(`/profile?tab=messages&conv=${res.data.conversationId}`);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa mở được hộp thoại nhắn tin.' });
    }
  };

  const pendingAppts = appointments.filter((a) => a.TrangThai === 'CHO_XAC_NHAN');
  const pendingClaims = (voucherOverview.claims || []).filter((c) => ['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai));
  const filteredClaims = (voucherOverview.claims || []).filter((c) => {
    if (!voucherSearch.trim()) return true;
    const q = voucherSearch.trim().toLowerCase();
    return (
      String(c.MaThamChieu || '').toLowerCase().includes(q) ||
      String(c.TenNguoiThue || '').toLowerCase().includes(q) ||
      String(c.MaTin).includes(q)
    );
  });

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead bg-[#c6efe0] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[clamp(28px,3.6vw,44px)] text-[#1b1b4d] leading-none">
            Kênh chủ trọ
          </h1>
          <p className="text-sm text-[#1b1b4d]/80 mt-2">
            Chủ trọ: <strong>{user?.HoTen}</strong> · Phản hồi lịch hẹn, quản lý phòng trống và xác nhận ưu đãi tháng đầu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          {[
            { id: 'overview', label: 'Ưu tiên hôm nay' },
            { id: 'appointments', label: `Lịch xem (${pendingAppts.length} chờ)` },
            { id: 'vouchers', label: `Ưu đãi (${pendingClaims.length})` },
            { id: 'listings', label: `Tin của tôi (${listings.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`ss-chip ${activeTab === t.id ? 'is-active' : ''}`}
            >
              {t.label}
            </button>
          ))}
          <Link
            to="/profile?tab=messages"
            className="ss-chip"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#0e3a2c]" />
            <span>Tin nhắn</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setFormData(EMPTY_FORM);
              setStep(1);
              setActiveTab('form');
            }}
            className="ss-btn ss-btn-navy !min-h-[38px] !px-4 !text-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Đăng phòng mới</span>
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          role="alert"
          className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-[#ecfbcf] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <button type="button" onClick={() => setActiveTab('appointments')} className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]">
              <span className="text-xs text-[#6b7182]">Lịch chờ trả lời</span>
              <strong className="block text-2xl font-bold text-amber-700 mt-1">{stats?.pendingAppointments ?? pendingAppts.length}</strong>
            </button>
            <button type="button" onClick={() => setActiveTab('listings')} className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]">
              <span className="text-xs text-[#6b7182]">Phòng đang còn trống</span>
              <strong className="block text-2xl font-bold text-[#0e3a2c] mt-1">{stats?.vacantListings ?? 0}</strong>
            </button>
            <button type="button" onClick={() => setActiveTab('vouchers')} className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]">
              <span className="text-xs text-[#6b7182]">Ưu đãi chờ đối chiếu</span>
              <strong className="block text-2xl font-bold text-[#0e3a2c] mt-1">{voucherOverview.summary?.heldCount ?? 0}</strong>
            </button>
            <button type="button" onClick={() => setActiveTab('vouchers')} className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]">
              <span className="text-xs text-[#6b7182]">Tiền giảm đã xác nhận (Đã dùng)</span>
              <strong className="block text-xl font-bold font-mono text-[#1b1b4d] mt-1">
                {formatVndPrice(voucherOverview.summary?.totalConfirmedDiscountVnd || 0)}
              </strong>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1b1b4d]">Lịch hẹn cần phản hồi ngay</h2>
            {pendingAppts.length === 0 ? (
              <p className="text-xs text-[#6b7182]">Không có lịch hẹn nào đang chờ phản hồi.</p>
            ) : (
              pendingAppts.slice(0, 5).map((a) => (
                <div key={a.MaLich} className="p-3.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[#1b1b4d]">
                      {a.TenNguoiThue} ({a.SoDienThoaiLienHe || a.SdtNguoiThue}) · Phòng #{a.MaTin}
                    </p>
                    <p className="text-[#545a6b]">{a.TenPhong}</p>
                    <p className="text-[#0e3a2c] font-semibold mt-0.5">
                      {String(a.GioXem).slice(0, 5)} ngày {String(a.NgayXem).slice(0, 10)} (giờ VN)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleApptStatus(a.MaLich, 'DA_XAC_NHAN')} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                      Xác nhận
                    </button>
                    <button type="button" onClick={() => setActiveTab('appointments')} className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold">
                      Đổi giờ / Từ chối
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1b1b4d]">Ưu đãi tháng đầu chờ đối chiếu khi ký thuê</h2>
            {pendingClaims.length === 0 ? (
              <p className="text-xs text-[#6b7182]">Chưa có mã ưu đãi nào đang chờ đối chiếu.</p>
            ) : (
              pendingClaims.slice(0, 5).map((c) => (
                <div key={c.MaYeuCau} className="p-3.5 rounded-xl bg-[#ecfbcf]/70 border border-[rgba(14,58,44,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[#1b1b4d]">
                      <span className="font-mono text-[#0e3a2c]">{c.MaThamChieu}</span> · {c.TenNguoiThue} · Phòng #{c.MaTin}
                    </p>
                    <p className="text-[#1b1b4d]">
                      Thuê gốc {formatVndPrice(c.GiaThueGoc)} · Giảm <strong>{formatVndPrice(c.SoTienGiam)}</strong> · Còn trả tháng đầu{' '}
                      <strong>{formatVndPrice(c.GiaThueThangDau)}</strong>
                    </p>
                  </div>
                  {!c.ChuTroXacNhanLuc && (
                    <button type="button" onClick={() => handleConfirmVoucherClaim(c)} className="px-3.5 py-2 rounded-lg bg-[#0e3a2c] text-white font-semibold shrink-0">
                      Xác nhận đã giảm
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'listings' && (
        <div className="space-y-3">
          {listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-8 text-center text-sm text-[#545a6b]">
              Bạn chưa có tin phòng nào.
            </div>
          ) : (
            listings.map((r) => (
              <div key={r.MaTin} className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs sm:text-sm">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#6b7182]">#{r.MaTin}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        r.TrangThai === 'DA_DUYET'
                          ? 'bg-[#ecfbcf] text-[#0e3a2c]'
                          : r.TrangThai === 'BI_TU_CHOI' || r.TrangThai === 'VI_PHAM'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-[#ffe58c]/55 text-[#9a5b00]'
                      }`}
                    >
                      {LISTING_STATUS_MAP[r.TrangThai] || r.TrangThai}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        r.PhongTrong ? 'bg-[#ecfbcf] text-[#0e3a2c]' : 'bg-slate-200 text-[#1b1b4d]'
                      }`}
                    >
                      {r.PhongTrong ? 'Còn phòng' : 'Đã hết phòng'}
                    </span>
                    <span className="text-xs text-[#6b7182]">{r.SoAnh || 0} ảnh · {r.LuotXem || 0} lượt xem</span>
                  </div>
                  <Link to={`/rooms/${r.MaTin}`} className="font-bold text-[#1b1b4d] hover:text-[#0e3a2c] inline-flex items-center gap-1">
                    <span>{r.TieuDe}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                  <p className="text-xs text-[#545a6b]">
                    {formatVndPrice(r.GiaThue)}/tháng · {r.DiaChiChiTiet}
                  </p>
                  {r.LyDoTuChoi && (
                    <p className="text-xs text-rose-700 font-medium">Lý do quản trị: {r.LyDoTuChoi}</p>
                  )}
                  {r.hasMissingFeeUnits && (
                    <p className="text-xs text-[#9a5b00] font-medium">
                      Tin còn khoản phí chưa rõ đơn vị — bấm Chỉnh sửa để bổ sung rõ đơn vị điện/nước/dịch vụ.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleAvailability(r)}
                    className={`px-3 py-2 rounded-xl font-semibold border ${
                      r.PhongTrong
                        ? 'border-amber-300 bg-[#ffe58c]/55 text-[#1b1b4d] hover:bg-[#ffe58c]'
                        : 'border-[rgba(14,58,44,0.26)] bg-[#ecfbcf] text-[#0e3a2c] hover:bg-[#c4f26a]'
                    }`}
                  >
                    {r.PhongTrong ? 'Đánh dấu hết phòng' : 'Mở lại còn phòng'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditListing(r)}
                    className="px-3 py-2 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold inline-flex items-center gap-1 hover:border-[#1b1b4d]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Sửa
                  </button>
                  {r.TrangThai === 'DA_DUYET' && (
                    <button
                      type="button"
                      onClick={() => handleChangeListingStatus(r.MaTin, 'TAM_AN')}
                      className="px-3 py-2 rounded-xl border border-[rgba(27,27,77,0.1)] text-[#545a6b] font-semibold"
                    >
                      Tạm ẩn
                    </button>
                  )}
                  {['NHAP', 'TAM_AN', 'BI_TU_CHOI'].includes(r.TrangThai) && (
                    <button
                      type="button"
                      onClick={() => handleChangeListingStatus(r.MaTin, 'CHO_DUYET')}
                      className="px-3 py-2 rounded-xl bg-[#1b1b4d] text-white font-semibold"
                    >
                      Gửi duyệt
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="space-y-3">
          {appointments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-8 text-center text-sm text-[#6b7182]">
              Chưa có lịch hẹn xem phòng nào.
            </div>
          ) : (
            appointments.map((a) => (
              <div key={a.MaLich} className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-4 sm:p-5 space-y-3 text-xs sm:text-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1b1b4d]">
                      {a.TenNguoiThue} · {a.SoDienThoaiLienHe || a.SdtNguoiThue}
                    </p>
                    <p className="text-xs text-[#545a6b]">Phòng #{a.MaTin} — {a.TenPhong}</p>
                    <p className="text-xs text-[#0e3a2c] font-semibold flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      {String(a.GioXem).slice(0, 5)} ngày {String(a.NgayXem).slice(0, 10)} (giờ VN)
                    </p>
                    {a.LoiNhan && <p className="text-xs text-[#6b7182] mt-1">Lời nhắn: “{a.LoiNhan}”</p>}
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#e8ece6] text-[#15162e] text-xs font-semibold self-start">
                    {APPT_STATUS_MAP[a.TrangThai] || a.TrangThai}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {a.MaNguoiThue && (
                    <button
                      type="button"
                      onClick={() => handleMessageCustomer(a.MaNguoiThue, a.MaTin)}
                      className="px-3 py-1.5 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] hover:border-[#1b1b4d] font-semibold inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#0e3a2c]" /> Nhắn khách
                    </button>
                  )}
                  {a.TrangThai === 'CHO_XAC_NHAN' && (
                    <button type="button" onClick={() => handleApptStatus(a.MaLich, 'DA_XAC_NHAN')} className="px-3.5 py-1.5 rounded-xl bg-[#0e3a2c] text-white font-semibold">
                      Xác nhận lịch
                    </button>
                  )}
                  {['CHO_XAC_NHAN', 'DA_XAC_NHAN'].includes(a.TrangThai) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setApptActionTarget({ id: a.MaLich, type: 'DE_XUAT_GIO_KHAC' });
                          setProposeDate(String(a.NgayXem).slice(0, 10));
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-[rgba(14,58,44,0.28)] bg-[#ecfbcf] text-[#0e3a2c] font-semibold"
                      >
                        Đề xuất giờ khác
                      </button>
                      <button
                        type="button"
                        onClick={() => setApptActionTarget({ id: a.MaLich, type: 'TU_CHOI' })}
                        className="px-3.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 font-semibold"
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                  {a.TrangThai === 'DA_XAC_NHAN' && (
                    <button
                      type="button"
                      onClick={() => handleApptStatus(a.MaLich, 'DA_HOAN_THANH')}
                      className="px-3.5 py-1.5 rounded-xl bg-[#1b1b4d] text-white font-semibold"
                    >
                      Đánh dấu đã xem phòng
                    </button>
                  )}
                </div>

                {apptActionTarget?.id === a.MaLich && (
                  <div className="p-3.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-2.5 text-xs">
                    {apptActionTarget.type === 'DE_XUAT_GIO_KHAC' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input type="date" value={proposeDate} onChange={(e) => setProposeDate(e.target.value)} className="h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white" />
                        <input type="time" min="07:00" max="21:00" value={proposeTime} onChange={(e) => setProposeTime(e.target.value)} className="h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white" />
                        <input type="text" value={apptReason} onChange={(e) => setApptReason(e.target.value)} placeholder="Ghi chú (tuỳ chọn)" className="h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white" />
                      </div>
                    ) : (
                      <input
                        type="text"
                        required
                        value={apptReason}
                        onChange={(e) => setApptReason(e.target.value)}
                        placeholder="Nhập lý do từ chối lịch hẹn (bắt buộc)..."
                        className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white"
                      />
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleApptStatus(
                            a.MaLich,
                            apptActionTarget.type,
                            apptActionTarget.type === 'DE_XUAT_GIO_KHAC'
                              ? { ngayDeXuatMoi: proposeDate, gioDeXuatMoi: proposeTime, reason: apptReason }
                              : { reason: apptReason }
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-[#1b1b4d] text-white font-semibold"
                      >
                        Gửi phản hồi
                      </button>
                      <button type="button" onClick={() => setApptActionTarget(null)} className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d]">
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'vouchers' && (
        <div className="space-y-6">
          {(voucherOverview.campaigns || []).filter((c) => !c.ChuTroDongY && c.TrangThaiTinThamGia === 'CHO_CHU_DONG_Y').length > 0 && (
            <div className="bg-[#ffe58c]/55 rounded-2xl border border-[rgba(154,91,0,0.22)] p-5 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-[#1b1b4d]">Chương trình chờ chủ trọ chấp thuận từng phòng</h2>
              {voucherOverview.campaigns
                .filter((c) => !c.ChuTroDongY && c.TrangThaiTinThamGia === 'CHO_CHU_DONG_Y')
                .map((c) => (
                  <div key={`${c.MaUuDai}-${c.MaTin}`} className="p-3 rounded-xl bg-white border border-[rgba(154,91,0,0.22)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#1b1b4d]">
                        {c.MaCode} — {c.TenUuDai} (Phòng #{c.MaTin}: {c.TenPhong})
                      </p>
                      <p className="text-[#545a6b]">
                        Số tiền dự kiến chủ trọ giảm tháng đầu: <strong className="font-mono">{formatVndPrice(c.previewDiscountForRoom)}</strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleOptInCampaign(c.MaUuDai, c.MaTin, true)} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                        Đồng ý áp dụng
                      </button>
                      <button type="button" onClick={() => handleOptInCampaign(c.MaUuDai, c.MaTin, false)} className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] text-[#1b1b4d] font-semibold">
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1b1b4d]">Đối chiếu mã ưu đãi khi ký thuê</h2>
                <p className="text-xs text-[#545a6b]">
                  Đã giữ: <strong>{voucherOverview.summary?.heldCount || 0}</strong> · Đã dùng: <strong>{voucherOverview.summary?.usedCount || 0}</strong> · Tổng giảm đã xác nhận:{' '}
                  <strong className="font-mono">{formatVndPrice(voucherOverview.summary?.totalConfirmedDiscountVnd || 0)}</strong>
                </p>
              </div>
              <input
                type="text"
                value={voucherSearch}
                onChange={(e) => setVoucherSearch(e.target.value)}
                placeholder="Tìm theo mã tham chiếu (SS-...) hoặc tên người thuê"
                className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] text-xs sm:w-72"
              />
            </div>

            {filteredClaims.length === 0 ? (
              <p className="text-xs text-[#6b7182]">Chưa có yêu cầu ưu đãi nào khớp bộ lọc.</p>
            ) : (
              <div className="space-y-3">
                {filteredClaims.map((c) => (
                  <div key={c.MaYeuCau} className="p-4 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#0e3a2c]">{c.MaThamChieu}</span> ·{' '}
                        <strong>{c.TenNguoiThue}</strong> ({c.SdtNguoiThue || 'chưa có SĐT'}) · Phòng #{c.MaTin}
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[rgba(27,27,77,0.1)] font-semibold">
                        {VOUCHER_CLAIM_STATUS_MAP[c.TrangThai] || c.TrangThai}
                      </span>
                    </div>
                    <p className="text-[#1b1b4d]">
                      Giá thuê gốc: <strong className="font-mono">{formatVndPrice(c.GiaThueGoc)}</strong> · Giảm tháng đầu:{' '}
                      <strong className="font-mono text-[#0e3a2c]">{formatVndPrice(c.SoTienGiam)}</strong> · Tiền thuê tháng đầu còn:{' '}
                      <strong className="font-mono text-[#0e3a2c]">{formatVndPrice(c.GiaThueThangDau)}</strong> · {c.KyApDung}
                    </p>
                    <p className="text-[#6b7182]">
                      Chủ xác nhận: {c.ChuTroXacNhanLuc ? 'Đã xác nhận' : 'Chưa'} · Khách thuê xác nhận: {c.NguoiThueXacNhanLuc ? 'Đã xác nhận' : 'Chưa'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {c.MaNguoiThue && (
                        <button
                          type="button"
                          onClick={() => handleMessageCustomer(c.MaNguoiThue, c.MaTin)}
                          className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] hover:border-[#1b1b4d] font-semibold inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#0e3a2c]" /> Nhắn khách
                        </button>
                      )}
                      {['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai) && !c.ChuTroXacNhanLuc && (
                        <button
                          type="button"
                          onClick={() => handleConfirmVoucherClaim(c)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold"
                        >
                          Xác nhận đã giảm {formatVndPrice(c.SoTienGiam)}
                        </button>
                      )}
                      {['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai) && (
                        <button
                          type="button"
                          onClick={() => setDisputeTargetId(c.MaYeuCau)}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                        >
                          Số tiền chưa đúng
                        </button>
                      )}
                    </div>
                    {disputeTargetId === c.MaYeuCau && (
                      <form onSubmit={handleDisputeClaim} className="flex gap-2 pt-1">
                        <input
                          type="text"
                          required
                          minLength={5}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Nhập lý do chênh lệch..."
                          className="flex-1 h-9 px-3 rounded-lg border border-rose-300 bg-white"
                        />
                        <button type="submit" className="px-3 rounded-lg bg-rose-700 text-white font-semibold">Gửi tranh chấp</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleCreateCampaign} className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-4 text-xs">
            <div>
              <h2 className="text-base font-bold text-[#1b1b4d]">Tạo ưu đãi giảm tiền thuê tháng đầu</h2>
              <p className="text-[#545a6b] mt-0.5">
                Chủ trọ tự nguyện trừ trực tiếp tiền thuê tháng đầu khi ký thuê. Chiến dịch sau khi tạo sẽ chờ quản trị viên duyệt.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Mã ưu đãi</label>
                <input type="text" required value={newCamp.maCode} onChange={(e) => setNewCamp({ ...newCamp, maCode: e.target.value.toUpperCase() })} placeholder="VD: GIAM300K" className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#1b1b4d] mb-1">Tên chương trình</label>
                <input type="text" required value={newCamp.tenUuDai} onChange={(e) => setNewCamp({ ...newCamp, tenUuDai: e.target.value })} placeholder="VD: Giảm 15% tối đa 300.000 đ tháng đầu" className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Kiểu giảm</label>
                <select value={newCamp.loaiGiam} onChange={(e) => setNewCamp({ ...newCamp, loaiGiam: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white">
                  <option value="PHAN_TRAM">Phần trăm (%)</option>
                  <option value="SO_TIEN">Số tiền cố định (đ)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">{newCamp.loaiGiam === 'PHAN_TRAM' ? 'Tỷ lệ giảm (%)' : 'Số tiền giảm (đ)'}</label>
                <input type="number" min="1" required value={newCamp.giaTriGiam} onChange={(e) => setNewCamp({ ...newCamp, giaTriGiam: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Trần giảm tối đa (đ, tuỳ chọn)</label>
                <input type="number" min="1" value={newCamp.giamToiDa} onChange={(e) => setNewCamp({ ...newCamp, giamToiDa: e.target.value })} disabled={newCamp.loaiGiam === 'SO_TIEN'} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)] disabled:bg-[#e8ece6]" />
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Tổng số suất</label>
                <input type="number" min="1" required value={newCamp.tongSoSuat} onChange={(e) => setNewCamp({ ...newCamp, tongSoSuat: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Bắt đầu</label>
                <input type="datetime-local" required value={newCamp.batDauLuc} onChange={(e) => setNewCamp({ ...newCamp, batDauLuc: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Kết thúc</label>
                <input type="datetime-local" required value={newCamp.ketThucLuc} onChange={(e) => setNewCamp({ ...newCamp, ketThucLuc: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)]" />
              </div>
            </div>

            <div>
              <span className="block font-semibold text-[#1b1b4d] mb-1.5">Chọn phòng áp dụng (kèm số tiền dự kiến chủ chịu mỗi lượt):</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {listings.map((r) => {
                  const checked = newCamp.roomIds.includes(r.MaTin);
                  const rawDisc =
                    newCamp.loaiGiam === 'PHAN_TRAM'
                      ? Math.min(Math.floor((Number(r.GiaThue) * (Number(newCamp.giaTriGiam) || 0)) / 100), Number(newCamp.giamToiDa) || Infinity)
                      : Number(newCamp.giaTriGiam) || 0;
                  const previewDisc = Math.max(0, Math.min(rawDisc, Number(r.GiaThue) || 0));
                  return (
                    <label key={r.MaTin} className="flex items-start gap-2 p-2.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewCamp((p) => ({
                            ...p,
                            roomIds: checked ? p.roomIds.filter((x) => x !== r.MaTin) : [...p.roomIds, r.MaTin],
                          }))
                        }
                        className="mt-0.5 rounded text-[#0e3a2c]"
                      />
                      <span>
                        <strong className="text-[#1b1b4d]">#{r.MaTin} {r.TieuDe}</strong>
                        <span className="block text-[#545a6b]">
                          Thuê {formatVndPrice(r.GiaThue)} → Chủ giảm: <strong className="font-mono text-[#0e3a2c]">{formatVndPrice(previewDisc)}</strong>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="h-10 px-5 rounded-xl bg-[#1b1b4d] hover:bg-[#2a2a66] text-white font-semibold">
              Gửi duyệt chương trình ưu đãi
            </button>
          </form>
        </div>
      )}

      {activeTab === 'form' && (
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 sm:p-7 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#1b1b4d]">
              {formData.editingId ? `Chỉnh sửa tin #${formData.editingId}` : 'Đăng phòng cho thuê mới'}
            </h2>
            <p className="text-xs text-[#545a6b] mt-0.5">
              Lưu bản nháp cho phép thiếu ảnh; khi gửi duyệt cần đủ 3–10 ảnh thật của phòng.
            </p>
            <div className="grid grid-cols-3 gap-2 mt-4">
              {['1. Phòng & vị trí', '2. Giá, phí & ảnh', '3. Xem lại & gửi'].map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setStep(idx + 1)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold ${
                    step === idx + 1 ? 'bg-[#1b1b4d] text-white' : step > idx + 1 ? 'bg-[#ecfbcf] text-[#0e3a2c]' : 'bg-[#e8ece6] text-[#6b7182]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Tiêu đề tin đăng</label>
                <input
                  type="text"
                  value={formData.tieuDe}
                  onChange={(e) => setFormData({ ...formData, tieuDe: e.target.value })}
                  placeholder="VD: Phòng khép kín 22m² ngõ 48 Phố Nhổn gần HaUI"
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Loại phòng</label>
                  <select value={formData.maLoaiPhong} onChange={(e) => setFormData({ ...formData, maLoaiPhong: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white">
                    {categories.roomTypes.map((t) => <option key={t.MaLoaiPhong} value={t.MaLoaiPhong}>{t.TenLoaiPhong}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Khu vực / Phường</label>
                  <select value={formData.maKhuVuc} onChange={(e) => setFormData({ ...formData, maKhuVuc: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white">
                    {categories.areas.map((a) => <option key={a.MaKhuVuc} value={a.MaKhuVuc}>{a.TenKhuVuc}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Địa chỉ chi tiết</label>
                <input
                  type="text"
                  value={formData.diaChiChiTiet}
                  onChange={(e) => setFormData({ ...formData, diaChiChiTiet: e.target.value })}
                  placeholder="Số nhà, ngõ, đường, phường..."
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Diện tích (m²)</label>
                  <input type="number" min="5" value={formData.dienTich} onChange={(e) => setFormData({ ...formData, dienTich: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Tối đa (người)</label>
                  <input type="number" min="1" max="8" value={formData.soNguoiToiDa} onChange={(e) => setFormData({ ...formData, soNguoiToiDa: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Vĩ độ (tuỳ chọn)</label>
                  <input type="number" step="0.0001" value={formData.viDo} onChange={(e) => setFormData({ ...formData, viDo: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Kinh độ (tuỳ chọn)</label>
                  <input type="number" step="0.0001" value={formData.kinhDo} onChange={(e) => setFormData({ ...formData, kinhDo: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)]" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#1b1b4d] mb-1">Mô tả phòng & thông tin PCCC (nếu có)</label>
                <textarea rows={3} value={formData.moTa} onChange={(e) => setFormData({ ...formData, moTa: e.target.value })} className="w-full p-3 rounded-xl border border-[rgba(27,27,77,0.18)]" placeholder="Nội thất, giờ giấc, lối thoát hiểm..." />
              </div>
              <div>
                <span className="block font-semibold text-[#1b1b4d] mb-1.5">Tiện ích sẵn có</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {categories.amenities.map((am) => (
                    <label key={am.MaTienIch} className="flex items-center gap-2 p-2 rounded-lg bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.tienIchIds.includes(am.MaTienIch)}
                        onChange={() => {
                          const next = formData.tienIchIds.includes(am.MaTienIch)
                            ? formData.tienIchIds.filter((i) => i !== am.MaTienIch)
                            : [...formData.tienIchIds, am.MaTienIch];
                          setFormData({ ...formData, tienIchIds: next });
                        }}
                      />
                      <span className="truncate">{am.TenTienIch}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Giá thuê hàng tháng (đ)</label>
                  <input type="number" min="0" step="50000" value={formData.giaThue} onChange={(e) => setFormData({ ...formData, giaThue: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Tiền cọc hoàn lại (đ)</label>
                  <input type="number" min="0" step="50000" value={formData.tienCoc} onChange={(e) => setFormData({ ...formData, tienCoc: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#f2f4f1] p-3.5 rounded-xl border border-[rgba(27,27,77,0.1)]">
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Tiền điện & Đơn vị</label>
                  <div className="flex gap-2">
                    <input type="number" min="0" value={formData.giaDien} onChange={(e) => setFormData({ ...formData, giaDien: e.target.value })} disabled={formData.donViDien === 'MIEN_PHI'} className="w-1/2 h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white font-mono" />
                    <select value={formData.donViDien} onChange={(e) => setFormData({ ...formData, donViDien: e.target.value })} className="w-1/2 h-9 px-2 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-xs">
                      <option value="THEO_KWH">đ/kWh</option>
                      <option value="MIEN_PHI">Miễn phí / Trọn gói</option>
                      <option value="CHUA_RO">Chưa rõ</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Tiền nước & Đơn vị</label>
                  <div className="flex gap-2">
                    <input type="number" min="0" value={formData.giaNuoc} onChange={(e) => setFormData({ ...formData, giaNuoc: e.target.value })} disabled={formData.donViNuoc === 'MIEN_PHI'} className="w-1/2 h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white font-mono" />
                    <select value={formData.donViNuoc} onChange={(e) => setFormData({ ...formData, donViNuoc: e.target.value })} className="w-1/2 h-9 px-2 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-xs">
                      <option value="THEO_M3">đ/m³</option>
                      <option value="THEO_NGUOI">đ/người/tháng</option>
                      <option value="THEO_PHONG">đ/phòng/tháng</option>
                      <option value="MIEN_PHI">Miễn phí</option>
                      <option value="CHUA_RO">Chưa rõ</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Phí dịch vụ & Đơn vị</label>
                  <div className="flex gap-2">
                    <input type="number" min="0" value={formData.phiDichVu} onChange={(e) => setFormData({ ...formData, phiDichVu: e.target.value })} disabled={formData.donViPhiDichVu === 'MIEN_PHI'} className="w-1/2 h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white font-mono" />
                    <select value={formData.donViPhiDichVu} onChange={(e) => setFormData({ ...formData, donViPhiDichVu: e.target.value })} className="w-1/2 h-9 px-2 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-xs">
                      <option value="THEO_PHONG">đ/phòng/tháng</option>
                      <option value="THEO_NGUOI">đ/người/tháng</option>
                      <option value="MIEN_PHI">Miễn phí</option>
                      <option value="CHUA_RO">Chưa rõ</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#1b1b4d] mb-1">Phí gửi xe & Đơn vị</label>
                  <div className="flex gap-2">
                    <input type="number" min="0" value={formData.phiGuiXe} onChange={(e) => setFormData({ ...formData, phiGuiXe: e.target.value })} disabled={formData.donViGuiXe === 'MIEN_PHI'} className="w-1/2 h-9 px-2.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white font-mono" />
                    <select value={formData.donViGuiXe} onChange={(e) => setFormData({ ...formData, donViGuiXe: e.target.value })} className="w-1/2 h-9 px-2 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-xs">
                      <option value="THEO_XE">đ/xe/tháng</option>
                      <option value="THEO_PHONG">đ/phòng/tháng</option>
                      <option value="MIEN_PHI">Miễn phí</option>
                      <option value="CHUA_RO">Chưa rõ</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#15162e]">
                    Ảnh thật của phòng ({formData.hinhAnhUrls.length}/10 ảnh — cần 3–10 ảnh khi gửi duyệt)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1b1b4d] text-white text-xs font-semibold cursor-pointer hover:bg-[#2a2a66]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImgs ? 'Đang tải lên...' : 'Tải ảnh từ máy'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleUploadFiles} className="hidden" />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    placeholder="Hoặc dán đường dẫn ảnh thật (https://...)"
                    className="flex-1 h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] text-xs"
                  />
                  <button type="button" onClick={handleAddImageUrl} className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] text-xs font-semibold">
                    Thêm URL
                  </button>
                </div>

                {formData.hinhAnhUrls.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {formData.hinhAnhUrls.map((url, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-[rgba(27,27,77,0.1)] bg-[#e8ece6]">
                        <img src={url} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setFormData((p) => ({ ...p, hinhAnhUrls: p.hinhAnhUrls.filter((_, i) => i !== idx) }))}
                          aria-label="Xóa ảnh"
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#1b1b4d]/75 text-white flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-2">
                <p><strong>Tiêu đề:</strong> {formData.tieuDe || 'Chưa nhập'}</p>
                <p><strong>Địa chỉ:</strong> {formData.diaChiChiTiet || 'Chưa nhập'}</p>
                <p><strong>Giá thuê:</strong> {formatVndPrice(formData.giaThue)}/tháng · <strong>Cọc:</strong> {formData.tienCoc ? formatVndPrice(formData.tienCoc) : 'Chưa ghi'}</p>
                <p><strong>Đơn vị phí:</strong> Điện ({formData.donViDien}), Nước ({formData.donViNuoc}), Dịch vụ ({formData.donViPhiDichVu}), Gửi xe ({formData.donViGuiXe})</p>
                <p><strong>Số ảnh đính kèm:</strong> {formData.hinhAnhUrls.length} ảnh</p>
              </div>
              {formData.hinhAnhUrls.length < 3 && (
                <p className="text-xs text-[#9a5b00] bg-[#ffe58c]/55 p-3 rounded-xl border border-[rgba(154,91,0,0.22)]">
                  Hiện có {formData.hinhAnhUrls.length} ảnh. Bạn có thể bấm <strong>Lưu bản nháp</strong> ngay, hoặc quay lại Bước 2 bổ sung đủ tối thiểu 3 ảnh trước khi gửi duyệt.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep(step - 1) : setActiveTab('listings'))}
              className="h-10 px-4 rounded-xl border border-[rgba(27,27,77,0.18)] text-[#1b1b4d] text-xs font-semibold"
            >
              {step > 1 ? 'Quay lại' : 'Hủy'}
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={submittingForm}
                onClick={() => handleSaveListing('NHAP')}
                className="h-10 px-4 rounded-xl border border-[rgba(27,27,77,0.18)] text-[#15162e] text-xs font-semibold hover:bg-[#f2f4f1]"
              >
                Lưu bản nháp
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="h-10 px-5 rounded-xl bg-[#1b1b4d] text-white text-xs font-semibold"
                >
                  Tiếp theo
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submittingForm}
                  onClick={() => handleSaveListing('CHO_DUYET')}
                  className="h-10 px-5 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
                >
                  {submittingForm ? 'Đang gửi...' : 'Gửi duyệt tin'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
