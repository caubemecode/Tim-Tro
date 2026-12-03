import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Download,
  RefreshCw,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import api from '../services/api';
import { formatVndPrice } from '../components/rooms/RoomCard';

const LISTING_STATUS_LABEL = {
  DA_DUYET: { text: 'Đang hiển thị', cls: 'bg-[#ecfbcf] text-[#0e3a2c] border-[rgba(14,58,44,0.18)]' },
  CHO_DUYET: { text: 'Chờ duyệt', cls: 'bg-[#ffe58c]/55 text-[#9a5b00] border-[rgba(154,91,0,0.22)]' },
  BI_TU_CHOI: { text: 'Đã từ chối', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  VI_PHAM: { text: 'Ẩn vi phạm', cls: 'bg-rose-50 text-rose-800 border-rose-300' },
  TAM_AN: { text: 'Tạm ẩn', cls: 'bg-[#e8ece6] text-[#1b1b4d] border-[rgba(27,27,77,0.1)]' },
  NHAP: { text: 'Bản nháp', cls: 'bg-[#e8ece6] text-[#545a6b] border-[rgba(27,27,77,0.1)]' },
};

const UPGRADE_STATUS_LABEL = {
  CHO_DUYET: 'Chờ duyệt',
  DA_DUYET: 'Đã duyệt',
  TU_CHOI: 'Đã từ chối',
  BI_TU_CHOI: 'Đã từ chối',
};

const CAMPAIGN_STATUS_LABEL = {
  DANG_HOAT_DONG: 'Đang mở',
  CHO_DUYET: 'Chờ duyệt',
  TAM_DUNG: 'Tạm dừng',
  TU_CHOI: 'Từ chối',
  KET_THUC: 'Đã kết thúc',
};

const CLAIM_STATUS_LABEL = {
  DANG_GIU: 'Đang giữ suất',
  CHO_DOI_SOAT: 'Chờ hai bên xác nhận',
  DA_DUNG: 'Đã áp dụng ưu đãi',
  DA_HUY: 'Đã hủy',
  HET_HAN: 'Hết hạn',
  TRANH_CHAP: 'Đang khiếu nại',
};

const USER_STATUS_LABEL = {
  HOAT_DONG: 'Đang hoạt động',
  KHOA: 'Đã khóa',
  CHO_XAC_MINH: 'Chờ xác minh email',
};

const REPORT_STATUS_LABEL = {
  CHO_XU_LY: 'Chờ kiểm tra',
  DA_XU_LY: 'Đã xử lý',
  TU_CHOI: 'Đã đóng',
};

const AUDIT_ENTITY_LABEL = {
  TIN_DANG: 'Tin đăng',
  YEUCAU_CHUTRO: 'Hồ sơ chủ trọ',
  NGUOIDUNG: 'Tài khoản',
  CHIEN_DICH: 'Chương trình ưu đãi',
  YEU_CAU: 'Phiếu ưu đãi',
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('listings');
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [listingStatusFilter, setListingStatusFilter] = useState('');
  const [listingSearch, setListingSearch] = useState('');

  const [landlordRequests, setLandlordRequests] = useState([]);
  const [voucherData, setVoucherData] = useState({ summary: {}, campaigns: [], claims: [], auditLogs: [] });
  const [voucherClaimFilter, setVoucherClaimFilter] = useState('');
  const [voucherCodeSearch, setVoucherCodeSearch] = useState('');

  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [configGroups, setConfigGroups] = useState({ pricing: [], roommates: [], chatbot: [], general: [] });
  const [configDraft, setConfigDraft] = useState({});

  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [reasonModal, setReasonModal] = useState(null);
  const [reasonInput, setReasonInput] = useState('');

  const loadAll = async () => {
    try {
      const [sRes, lRes, lrRes, vRes, uRes, rRes, logRes, cfgRes] = await Promise.all([
        api.get('/admin/statistics'),
        api.get(`/admin/listings?status=${encodeURIComponent(listingStatusFilter)}&search=${encodeURIComponent(listingSearch)}`),
        api.get('/admin/landlord-requests'),
        api.get(`/vouchers/admin/overview?status=${encodeURIComponent(voucherClaimFilter)}&code=${encodeURIComponent(voucherCodeSearch)}`),
        api.get(`/admin/users?search=${encodeURIComponent(userSearch)}`),
        api.get('/admin/reports'),
        api.get('/admin/audit-logs'),
        api.get('/admin/configs'),
      ]);
      if (sRes.data?.success) setStats(sRes.data.data);
      if (lRes.data?.success) setListings(lRes.data.listings || []);
      if (lrRes.data?.success) setLandlordRequests(lrRes.data.requests || []);
      if (vRes.data?.success) setVoucherData(vRes.data);
      if (uRes.data?.success) setUsers(uRes.data.users || []);
      if (rRes.data?.success) setReports(rRes.data.reports || []);
      if (logRes.data?.success) setAuditLogs(logRes.data.logs || []);
      if (cfgRes.data?.success) {
        setConfigGroups(cfgRes.data.groups || {});
        const map = {};
        (cfgRes.data.configs || []).forEach((c) => {
          map[c.MaCauHinh] = c.GiaTri;
        });
        setConfigDraft(map);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa tải được dữ liệu quản trị.' });
    }
  };

  useEffect(() => {
    loadAll();
  }, [listingStatusFilter, voucherClaimFilter]);

  const openReasonDialog = (title, placeholder, onSubmit) => {
    setReasonInput('');
    setReasonModal({ title, placeholder, onSubmit });
  };

  const handleDirectChat = async (peerUserId, maTin = null) => {
    try {
      const res = await api.post('/messages/start', { peerUserId, maTin });
      if (res.data?.success && res.data.conversationId) {
        navigate(`/profile?tab=messages&conv=${res.data.conversationId}`);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa mở được hộp thoại nhắn tin.' });
    }
  };

  const moderateListing = async (maTin, action, reason = null) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/admin/listings/${maTin}/moderate`, { action, reason });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được kiểm duyệt tin.' });
    }
  };

  const moderateLandlordReq = async (reqId, action, reason = null) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/admin/landlord-requests/${reqId}`, { action, reason });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xử lý được hồ sơ chủ trọ.' });
    }
  };

  const updateCampaignStatus = async (cid, status, reason = null) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/vouchers/admin/campaigns/${cid}/status`, { status, reason });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được chương trình.' });
    }
  };

  const resolveDispute = async (claimId, resolution, note) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/vouchers/admin/claims/${claimId}/resolve`, { resolution, note });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xử lý được khiếu nại.' });
    }
  };

  const resolveReport = async (reportId, status, ketQua) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/admin/reports/${reportId}`, { status, ketQua });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xử lý được báo cáo vi phạm.' });
    }
  };

  const toggleUserLock = async (userId, nextStatus, reason) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/admin/users/${userId}/status`, { status: nextStatus, reason });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được tài khoản.' });
    }
  };

  const saveConfigGroup = async (items) => {
    setFeedback({ type: '', text: '' });
    try {
      const configs = items.map((i) => ({ MaCauHinh: i.MaCauHinh, GiaTri: configDraft[i.MaCauHinh] }));
      const res = await api.put('/admin/configs', { configs });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa lưu được cấu hình.' });
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/vouchers/admin/export-csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'safestay-uu-dai-thang-dau.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setFeedback({ type: 'error', text: 'Chưa xuất được file CSV.' });
    }
  };

  const pendingReportsCount = reports.filter((r) => r.TrangThai === 'CHO_XU_LY').length;

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead bg-[#c8dbf8] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[clamp(28px,3.6vw,44px)] text-[#1b1b4d] leading-none">
            Quản trị vận hành
          </h1>
          <p className="text-sm text-[#1b1b4d]/80 mt-2 max-w-[56ch]">
            Duyệt tin phòng, xác minh chủ trọ, xử lý báo cáo tin sai thực tế và phân xử khiếu nại ưu đãi tháng đầu.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-end">
          <Link to="/profile?tab=messages" className="ss-chip">
            <MessageSquare className="w-3.5 h-3.5 text-[#0e3a2c]" />
            <span>Tin nhắn</span>
          </Link>
          <button type="button" onClick={loadAll} className="ss-chip">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => {
              setListingStatusFilter('CHO_DUYET');
              setActiveTab('listings');
            }}
            className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]"
          >
            <span className="text-xs text-[#6b7182]">Tin chờ duyệt</span>
            <strong className="block text-2xl font-bold text-amber-700 mt-1">{stats.listings.pending || 0}</strong>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('landlord_requests')}
            className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]"
          >
            <span className="text-xs text-[#6b7182]">Hồ sơ chủ trọ chờ duyệt</span>
            <strong className="block text-2xl font-bold text-[#0e3a2c] mt-1">{stats.landlordRequestsPending || 0}</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              setVoucherClaimFilter('TRANH_CHAP');
              setActiveTab('vouchers');
            }}
            className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]"
          >
            <span className="text-xs text-[#6b7182]">Khiếu nại ưu đãi</span>
            <strong className="block text-2xl font-bold text-rose-700 mt-1">{stats.vouchers.disputedClaims || 0}</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              setVoucherClaimFilter('DA_DUNG');
              setActiveTab('vouchers');
            }}
            className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]"
          >
            <span className="text-xs text-[#6b7182]">Tiền giảm đã áp dụng</span>
            <strong className="block text-lg font-bold font-mono text-[#0e3a2c] mt-1">
              {formatVndPrice(stats.vouchers.confirmedDiscountVnd || 0)}
            </strong>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="text-left bg-white p-4 rounded-2xl border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d]"
          >
            <span className="text-xs text-[#6b7182]">Tổng tài khoản</span>
            <strong className="block text-2xl font-bold text-[#1b1b4d] mt-1">{stats.users.total || 0}</strong>
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
        {[
          { id: 'listings', label: 'Duyệt tin đăng' },
          { id: 'landlord_requests', label: `Duyệt chủ trọ (${landlordRequests.filter((r) => r.TrangThai === 'CHO_DUYET').length})` },
          { id: 'vouchers', label: 'Ưu đãi & Khiếu nại' },
          { id: 'reports', label: `Báo cáo vi phạm (${pendingReportsCount})` },
          { id: 'users', label: 'Tài khoản' },
          { id: 'configs', label: 'Cấu hình' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-2 rounded-xl border ${
              activeTab === t.id ? 'bg-[#1b1b4d] text-white border-[#1b1b4d]' : 'bg-white text-[#1b1b4d] border-[rgba(27,27,77,0.1)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback.text && (
        <div
          role="alert"
          className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-start gap-2 ${
            feedback.type === 'success' ? 'bg-[#ecfbcf] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {activeTab === 'listings' && (
        <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] overflow-hidden">
          <div className="p-4 border-b border-[rgba(27,27,77,0.1)] flex flex-wrap items-center gap-2.5 text-xs">
            <select
              value={listingStatusFilter}
              onChange={(e) => setListingStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white font-medium"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="CHO_DUYET">Chờ duyệt</option>
              <option value="DA_DUYET">Đang hiển thị</option>
              <option value="BI_TU_CHOI">Đã từ chối</option>
              <option value="VI_PHAM">Ẩn vi phạm</option>
              <option value="NHAP">Bản nháp</option>
            </select>
            <input
              type="text"
              value={listingSearch}
              onChange={(e) => setListingSearch(e.target.value)}
              placeholder="Tìm theo mã tin, tiêu đề, chủ trọ..."
              className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] flex-1 min-w-[200px]"
            />
            <button type="button" onClick={loadAll} className="h-9 px-3.5 rounded-xl bg-[#1b1b4d] text-white font-semibold">
              Lọc
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-[#f2f4f1] border-b border-[rgba(27,27,77,0.1)] text-[#545a6b]">
                <tr>
                  <th className="p-3.5">Mã & Tin đăng</th>
                  <th className="p-3.5">Chủ trọ</th>
                  <th className="p-3.5">Giá thuê</th>
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listings.map((r) => {
                  const st = LISTING_STATUS_LABEL[r.TrangThai] || { text: r.TrangThai, cls: 'bg-[#e8ece6] text-[#1b1b4d] border-[rgba(27,27,77,0.1)]' };
                  return (
                    <tr key={r.MaTin}>
                      <td className="p-3.5">
                        <Link to={`/rooms/${r.MaTin}`} className="font-bold text-[#1b1b4d] hover:text-[#0e3a2c] inline-flex items-center gap-1">
                          <span>#{r.MaTin} · {r.TieuDe}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                        </Link>
                        <span className="block text-[#6b7182]">{r.DiaChiChiTiet} · {r.SoAnh || 0} ảnh · {r.PhongTrong ? 'Còn phòng' : 'Hết phòng'}</span>
                        {r.LyDoTuChoi && <span className="block text-rose-700 mt-0.5">Ghi chú: {r.LyDoTuChoi}</span>}
                      </td>
                      <td className="p-3.5">
                        <span className="font-semibold block">{r.TenChuTro}</span>
                        <span className="text-[#6b7182]">{r.SdtChuTro || r.EmailChuTro}</span>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-[#0e3a2c]">{formatVndPrice(r.GiaThue)}</td>
                      <td className="p-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full border font-semibold whitespace-nowrap ${st.cls}`}>{st.text}</span>
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleDirectChat(r.MaChutro, r.MaTin)}
                          className="px-2.5 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] text-[#1b1b4d] hover:border-[#1b1b4d] font-semibold"
                        >
                          Nhắn chủ
                        </button>
                        {r.TrangThai !== 'DA_DUYET' && (
                          <button type="button" onClick={() => moderateListing(r.MaTin, 'APPROVE')} className="px-2.5 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                            Duyệt
                          </button>
                        )}
                        {r.TrangThai === 'CHO_DUYET' && (
                          <button
                            type="button"
                            onClick={() => openReasonDialog(`Từ chối tin #${r.MaTin}`, 'Nhập lý do từ chối gửi chủ trọ...', (rsn) => moderateListing(r.MaTin, 'REJECT', rsn))}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                          >
                            Từ chối
                          </button>
                        )}
                        {r.TrangThai === 'DA_DUYET' && (
                          <button
                            type="button"
                            onClick={() => openReasonDialog(`Ẩn vi phạm tin #${r.MaTin}`, 'Nhập lý do vi phạm (sẽ đưa các ưu đãi đang mở sang khiếu nại)...', (rsn) => moderateListing(r.MaTin, 'HIDE_VIOLATION', rsn))}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                          >
                            Ẩn vi phạm
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'landlord_requests' && (
        <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3 text-xs">
          <h2 className="text-base font-bold text-[#1b1b4d]">Hồ sơ đăng ký làm Chủ trọ</h2>
          {landlordRequests.length === 0 ? (
            <p className="text-[#6b7182]">Chưa có hồ sơ đăng ký nào.</p>
          ) : (
            landlordRequests.map((reqItem) => (
              <div key={reqItem.MaYeuCau} className="p-4 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-bold text-[#1b1b4d]">
                    {reqItem.HoTen} ({reqItem.Email}) ·{' '}
                    <span className="text-[#0e3a2c]">{UPGRADE_STATUS_LABEL[reqItem.TrangThai] || reqItem.TrangThai}</span>
                  </p>
                  <p className="text-[#1b1b4d]">CCCD: {reqItem.SoCCCD} · SĐT: {reqItem.SoDienThoaiLienHe} · Địa chỉ trọ: {reqItem.DiaChiNhaTro}</p>
                  {reqItem.GhiChu && <p className="text-[#6b7182]">Ghi chú: {reqItem.GhiChu}</p>}
                  {reqItem.LyDoTuChoi && <p className="text-rose-700">Lý do từ chối: {reqItem.LyDoTuChoi}</p>}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDirectChat(reqItem.MaNguoiDung)}
                    className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold"
                  >
                    Nhắn trao đổi
                  </button>
                  {reqItem.TrangThai === 'CHO_DUYET' && (
                    <>
                      <button type="button" onClick={() => moderateLandlordReq(reqItem.MaYeuCau, 'APPROVE')} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                        Duyệt lên Chủ trọ
                      </button>
                      <button
                        type="button"
                        onClick={() => openReasonDialog('Từ chối hồ sơ chủ trọ', 'Nhập lý do từ chối...', (rsn) => moderateLandlordReq(reqItem.MaYeuCau, 'REJECT', rsn))}
                        className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'vouchers' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1b1b4d]">Chương trình ưu đãi tháng đầu</h2>
            {(voucherData.campaigns || []).map((c) => (
              <div key={c.MaUuDai} className="p-3.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#1b1b4d]">
                    {c.MaCode} — {c.TenUuDai} · <span className="text-[#0e3a2c]">{CAMPAIGN_STATUS_LABEL[c.TrangThai] || c.TrangThai}</span>
                  </p>
                  <p className="text-[#545a6b]">
                    Người tạo: {c.TenNguoiTao} · Suất đã giữ: {c.SoSuatDaGiu}/{c.TongSoSuat} · Đã áp dụng: {c.SoSuatDaDung} · Phòng tham gia: {c.SoPhongApDung}
                  </p>
                  {c.LyDoQuanTri && <p className="text-[#6b7182]">Ghi chú quản trị: {c.LyDoQuanTri}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {c.TrangThai !== 'DANG_HOAT_DONG' && (
                    <button type="button" onClick={() => updateCampaignStatus(c.MaUuDai, 'DANG_HOAT_DONG', 'Quản trị duyệt mở chương trình')} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">
                      Duyệt / Mở lại
                    </button>
                  )}
                  {c.TrangThai === 'DANG_HOAT_DONG' && (
                    <button
                      type="button"
                      onClick={() => openReasonDialog(`Tạm dừng mã ${c.MaCode}`, 'Nhập lý do tạm dừng (vẫn giữ hiệu lực các suất khách đã lấy)...', (rsn) => updateCampaignStatus(c.MaUuDai, 'TAM_DUNG', rsn))}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 bg-[#ffe58c]/55 text-[#1b1b4d] font-semibold"
                    >
                      Tạm dừng
                    </button>
                  )}
                  {c.TrangThai === 'CHO_DUYET' && (
                    <button
                      type="button"
                      onClick={() => openReasonDialog(`Từ chối mã ${c.MaCode}`, 'Nhập lý do từ chối...', (rsn) => updateCampaignStatus(c.MaUuDai, 'TU_CHOI', rsn))}
                      className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                    >
                      Từ chối
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1b1b4d]">Theo dõi lượt ưu đãi & Khiếu nại số tiền</h2>
              <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[rgba(27,27,77,0.18)] text-[#15162e] font-semibold hover:border-[#1b1b4d]">
                <Download className="w-3.5 h-3.5" /> Xuất danh sách CSV
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <select value={voucherClaimFilter} onChange={(e) => setVoucherClaimFilter(e.target.value)} className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] bg-white">
                <option value="">Tất cả trạng thái</option>
                <option value="TRANH_CHAP">Đang khiếu nại</option>
                <option value="CHO_DOI_SOAT">Chờ hai bên xác nhận</option>
                <option value="DANG_GIU">Đang giữ suất</option>
                <option value="DA_DUNG">Đã áp dụng ưu đãi</option>
                <option value="DA_HUY">Đã hủy</option>
                <option value="HET_HAN">Hết hạn</option>
              </select>
              <input
                type="text"
                value={voucherCodeSearch}
                onChange={(e) => setVoucherCodeSearch(e.target.value)}
                placeholder="Tìm mã tham chiếu, mã tin..."
                className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] flex-1 min-w-[200px]"
              />
              <button type="button" onClick={loadAll} className="h-9 px-3.5 rounded-xl bg-[#1b1b4d] text-white font-semibold">Lọc</button>
            </div>

            {(voucherData.claims || []).length === 0 ? (
              <p className="text-[#6b7182]">Không có phiếu ưu đãi nào khớp bộ lọc.</p>
            ) : (
              voucherData.claims.map((c) => (
                <div key={c.MaYeuCau} className="p-3.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1b1b4d]">
                      <span className="font-mono text-[#0e3a2c]">{c.MaThamChieu}</span> · Mã {c.MaCode} ·{' '}
                      <Link to={`/rooms/${c.MaTin}`} className="hover:underline text-[#0e3a2c]">Phòng #{c.MaTin}</Link>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[rgba(27,27,77,0.1)] font-semibold">
                      {CLAIM_STATUS_LABEL[c.TrangThai] || c.TrangThai}
                    </span>
                  </div>
                  <p className="text-[#1b1b4d]">
                    Khách hàng: {c.TenNguoiThue} · Chủ trọ: {c.TenChuTro} · Giảm cam kết: <strong className="font-mono">{formatVndPrice(c.SoTienGiam)}</strong>
                  </p>
                  {c.LyDoTranhChap && <p className="text-rose-700">Nội dung khiếu nại: {c.LyDoTranhChap}</p>}
                  {c.KetQuaXuLyQuanTri && <p className="text-[#0e3a2c]">Kết quả xử lý: {c.KetQuaXuLyQuanTri}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDirectChat(c.MaNguoiThue, c.MaTin)}
                      className="px-2.5 py-1 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold"
                    >
                      Nhắn khách hàng
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDirectChat(c.MaChutro, c.MaTin)}
                      className="px-2.5 py-1 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold"
                    >
                      Nhắn chủ trọ
                    </button>
                    {c.TrangThai === 'TRANH_CHAP' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openReasonDialog(`Chốt Đã áp dụng cho ${c.MaThamChieu}`, 'Ghi rõ kết quả làm việc với hai bên...', (note) => resolveDispute(c.MaYeuCau, 'DA_DUNG', note))}
                          className="px-3 py-1 rounded-lg bg-[#0e3a2c] text-white font-semibold"
                        >
                          Chốt Đã áp dụng
                        </button>
                        <button
                          type="button"
                          onClick={() => openReasonDialog(`Hủy & hoàn suất ${c.MaThamChieu}`, 'Ghi rõ lý do hủy...', (note) => resolveDispute(c.MaYeuCau, 'DA_HUY', note))}
                          className="px-3 py-1 rounded-lg border border-rose-300 text-rose-700 font-semibold"
                        >
                          Hủy & hoàn suất
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] overflow-hidden text-xs">
          <div className="p-4 border-b border-[rgba(27,27,77,0.1)] flex gap-2">
            <input type="text" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Tìm tên, email, số điện thoại..." className="h-9 px-3 rounded-xl border border-[rgba(27,27,77,0.18)] flex-1" />
            <button type="button" onClick={loadAll} className="h-9 px-4 rounded-xl bg-[#1b1b4d] text-white font-semibold">Tìm</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[660px]">
              <thead className="bg-[#f2f4f1] border-b border-[rgba(27,27,77,0.1)] text-[#545a6b]">
                <tr>
                  <th className="p-3.5">Tài khoản</th>
                  <th className="p-3.5">Phân quyền</th>
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.MaNguoiDung}>
                    <td className="p-3.5">
                      <span className="font-bold text-[#1b1b4d] block">#{u.MaNguoiDung} · {u.HoTen}</span>
                      <span className="text-[#6b7182]">{u.Email} {u.SoDienThoai ? `· ${u.SoDienThoai}` : ''}</span>
                    </td>
                    <td className="p-3.5 font-semibold">{u.VaiTro === 'SINHVIEN' ? 'Khách hàng' : u.VaiTro === 'CHUTRO' ? 'Chủ trọ' : 'Quản trị viên'}</td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full font-semibold ${u.TrangThai === 'KHOA' ? 'bg-rose-50 text-rose-700' : 'bg-[#ecfbcf] text-[#0e3a2c]'}`}>
                        {USER_STATUS_LABEL[u.TrangThai] || u.TrangThai}
                      </span>
                    </td>
                    <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                      {u.VaiTro !== 'QUANTRIVIEN' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDirectChat(u.MaNguoiDung)}
                            className="px-2.5 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] font-semibold text-[#1b1b4d]"
                          >
                            Nhắn tin
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              u.TrangThai === 'KHOA'
                                ? toggleUserLock(u.MaNguoiDung, 'HOAT_DONG', 'Mở khóa tài khoản')
                                : openReasonDialog(`Khóa tài khoản ${u.Email}`, 'Nhập lý do khóa tài khoản...', (rsn) => toggleUserLock(u.MaNguoiDung, 'KHOA', rsn))
                            }
                            className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] font-semibold"
                          >
                            {u.TrangThai === 'KHOA' ? 'Mở khóa' : 'Khóa'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1b1b4d]">Báo cáo từ khách hàng ({reports.length})</h2>
            {reports.length === 0 ? (
              <p className="text-[#6b7182]">Chưa có báo cáo vi phạm nào.</p>
            ) : (
              reports.map((r) => (
                <div key={r.MaBaoCao} className="p-3.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#1b1b4d]">{r.LyDo}</p>
                    <span className={`px-2 py-0.5 rounded-full font-semibold shrink-0 ${r.TrangThai === 'CHO_XU_LY' ? 'bg-[#ffe58c] text-[#1b1b4d]' : 'bg-slate-200 text-[#1b1b4d]'}`}>
                      {REPORT_STATUS_LABEL[r.TrangThai] || r.TrangThai}
                    </span>
                  </div>
                  {r.LoaiDoiTuong === 'TINDANG' && (
                    <Link to={`/rooms/${r.MaDoiTuong}`} className="text-[#0e3a2c] font-semibold hover:underline inline-flex items-center gap-1">
                      <span>Xem phòng #{r.MaDoiTuong} {r.TenTinDang ? `— ${r.TenTinDang}` : ''}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  <p className="text-[#6b7182]">Người gửi: {r.TenNguoiBaoCao} ({r.EmailNguoiBaoCao})</p>
                  {r.GhiChuXuLy && <p className="text-[#0e3a2c]">Kết quả xử lý: {r.GhiChuXuLy}</p>}
                  {r.TrangThai === 'CHO_XU_LY' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openReasonDialog(`Xử lý báo cáo #${r.MaBaoCao}`, 'Nhập kết quả xử lý gửi phản hồi cho người báo cáo...', (note) => resolveReport(r.MaBaoCao, 'DA_XU_LY', note))}
                        className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold"
                      >
                        Đánh dấu đã xử lý
                      </button>
                      {r.LoaiDoiTuong === 'TINDANG' && (
                        <button
                          type="button"
                          onClick={() =>
                            openReasonDialog(`Ẩn vi phạm phòng #${r.MaDoiTuong}`, 'Nhập lý do ẩn tin vi phạm...', async (note) => {
                              await moderateListing(r.MaDoiTuong, 'HIDE_VIOLATION', note);
                              await resolveReport(r.MaBaoCao, 'DA_XU_LY', `Đã ẩn tin vi phạm: ${note}`);
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-semibold"
                        >
                          Ẩn tin vi phạm
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openReasonDialog(`Đóng báo cáo #${r.MaBaoCao}`, 'Ghi rõ lý do đóng báo cáo...', (note) => resolveReport(r.MaBaoCao, 'TU_CHOI', note))}
                        className="px-3 py-1.5 rounded-lg border border-[rgba(27,27,77,0.18)] bg-white text-[#1b1b4d] font-semibold"
                      >
                        Đóng báo cáo
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1b1b4d]">Nhật ký thao tác quản trị</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.Id} className="p-2.5 rounded-xl bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)]">
                  <p className="font-semibold text-[#1b1b4d]">
                    {AUDIT_ENTITY_LABEL[log.LoaiDoiTuong] || log.LoaiDoiTuong} #{log.MaDoiTuong}:{' '}
                    {log.TrangThaiCu || 'Mới'} → {log.TrangThaiMoi}
                  </p>
                  <p className="text-[#545a6b]">{log.LyDo}</p>
                  <p className="text-[11px] text-[#6b7182]">
                    Thực hiện bởi: {log.TenNguoiThucHien || 'Hệ thống'} · {new Date(log.NgayTao).toLocaleString('vi-VN')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'configs' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          {[
            { key: 'pricing', title: 'Đơn giá tham khảo & Ưu đãi' },
            { key: 'roommates', title: 'Tiêu chí ghép phòng' },
            { key: 'chatbot', title: 'Hạn mức Hỏi về phòng' },
          ].map((grp) => {
            const items = configGroups[grp.key] || [];
            return (
              <div key={grp.key} className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#1b1b4d]">{grp.title}</h2>
                {items.map((item) => (
                  <div key={item.MaCauHinh}>
                    <label className="block font-medium text-[#1b1b4d] mb-1">{item.MoTa || item.MaCauHinh}</label>
                    <input
                      type="text"
                      value={configDraft[item.MaCauHinh] ?? ''}
                      onChange={(e) => setConfigDraft({ ...configDraft, [item.MaCauHinh]: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[rgba(27,27,77,0.18)] font-mono"
                    />
                  </div>
                ))}
                <button type="button" onClick={() => saveConfigGroup(items)} className="h-9 px-4 rounded-xl bg-[#1b1b4d] text-white font-semibold">
                  Lưu cài đặt
                </button>
              </div>
            );
          })}
        </div>
      )}

      {reasonModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-[#1b1b4d]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 border border-[rgba(27,27,77,0.1)] shadow-2xl">
            <h3 className="text-base font-bold text-[#1b1b4d]">{reasonModal.title}</h3>
            <textarea
              rows={3}
              required
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={reasonModal.placeholder}
              className="w-full p-3 rounded-xl border border-[rgba(27,27,77,0.18)] text-xs sm:text-sm"
            />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setReasonModal(null)} className="px-4 py-2 rounded-xl border border-[rgba(27,27,77,0.18)] text-xs font-semibold text-[#1b1b4d]">
                Hủy
              </button>
              <button
                type="button"
                disabled={reasonInput.trim().length < 3}
                onClick={() => {
                  const fn = reasonModal.onSubmit;
                  const val = reasonInput.trim();
                  setReasonModal(null);
                  fn(val);
                }}
                className="px-4 py-2 rounded-xl bg-[#1b1b4d] disabled:bg-slate-300 text-white text-xs font-semibold"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
