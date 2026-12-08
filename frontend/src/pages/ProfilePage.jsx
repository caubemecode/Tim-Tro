import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  User,
  Tag,
  Calendar,
  Heart,
  MessageSquare,
  Building2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Send,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import api from '../services/api';
import { useAuth, getRoleDisplayLabel } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';
import { GoogleLogoIcon, FacebookLogoIcon } from './LoginPage';
import { VoucherCatalogSection } from './VouchersPage';

const STATUS_LABELS = {
  DANG_GIU: { label: 'Chờ xác nhận thuê', cls: 'bg-[#eef8d9] text-[#0e3a2c] border-[rgba(14,58,44,0.2)]' },
  CHO_DOI_SOAT: { label: 'Chờ bên còn lại xác nhận', cls: 'bg-[#ffe9a8]/55 text-[#9a5b00] border-[rgba(154,91,0,0.22)]' },
  DA_DUNG: { label: 'Đã áp dụng ưu đãi', cls: 'bg-[#eef8d9] text-[#0e3a2c] border-[rgba(14,58,44,0.18)]' },
  DA_HUY: { label: 'Đã hủy', cls: 'bg-[#ebe8df] text-[#4a5650] border-[rgba(20,32,27,0.1)]' },
  HET_HAN: { label: 'Hết hạn giữ mã', cls: 'bg-[#ebe8df] text-[#4a5650] border-[rgba(20,32,27,0.1)]' },
  TRANH_CHAP: { label: 'Đang chờ quản trị kiểm tra', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

const APPT_LABELS = {
  CHO_XAC_NHAN: { label: 'Đang chờ chủ trọ', cls: 'bg-[#ffe9a8]/55 text-[#9a5b00]' },
  DA_XAC_NHAN: { label: 'Đã xác nhận', cls: 'bg-[#eef8d9] text-[#0e3a2c]' },
  DE_XUAT_GIO_KHAC: { label: 'Chủ trọ hẹn giờ khác', cls: 'bg-[#eef8d9] text-[#0e3a2c]' },
  DA_HOAN_THANH: { label: 'Đã xem phòng', cls: 'bg-[#ebe8df] text-[#14201b]' },
  DA_HUY: { label: 'Đã hủy', cls: 'bg-[#ebe8df] text-[#6b766f]' },
  TU_CHOI: { label: 'Chủ trọ từ chối', cls: 'bg-rose-50 text-rose-700' },
};

// Hồ sơ cá nhân, lịch xem, tin nhắn và đăng ký làm chủ trọ
export default function ProfilePage() {
  const {
    user,
    landlordRequest,
    isTenant,
    isLandlord,
    isAdmin,
    updateProfile,
    changePassword,
    completeOAuthToken,
    requestLandlord,
    refreshUser,
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultTab = isAdmin || isLandlord ? 'profile' : 'vouchers';
  const activeTab = searchParams.get('tab') || defaultTab;
  const initialConvId = searchParams.get('conv') ? parseInt(searchParams.get('conv'), 10) : null;

  const setTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const [hoTen, setHoTen] = useState('');
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [soDienThoai, setSoDienThoai] = useState('');
  const [loaiHoSo, setLoaiHoSo] = useState('SINHVIEN');
  const [maSinhVien, setMaSinhVien] = useState('');
  const [truongHoc, setTruongHoc] = useState('');
  const [nganhHoc, setNganhHoc] = useState('');
  const [soCCCDProfile, setSoCCCDProfile] = useState('');
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [pwdSaving, setPwdSaving] = useState(false);

  const [claims, setClaims] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [savedRooms, setSavedRooms] = useState([]);
  const [tabFeedback, setTabFeedback] = useState({ type: '', text: '' });
  const [disputeClaimId, setDisputeClaimId] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');

  const [landlordFullName, setLandlordFullName] = useState('');
  const [cccd, setCccd] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [houseAddress, setHouseAddress] = useState('');
  const [landlordNote, setLandlordNote] = useState('');
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [upgradeMsg, setUpgradeMsg] = useState({ type: '', text: '' });

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(initialConvId);
  const [convMessages, setConvMessages] = useState([]);
  const [newMsgText, setNewMsgText] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    if (user) {
      setHoTen(user.HoTen || '');
      setTenDangNhap(user.TenDangNhap || '');
      setSoDienThoai(user.SoDienThoai || '');
      setLoaiHoSo(user.LoaiHoSo || 'SINHVIEN');
      setMaSinhVien(user.MaSinhVien || '');
      setTruongHoc(user.TruongHoc || '');
      setNganhHoc(user.NganhHoc || '');
      setSoCCCDProfile(user.SoCCCD || '');
      setLandlordFullName(user.HoTen || '');
      setLandlordPhone(user.SoDienThoai || '');
    }
  }, [user]);

  useEffect(() => {
    const onMessage = async (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'SAFESTAY_OAUTH_RESULT') return;
      if (data.success && data.token) {
        await completeOAuthToken(data.token);
        setProfileMsg({ type: 'success', text: 'Đã liên kết phương thức đăng nhập thành công.' });
      } else if (data.message) {
        setProfileMsg({ type: 'error', text: data.message });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [completeOAuthToken]);

  const handleLinkSocial = (provider) => {
    setProfileMsg({ type: '', text: '' });
    const url = `/api/auth/oauth/${provider}?next=${encodeURIComponent('/profile?tab=profile')}`;
    const width = 480;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const popup = window.open(
      url,
      `safestay_link_${provider}`,
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = url;
    }
  };

  const loadWorkspaceData = async () => {
    try {
      const [vRes, aRes, sRes, cRes] = await Promise.all([
        api.get('/vouchers/my').catch(() => ({ data: { claims: [] } })),
        api.get('/appointments/my').catch(() => ({ data: { appointments: [] } })),
        api.get('/rooms/favorites/my').catch(() => ({ data: { rooms: [] } })),
        api.get('/messages/conversations').catch(() => ({ data: { conversations: [] } })),
      ]);
      setClaims(vRes.data?.claims || []);
      setAppointments(aRes.data?.appointments || []);
      setSavedRooms(sRes.data?.rooms || []);
      const convs = cRes.data?.conversations || [];
      setConversations(convs);
      if (!activeConvId && convs.length > 0) {
        setActiveConvId(convs[0].MaCuocTroChuyen);
      }
    } catch {
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'messages') return;
    const token = localStorage.getItem('safestay_token');
    if (!token) return;

    const socket = io('/', { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('receive_message', (msg) => {
      setConvMessages((prev) => {
        if (prev.some((m) => m.MaTinNhan === msg.MaTinNhan)) return prev;
        return [...prev, msg];
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'messages' || !activeConvId) return;
    api
      .get(`/messages/conversations/${activeConvId}`)
      .then((res) => {
        if (res.data?.success) setConvMessages(res.data.messages || []);
      })
      .catch(() => {});

    if (socketRef.current) {
      socketRef.current.emit('join_conversation', { conversationId: activeConvId });
    }
  }, [activeTab, activeConvId]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    setProfileSaving(true);
    try {
      const res = await updateProfile({
        hoTen,
        tenDangNhap,
        soDienThoai,
        loaiHoSo,
        maSinhVien,
        truongHoc,
        nganhHoc,
        soCCCD: soCCCDProfile,
      });
      if (res.success) setProfileMsg({ type: 'success', text: res.message });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.response?.data?.message || 'Chưa lưu được hồ sơ.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    setPwdSaving(true);
    try {
      const res = await changePassword(curPassword, newPassword);
      if (res.success) {
        setPwdMsg({ type: 'success', text: res.message });
        setCurPassword('');
        setNewPassword('');
      }
    } catch (err) {
      setPwdMsg({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được mật khẩu.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleConfirmVoucher = async (claim) => {
    setTabFeedback({ type: '', text: '' });
    try {
      const res = await api.post(`/vouchers/claims/${claim.MaYeuCau}/confirm`, {
        phienBanSoTien: claim.PhienBanSoTien,
        soTienGiamXacNhan: claim.SoTienGiam,
      });
      if (res.data?.success) {
        setTabFeedback({ type: 'success', text: res.data.message });
        loadWorkspaceData();
      }
    } catch (err) {
      setTabFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xác nhận được ưu đãi.' });
    }
  };

  const handleCancelVoucher = async (claimId) => {
    setTabFeedback({ type: '', text: '' });
    try {
      const res = await api.post(`/vouchers/claims/${claimId}/cancel`, {});
      if (res.data?.success) {
        setTabFeedback({ type: 'success', text: res.data.message });
        loadWorkspaceData();
      }
    } catch (err) {
      setTabFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa hủy được mã đã lưu.' });
    }
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    if (!disputeClaimId) return;
    setTabFeedback({ type: '', text: '' });
    try {
      const res = await api.post(`/vouchers/claims/${disputeClaimId}/dispute`, { lyDo: disputeReason });
      if (res.data?.success) {
        setTabFeedback({ type: 'success', text: res.data.message });
        setDisputeClaimId(null);
        setDisputeReason('');
        loadWorkspaceData();
      }
    } catch (err) {
      setTabFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được báo chênh lệch.' });
    }
  };

  const handleAppointmentAction = async (apptId, status) => {
    setTabFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/appointments/${apptId}/status`, { status });
      if (res.data?.success) {
        setTabFeedback({ type: 'success', text: res.data.message });
        loadWorkspaceData();
      }
    } catch (err) {
      setTabFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa cập nhật được lịch hẹn.' });
    }
  };

  const handleSendDirectMessage = async (e) => {
    e.preventDefault();
    const content = newMsgText.trim();
    if (!content || !activeConvId) return;
    setNewMsgText('');
    try {
      const res = await api.post(`/messages/conversations/${activeConvId}/send`, { content });
      if (res.data?.success && res.data.messageData) {
        setConvMessages((prev) =>
          prev.some((m) => m.MaTinNhan === res.data.messageData.MaTinNhan) ? prev : [...prev, res.data.messageData]
        );
      }
    } catch (err) {
      setTabFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được tin nhắn.' });
    }
  };

  const handleSubmitLandlordUpgrade = async (e) => {
    e.preventDefault();
    setUpgradeMsg({ type: '', text: '' });
    setUpgradeLoading(true);
    try {
      const res = await requestLandlord({
        hoTenChuTro: landlordFullName.trim(),
        soCCCD: cccd.trim(),
        soDienThoaiLienHe: landlordPhone.trim(),
        diaChiNhaTro: houseAddress.trim(),
        ghiChu: landlordNote.trim(),
      });
      if (res.success) {
        setUpgradeMsg({ type: 'success', text: res.message });
        setCccd('');
        setHouseAddress('');
        setLandlordNote('');
      }
    } catch (err) {
      setUpgradeMsg({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được yêu cầu làm chủ trọ.' });
    } finally {
      setUpgradeLoading(false);
    }
  };

  const tabs = [
    ...(!isAdmin ? [{ id: 'vouchers', label: `Mã giảm giá (${claims.length})`, icon: Tag }] : []),
    ...(!isAdmin ? [{ id: 'appointments', label: `Lịch xem (${appointments.length})`, icon: Calendar }] : []),
    { id: 'saved', label: `Đã lưu (${savedRooms.length})`, icon: Heart },
    { id: 'messages', label: `Tin nhắn (${conversations.length})`, icon: MessageSquare },
    { id: 'profile', label: 'Tài khoản & Bảo mật', icon: User },
    ...(isTenant ? [{ id: 'become-landlord', label: 'Đăng phòng cho thuê', icon: Building2 }] : []),
  ];

  return (
    <div className="ss-wrap max-w-6xl py-6 space-y-5">
      <div className="ss-phead flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(26px,3.2vw,38px)] text-[#14201b] leading-[1.08]">
            {user?.HoTen}
          </h1>
          <p className="text-sm text-[#14201b]/80 mt-2">
            {user?.Email} · Phân quyền: <strong>{getRoleDisplayLabel(user?.VaiTro)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.VaiTro === 'CHUTRO' && (
            <Link to="/landlord" className="ss-btn ss-btn-forest !min-h-[42px] !text-xs">
              Vào Kênh chủ trọ
            </Link>
          )}
          {user?.VaiTro === 'QUANTRIVIEN' && (
            <Link to="/admin" className="ss-btn ss-btn-primary !min-h-[42px] !text-xs">
              Vào Khu quản trị
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTabFeedback({ type: '', text: '' });
                setTab(t.id);
              }}
              className={`ss-chip ${active ? 'is-active' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tabFeedback.text && (
        <div
          role="alert"
          className={`p-3.5 rounded-xl text-xs sm:text-sm border ${
            tabFeedback.type === 'success'
              ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {tabFeedback.text}
        </div>
      )}

      {activeTab === 'vouchers' && (
        <div className="space-y-6">
          {claims.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display font-bold text-base text-[#14201b]">
                Mã giảm giá bạn đã lưu ({claims.length})
              </h2>
              {claims.map((c) => {
                const st = STATUS_LABELS[c.TrangThai] || { label: c.TrangThai, cls: 'bg-[#ebe8df] text-[#14201b] border-[rgba(20,32,27,0.1)]' };
                const canConfirm = ['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai) && !c.NguoiThueXacNhanLuc;
                const canDispute = ['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai);
                const canCancel = c.TrangThai === 'DANG_GIU' && !c.ChuTroXacNhanLuc && !c.NguoiThueXacNhanLuc;

                return (
                  <div key={c.MaYeuCau} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#0e3a2c]">{c.MaThamChieu}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <Link to={`/rooms/${c.MaTin}`} className="font-bold text-base text-[#14201b] hover:text-[#0e3a2c] mt-1 block">
                          #{c.MaTin} · {c.TenPhong}
                        </Link>
                        <p className="text-xs text-[#6b766f]">Chủ trọ: {c.TenChuTro} · Kỳ áp dụng: {c.KyApDung}</p>
                      </div>
                      <div className="text-left sm:text-right text-xs">
                        <span className="text-[#6b766f] block">Hạn giữ mã</span>
                        <strong className="text-[#14201b]">
                          {c.HetHanGiuLuc ? new Date(c.HetHanGiuLuc).toLocaleString('vi-VN') : '—'}
                        </strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#f4f2ec] p-3.5 rounded-xl border border-[rgba(20,32,27,0.1)] text-xs">
                      <div>
                        <span className="text-[#6b766f] block">Giá thuê gốc (đã chốt)</span>
                        <strong className="font-mono text-[#14201b]">{formatVndPrice(c.GiaThueGoc)}</strong>
                      </div>
                      <div>
                        <span className="text-[#6b766f] block">Giảm tháng đầu</span>
                        <strong className="font-mono text-[#0e3a2c]">-{formatVndPrice(c.SoTienGiam)}</strong>
                      </div>
                      <div>
                        <span className="text-[#6b766f] block">Tiền thuê tháng đầu</span>
                        <strong className="font-mono text-[#0e3a2c]">{formatVndPrice(c.GiaThueThangDau)}</strong>
                      </div>
                      <div>
                        <span className="text-[#6b766f] block">Xác nhận hai bên</span>
                        <span className="text-[#14201b]">
                          Chủ: {c.ChuTroXacNhanLuc ? 'Đã xác nhận' : 'Chưa'} · Bạn: {c.NguoiThueXacNhanLuc ? 'Đã xác nhận' : 'Chưa'}
                        </span>
                      </div>
                    </div>

                    {c.TrangThai === 'DA_DUNG' && (
                      <div className="p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] text-xs text-[#0e3a2c] flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0e3a2c]" />
                        <span>
                          <strong>Biên nhận đối chiếu:</strong> Hai bên đã xác nhận mức giảm {formatVndPrice(c.SoTienGiam)} cho {c.KyApDung}. Đây là biên nhận đối chiếu ưu đãi, không phải chứng từ chuyển tiền trực tuyến.
                        </span>
                      </div>
                    )}

                    {c.TrangThai === 'TRANH_CHAP' && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                        <strong>Lý do tranh chấp:</strong> {c.LyDoTranhChap}
                      </div>
                    )}

                    {c.KetQuaXuLyQuanTri && (
                      <div className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-xs text-[#14201b]">
                        <strong>Kết quả xử lý quản trị:</strong> {c.KetQuaXuLyQuanTri}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {canConfirm && (
                        <button
                          type="button"
                          onClick={() => handleConfirmVoucher(c)}
                          className="px-4 py-2 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
                        >
                          Xác nhận đã giảm {formatVndPrice(c.SoTienGiam)}
                        </button>
                      )}
                      {canDispute && (
                        <button
                          type="button"
                          onClick={() => {
                            setDisputeClaimId(c.MaYeuCau);
                            setDisputeReason('');
                          }}
                          className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                        >
                          Số tiền chưa đúng
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelVoucher(c.MaYeuCau)}
                          className="px-3.5 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-[#14201b] hover:bg-[#f4f2ec] text-xs font-semibold"
                        >
                          Hủy giữ mã
                        </button>
                      )}
                    </div>

                    {disputeClaimId === c.MaYeuCau && (
                      <form onSubmit={handleSubmitDispute} className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5 text-xs">
                        <label className="block font-semibold text-rose-900">
                          Mô tả chênh lệch số tiền thực tế để quản trị viên kiểm tra:
                        </label>
                        <textarea
                          rows={2}
                          required
                          minLength={5}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Ví dụ: Chủ trọ chỉ giảm 150.000 đ thay vì 300.000 đ như phiếu cam kết..."
                          className="w-full p-2.5 rounded-xl border border-rose-300 bg-white"
                        />
                        <div className="flex gap-2">
                          <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-rose-700 text-white font-semibold">
                            Gửi tranh chấp
                          </button>
                          <button type="button" onClick={() => setDisputeClaimId(null)} className="px-3 py-1.5 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white text-[#14201b]">
                            Đóng
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-3">
            <h2 className="font-display font-bold text-base sm:text-lg text-[#14201b]">
              Danh sách mã giảm giá đang mở
            </h2>
            <VoucherCatalogSection embedded />
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="space-y-3">
          {appointments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center text-sm text-[#4a5650]">
              Bạn chưa có lịch hẹn xem phòng nào.
            </div>
          ) : (
            appointments.map((a) => {
              const st = APPT_LABELS[a.TrangThai] || { label: a.TrangThai, cls: 'bg-[#ebe8df] text-[#14201b]' };
              const isMineAsTenant = a.MaNguoiThue === user?.MaNguoiDung;
              return (
                <div key={a.MaLich} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 sm:p-5 space-y-3 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link to={`/rooms/${a.MaTin}`} className="font-bold text-[#14201b] hover:text-[#0e3a2c]">
                        #{a.MaTin} · {a.TenPhong}
                      </Link>
                      <p className="text-xs text-[#4a5650] mt-0.5">
                        Ngày {String(a.NgayXem).slice(0, 10)} lúc {String(a.GioXem).slice(0, 5)} (giờ VN) · Chủ trọ: {a.TenChuTro}
                      </p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                  </div>

                  {!a.PhongTrong && ['CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC'].includes(a.TrangThai) && (
                    <div className="p-2.5 rounded-xl bg-[#ffe9a8]/55 border border-[rgba(154,91,0,0.22)] text-xs text-[#14201b] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Phòng này vừa được đánh dấu hết phòng. Bạn có thể hủy lịch hoặc chọn phòng khác.</span>
                    </div>
                  )}

                  {a.TrangThai === 'DE_XUAT_GIO_KHAC' && a.NgayDeXuatMoi && (
                    <div className="p-3 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] text-xs text-[#14201b] space-y-1">
                      <p className="font-semibold text-[#0e3a2c]">
                        Chủ trọ đề xuất giờ mới: {String(a.GioDeXuatMoi).slice(0, 5)} ngày {String(a.NgayDeXuatMoi).slice(0, 10)}
                      </p>
                      {(a.LyDo || a.LyDoHuy) && <p>Ghi chú: {a.LyDo || a.LyDoHuy}</p>}
                    </div>
                  )}

                  {a.TrangThai === 'TU_CHOI' && (a.LyDo || a.LyDoHuy) && (
                    <p className="text-xs text-rose-700">Lý do từ chối: {a.LyDo || a.LyDoHuy}</p>
                  )}

                  {isMineAsTenant && (
                    <div className="flex flex-wrap gap-2">
                      {a.TrangThai === 'DE_XUAT_GIO_KHAC' && a.PhongTrong && (
                        <button
                          type="button"
                          onClick={() => handleAppointmentAction(a.MaLich, 'CHAP_NHAN_GIO_MOI')}
                          className="px-3.5 py-1.5 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold"
                        >
                          Đồng ý giờ mới
                        </button>
                      )}
                      {['CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC'].includes(a.TrangThai) && (
                        <button
                          type="button"
                          onClick={() => handleAppointmentAction(a.MaLich, 'DA_HUY')}
                          className="px-3.5 py-1.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-[#14201b] text-xs font-semibold hover:bg-[#f4f2ec]"
                        >
                          Hủy lịch
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="space-y-3">
          {savedRooms.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center text-sm text-[#4a5650]">
              Bạn chưa lưu phòng nào.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {savedRooms.map((r) => (
                <div key={r.MaTin} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/rooms/${r.MaTin}`} className="font-bold text-sm text-[#14201b] hover:text-[#0e3a2c] truncate block">
                      {r.TieuDe}
                    </Link>
                    <p className="text-xs text-[#6b766f] mt-0.5">
                      {formatVndPrice(r.GiaThue)}/tháng · {r.availabilityStatus?.label}
                    </p>
                  </div>
                  <Link to={`/rooms/${r.MaTin}`} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white text-xs font-semibold shrink-0">
                    Xem
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'messages' && (
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[420px]">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[rgba(20,32,27,0.1)] p-3 space-y-2 bg-[#f4f2ec]">
            <h2 className="text-xs font-bold uppercase text-[#6b766f] px-2">Hội thoại trực tiếp</h2>
            {conversations.length === 0 ? (
              <p className="text-xs text-[#6b766f] p-2">Chưa có tin nhắn với chủ trọ hoặc bạn ở ghép.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.MaCuocTroChuyen}
                  type="button"
                  onClick={() => setActiveConvId(c.MaCuocTroChuyen)}
                  className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                    activeConvId === c.MaCuocTroChuyen
                      ? 'bg-white border-[#14201b] shadow-sm'
                      : 'bg-transparent border-transparent hover:bg-white'
                  }`}
                >
                  <p className="font-bold text-[#14201b] truncate">{c.PeerName || 'Người dùng'}</p>
                  {c.TenPhong && <p className="text-[11px] text-[#0e3a2c] truncate">{c.TenPhong}</p>}
                  <p className="text-[11px] text-[#6b766f] truncate mt-0.5">{c.LastMessage || 'Bắt đầu trò chuyện...'}</p>
                </button>
              ))
            )}
          </div>

          <div className="md:col-span-8 flex flex-col">
            <div className="px-4 py-2 bg-[#ffe9a8]/55 border-b border-[rgba(154,91,0,0.18)] text-[11px] text-[#14201b] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                SafeStay không thu tiền cọc hay phí giữ phòng qua tin nhắn. Chỉ đặt cọc sau khi đã đến xem phòng và kiểm tra giấy tờ trực tiếp.
              </span>
            </div>
            {activeConvId ? (
              <>
                <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[340px]">
                  {convMessages.length === 0 ? (
                    <p className="text-xs text-[#6b766f] text-center py-8">Hãy gửi tin nhắn đầu tiên để trao đổi trực tiếp.</p>
                  ) : (
                    convMessages.map((m) => {
                      const isMe = m.NguoiGui === user?.MaNguoiDung;
                      return (
                        <div key={m.MaTinNhan} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs sm:text-sm ${
                              isMe ? 'bg-[#0e3a2c] text-white' : 'bg-[#ebe8df] text-[#14201b]'
                            }`}
                          >
                            {!isMe && <span className="block text-[10px] font-semibold text-[#6b766f] mb-0.5">{m.TenNguoiGui}</span>}
                            <p>{m.NoiDung}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <form onSubmit={handleSendDirectMessage} className="p-3 border-t border-[rgba(20,32,27,0.1)] flex gap-2">
                  <input
                    type="text"
                    value={newMsgText}
                    onChange={(e) => setNewMsgText(e.target.value)}
                    placeholder="Nhập tin nhắn gửi trực tiếp..."
                    className="flex-1 h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!newMsgText.trim()}
                    className="h-10 px-4 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" /> Gửi
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-xs text-[#6b766f]">
                Chọn một cuộc trò chuyện bên trái hoặc bấm “Nhắn chủ trọ” tại trang phòng.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs sm:text-sm">
          <form onSubmit={handleSaveProfile} className="lg:col-span-7 bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 space-y-4">
            <h2 className="text-base font-bold text-[#14201b]">Thông tin tài khoản</h2>
            {profileMsg.text && (
              <div className={`p-3 rounded-xl border text-xs ${profileMsg.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {profileMsg.text}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#14201b] mb-1">Họ và tên</label>
                <input type="text" required value={hoTen} onChange={(e) => setHoTen(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
              </div>
              <div>
                <label className="block font-medium text-[#14201b] mb-1">Tên tài khoản đăng nhập</label>
                <input
                  type="text"
                  value={tenDangNhap}
                  onChange={(e) => setTenDangNhap(e.target.value)}
                  placeholder="nguyenvana"
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#14201b] mb-1">Số điện thoại</label>
                <input type="tel" value={soDienThoai} onChange={(e) => setSoDienThoai(e.target.value)} placeholder="09xxxxxxxx" className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
              </div>
              <div>
                <label className="block font-medium text-[#14201b] mb-1">Nhóm người dùng</label>
                <select value={loaiHoSo} onChange={(e) => setLoaiHoSo(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white">
                  <option value="SINHVIEN">Sinh viên</option>
                  <option value="NGUOI_DI_LAM">Người đi làm / Gia đình</option>
                  <option value="KHAC">Khác</option>
                </select>
              </div>
            </div>

            {isTenant && loaiHoSo === 'SINHVIEN' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#14201b] mb-1">Trường học</label>
                  <input type="text" value={truongHoc} onChange={(e) => setTruongHoc(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
                </div>
                <div>
                  <label className="block font-medium text-[#14201b] mb-1">Mã sinh viên (tuỳ chọn)</label>
                  <input type="text" value={maSinhVien} onChange={(e) => setMaSinhVien(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
                </div>
              </div>
            )}

            {isLandlord && (
              <div>
                <label className="block font-medium text-[#14201b] mb-1">Số CCCD chủ trọ</label>
                <input type="text" value={soCCCDProfile} onChange={(e) => setSoCCCDProfile(e.target.value.replace(/\D/g, ''))} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
              </div>
            )}

            <button type="submit" disabled={profileSaving} className="h-10 px-5 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold text-sm">
              {profileSaving ? 'Đang lưu...' : 'Lưu thông tin'}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3">
              <h2 className="text-base font-bold text-[#14201b]">Liên kết đăng nhập</h2>
              <p className="text-xs text-[#6b766f]">
                Đăng nhập nhanh vào cùng một tài khoản bằng Email/SĐT, Google hoặc Facebook.
              </p>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                    <span className="font-semibold text-[#14201b]">Tài khoản Google</span>
                  </div>
                  {user?.googleLinked ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eef8d9] text-[#0e3a2c] border border-[rgba(14,58,44,0.18)] font-semibold">
                      Đã liên kết
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLinkSocial('google')}
                      className="px-3 py-1 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white hover:border-[#14201b] font-semibold text-[#14201b]"
                    >
                      Liên kết
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FacebookLogoIcon className="w-4 h-4 shrink-0" />
                    <span className="font-semibold text-[#14201b]">Tài khoản Facebook</span>
                  </div>
                  {user?.facebookLinked ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eef8d9] text-[#0e3a2c] border border-[rgba(14,58,44,0.18)] font-semibold">
                      Đã liên kết
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLinkSocial('facebook')}
                      className="px-3 py-1 rounded-lg border border-[rgba(20,32,27,0.18)] bg-white hover:border-[#14201b] font-semibold text-[#14201b]"
                    >
                      Liên kết
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePasswordSubmit} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3">
              <h2 className="text-base font-bold text-[#14201b] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0e3a2c]" />
                <span>{user?.hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu đăng nhập'}</span>
              </h2>
              {pwdMsg.text && (
                <div className={`p-2.5 rounded-xl border text-xs ${pwdMsg.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {pwdMsg.text}
                </div>
              )}
              {user?.hasPassword && (
                <div>
                  <label className="block font-medium text-[#14201b] mb-1 text-xs">Mật khẩu hiện tại</label>
                  <input
                    type="password"
                    required
                    value={curPassword}
                    onChange={(e) => setCurPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium text-[#14201b] mb-1 text-xs">Mật khẩu mới (tối thiểu 6 ký tự)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm"
                />
              </div>
              <button type="submit" disabled={pwdSaving} className="h-10 px-4 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold text-xs">
                {pwdSaving ? 'Đang cập nhật...' : user?.hasPassword ? 'Cập nhật mật khẩu' : 'Lưu mật khẩu'}
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'become-landlord' && isTenant && (
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 max-w-2xl space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#14201b] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0e3a2c]" />
              <span>Đăng phòng cho thuê (Chuyển sang tài khoản Chủ trọ)</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#4a5650]">
              Gửi thông tin xác minh để quản trị viên xét duyệt. Toàn bộ lịch sử cá nhân trước đây của tài khoản sẽ được giữ nguyên sau khi duyệt.
            </p>
          </div>

          {landlordRequest && (
            <div className="p-4 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-xs sm:text-sm space-y-1">
              <p>
                Trạng thái yêu cầu gần nhất:{' '}
                <strong className="text-[#0e3a2c]">
                  {landlordRequest.TrangThai === 'CHO_DUYET'
                    ? 'Đang chờ quản trị viên duyệt'
                    : landlordRequest.TrangThai === 'DA_DUYET'
                    ? 'Đã duyệt'
                    : 'Bị từ chối'}
                </strong>
              </p>
              {landlordRequest.HoTenChuTro && (
                <p className="text-[#4a5650]">
                  Họ và tên đăng ký: <strong className="text-[#14201b]">{landlordRequest.HoTenChuTro}</strong>
                </p>
              )}
              {landlordRequest.LyDoTuChoi && <p className="text-rose-700">Lý do: {landlordRequest.LyDoTuChoi}</p>}
              <button type="button" onClick={refreshUser} className="text-xs font-semibold text-[#0e3a2c] hover:underline pt-1">
                Kiểm tra lại trạng thái
              </button>
            </div>
          )}

          {upgradeMsg.text && (
            <div className={`p-3 rounded-xl border text-xs ${upgradeMsg.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
              {upgradeMsg.text}
            </div>
          )}

          {landlordRequest?.TrangThai !== 'CHO_DUYET' && (
            <form onSubmit={handleSubmitLandlordUpgrade} className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label htmlFor="up-fullname" className="block font-medium text-[#14201b] mb-1">
                  Họ và tên chủ trọ (theo CCCD)
                </label>
                <input
                  id="up-fullname"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={landlordFullName}
                  onChange={(e) => setLandlordFullName(e.target.value)}
                  placeholder="Nhập đầy đủ họ và tên trên thẻ CCCD..."
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
              <div>
                <label htmlFor="up-cccd" className="block font-medium text-[#14201b] mb-1">
                  Số CCCD chính chủ (9–12 chữ số)
                </label>
                <input
                  id="up-cccd"
                  type="text"
                  required
                  value={cccd}
                  onChange={(e) => setCccd(e.target.value.replace(/\D/g, ''))}
                  placeholder="0010xxxxxxxx"
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
              <div>
                <label htmlFor="up-phone" className="block font-medium text-[#14201b] mb-1">
                  Số điện thoại liên hệ đăng tin
                </label>
                <input
                  id="up-phone"
                  type="tel"
                  required
                  value={landlordPhone}
                  onChange={(e) => setLandlordPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
              <div>
                <label htmlFor="up-addr" className="block font-medium text-[#14201b] mb-1">
                  Địa chỉ nhà trọ dự kiến cho thuê
                </label>
                <input
                  id="up-addr"
                  type="text"
                  required
                  value={houseAddress}
                  onChange={(e) => setHouseAddress(e.target.value)}
                  placeholder="Số nhà, ngõ, phường, quận..."
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
              <div>
                <label htmlFor="up-note" className="block font-medium text-[#14201b] mb-1">
                  Ghi chú thêm (tuỳ chọn)
                </label>
                <textarea
                  id="up-note"
                  rows={2}
                  value={landlordNote}
                  onChange={(e) => setLandlordNote(e.target.value)}
                  placeholder="Số phòng hiện có hoặc thời gian tiện liên hệ xác minh..."
                  className="w-full p-2.5 rounded-xl border border-[rgba(20,32,27,0.18)]"
                />
              </div>
              <button
                type="submit"
                disabled={upgradeLoading}
                className="h-11 px-5 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white font-semibold text-sm"
              >
                {upgradeLoading ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu làm chủ trọ'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
