import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  MessageSquare,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

// Hồ sơ tìm bạn ở ghép và gợi ý độ phù hợp
export default function RoommatesPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasOwnProfile, setHasOwnProfile] = useState(false);
  const [activeTab, setActiveTab] = useState('candidates');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [myProfile, setMyProfile] = useState({
    khuVucMongMuon: '',
    nganSachToiDa: 2000000,
    gioNgu: '23:30 - 07:00',
    thoiQuenNauAn: 'THINH_THOANG',
    mucDoGonGang: 4,
    hutThuoc: 0,
    nuoiThuCung: 0,
    tiepKhach: 0,
    chiaSeThongTin: 1,
    gioiThieu: '',
  });

  const [invitations, setInvitations] = useState({ received: [], sent: [] });
  const [inviteTarget, setInviteTarget] = useState(null);
  const [inviteMessage, setInviteMessage] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const mRes = await api.get('/roommates/matches');
      if (mRes.data?.success) {
        setCandidates(mRes.data.matches || []);
        setHasOwnProfile(Boolean(mRes.data.hasOwnProfile));
      }
      if (isAuthenticated) {
        const [pRes, iRes] = await Promise.all([
          api.get('/roommates/profile/my'),
          api.get('/roommates/invitations'),
        ]);
        if (pRes.data?.success && pRes.data.profile) {
          const p = pRes.data.profile;
          setMyProfile({
            khuVucMongMuon: p.KhuVucMongMuon || '',
            nganSachToiDa: p.NganSachToiDa || 2000000,
            gioNgu: p.GioNgu || '23:30 - 07:00',
            thoiQuenNauAn: p.ThoiQuenNauAn || 'THINH_THOANG',
            mucDoGonGang: p.MucDoGonGang || 4,
            hutThuoc: p.HutThuoc ? 1 : 0,
            nuoiThuCung: p.NuoiThuCung ? 1 : 0,
            tiepKhach: p.TiepKhach ? 1 : 0,
            chiaSeThongTin: p.ChiaSeThongTin ? 1 : 0,
            gioiThieu: p.GioiThieu || '',
          });
        }
        if (iRes.data?.success) {
          setInvitations(iRes.data);
        }
      }
    } catch {
      setFeedback({ type: 'error', text: 'Chưa tải được dữ liệu tìm người ở ghép.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isAuthenticated]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/roommates/profile', myProfile);
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setActiveTab('candidates');
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa lưu được hồ sơ.' });
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteTarget) return;
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/roommates/invitations', {
        receiverId: inviteTarget.MaNguoiDung,
        loiNhan: inviteMessage,
      });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setInviteTarget(null);
        setInviteMessage('');
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được lời mời.' });
    }
  };

  const handleRespondInvite = async (invId, action) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put(`/roommates/invitations/${invId}/respond`, { action });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadAll();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa xử lý được lời mời.' });
    }
  };

  const handleStartRoommateChat = async (peerUserId) => {
    try {
      const res = await api.post('/messages/start', { peerUserId });
      if (res.data?.success) {
        navigate(`/profile?tab=messages&conv=${res.data.conversationId}`);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa mở được hội thoại.' });
    }
  };

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(30px,4vw,48px)] text-[#14201b] leading-[1.08]">
            Tìm người ở ghép
          </h1>
          <p className="text-sm text-[#14201b]/80 mt-2 max-w-[54ch]">
            Đối chiếu theo tiêu chí tự khai (ngân sách, khu vực, giờ ngủ, mức độ ngăn nắp). Số điện thoại và email được ẩn cho tới khi hai bên đồng ý kết nối.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <button type="button" onClick={() => setActiveTab('candidates')} className={`ss-chip ${activeTab === 'candidates' ? 'is-active' : ''}`}>
            Hồ sơ đang mở
          </button>
          <button
            type="button"
            onClick={() => (isAuthenticated ? setActiveTab('my_profile') : navigate('/login?next=%2Froommates'))}
            className={`ss-chip ${activeTab === 'my_profile' ? 'is-active' : ''}`}
          >
            Hồ sơ của tôi
          </button>
          <button
            type="button"
            onClick={() => (isAuthenticated ? setActiveTab('invitations') : navigate('/login?next=%2Froommates'))}
            className={`ss-chip ${activeTab === 'invitations' ? 'is-active' : ''}`}
          >
            Lời mời ({invitations.received.filter((i) => i.TrangThai === 'CHO_PHAN_HOI').length})
          </button>
        </div>
      </div>

      {feedback.text && (
        <div role="alert" className={`p-3.5 rounded-xl border text-xs sm:text-sm ${feedback.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {feedback.text}
        </div>
      )}

      {activeTab === 'candidates' && (
        <div className="space-y-4">
          {!hasOwnProfile && (
            <div className="p-4 rounded-2xl bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>Tạo hồ sơ ở ghép của bạn để xem bảng đối chiếu chi tiết theo ngân sách, giờ ngủ và thói quen sinh hoạt.</span>
              <button
                type="button"
                onClick={() => (isAuthenticated ? setActiveTab('my_profile') : navigate('/login?next=%2Froommates'))}
                className="px-3.5 py-2 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold shrink-0"
              >
                Tạo hồ sơ ở ghép
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => <div key={n} className="h-64 bg-slate-200 rounded-2xl animate-pulse" />)}
            </div>
          ) : candidates.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center text-sm text-[#6b766f]">
              Chưa có hồ sơ ở ghép nào khác đang mở.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {candidates.map((cand) => (
                <div key={cand.MaHoSo} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-[#14201b] text-sm">{cand.HoTen}</h2>
                        <p className="text-xs text-[#6b766f]">{cand.TruongHoc || 'Người tìm ở ghép'}</p>
                      </div>
                      {cand.matchScore !== null && (
                        <span className="px-2.5 py-1 rounded-xl bg-[#eef8d9] text-[#0e3a2c] border border-[rgba(14,58,44,0.2)] font-bold text-xs shrink-0">
                          Đối chiếu: {cand.matchScore}/100
                        </span>
                      )}
                    </div>

                    {cand.GioiThieu && (
                      <p className="text-xs text-[#4a5650] bg-[#f4f2ec] p-3 rounded-xl border border-slate-100">
                        {cand.GioiThieu}
                      </p>
                    )}

                    <div className="space-y-1 text-xs text-[#14201b]">
                      <p><span className="text-[#6b766f]">Khu vực:</span> <strong>{cand.KhuVucMongMuon}</strong></p>
                      <p><span className="text-[#6b766f]">Ngân sách:</span> <strong className="font-mono text-[#0e3a2c]">{formatVndPrice(cand.NganSachToiDa)}/tháng</strong></p>
                      <p><span className="text-[#6b766f]">Giờ ngủ:</span> {cand.GioNgu || 'Chưa ghi'}</p>
                      <p><span className="text-[#6b766f]">Thuốc lá:</span> {cand.HutThuoc ? 'Có hút thuốc' : 'Không hút thuốc'}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      {cand.explanations?.slice(0, 3).map((exp, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-[11px] text-[#4a5650]">
                          {exp.status === 'PHU_HOP' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#17694a] shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          )}
                          <span>{exp.detail}</span>
                        </div>
                      ))}
                    </div>

                    {cand.contactShared ? (
                      <div className="p-2.5 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] text-xs text-[#0e3a2c] space-y-0.5">
                        <p className="font-semibold flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> Liên hệ đã mở:</p>
                        {cand.SoDienThoai && <p>SĐT: {cand.SoDienThoai}</p>}
                        {cand.Email && <p>Email: {cand.Email}</p>}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#6b766f] flex items-center gap-1">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{cand.contactNote}</span>
                      </p>
                    )}
                  </div>

                  {cand.isConnected ? (
                    <button
                      type="button"
                      onClick={() => handleStartRoommateChat(cand.MaNguoiDung)}
                      className="w-full py-2.5 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="w-4 h-4" /> Nhắn tin trực tiếp
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (isAuthenticated ? setInviteTarget(cand) : navigate('/login?next=%2Froommates'))}
                      className="w-full py-2.5 rounded-xl border border-[#14201b] text-[#0e3a2c] hover:bg-[#eef8d9] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" /> Gửi lời mời kết nối
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'my_profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-2xl bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 space-y-4 text-xs sm:text-sm">
          <h2 className="text-base font-bold text-[#14201b]">Hồ sơ tìm người ở ghép của bạn</h2>
          <div>
            <label className="block font-semibold text-[#14201b] mb-1">Khu vực mong muốn</label>
            <input type="text" required value={myProfile.khuVucMongMuon} onChange={(e) => setMyProfile({ ...myProfile, khuVucMongMuon: e.target.value })} placeholder="VD: Minh Khai, Phố Nhổn..." className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Ngân sách tối đa (đ/tháng)</label>
              <input type="number" required min="500000" step="100000" value={myProfile.nganSachToiDa} onChange={(e) => setMyProfile({ ...myProfile, nganSachToiDa: Number(e.target.value) })} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
            </div>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Khung giờ ngủ</label>
              <input type="text" value={myProfile.gioNgu} onChange={(e) => setMyProfile({ ...myProfile, gioNgu: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#14201b] cursor-pointer">
            <input type="checkbox" checked={Boolean(myProfile.chiaSeThongTin)} onChange={(e) => setMyProfile({ ...myProfile, chiaSeThongTin: e.target.checked ? 1 : 0 })} />
            <span>Cho phép hiển thị SĐT/Email sau khi hai bên đã đồng ý lời mời kết nối</span>
          </label>
          <div>
            <label className="block font-semibold text-[#14201b] mb-1">Giới thiệu ngắn</label>
            <textarea rows={3} value={myProfile.gioiThieu} onChange={(e) => setMyProfile({ ...myProfile, gioiThieu: e.target.value })} className="w-full p-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
          </div>
          <button type="submit" className="h-10 px-5 rounded-xl bg-[#0e3a2c] text-white font-semibold">Lưu hồ sơ ở ghép</button>
        </form>
      )}

      {activeTab === 'invitations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#14201b]">Lời mời nhận được ({invitations.received.length})</h2>
            {invitations.received.length === 0 ? <p className="text-[#6b766f]">Chưa có lời mời nào.</p> : invitations.received.map((inv) => (
              <div key={inv.MaLoiMoi} className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-2">
                <div className="flex justify-between">
                  <strong>{inv.TenNguoiGui}</strong>
                  <span className="font-semibold text-[#0e3a2c]">{inv.TrangThai}</span>
                </div>
                <p className="text-[#4a5650]">“{inv.LoiNhan}”</p>
                {inv.TrangThai === 'DA_DONG_Y' && inv.SdtNguoiGui && (
                  <p className="text-[#0e3a2c] font-semibold">SĐT liên hệ: {inv.SdtNguoiGui}</p>
                )}
                {inv.TrangThai === 'CHO_PHAN_HOI' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleRespondInvite(inv.MaLoiMoi, 'ACCEPT')} className="px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white font-semibold">Đồng ý</button>
                    <button type="button" onClick={() => handleRespondInvite(inv.MaLoiMoi, 'REJECT')} className="px-3 py-1.5 rounded-lg border border-[rgba(20,32,27,0.18)] text-[#14201b] font-semibold">Từ chối</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#14201b]">Lời mời đã gửi ({invitations.sent.length})</h2>
            {invitations.sent.length === 0 ? <p className="text-[#6b766f]">Chưa gửi lời mời nào.</p> : invitations.sent.map((inv) => (
              <div key={inv.MaLoiMoi} className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] space-y-1.5">
                <div className="flex justify-between">
                  <strong>Gửi tới: {inv.TenNguoiNhan}</strong>
                  <span className="font-semibold text-[#0e3a2c]">{inv.TrangThai}</span>
                </div>
                <p className="text-[#4a5650]">“{inv.LoiNhan}”</p>
                {inv.TrangThai === 'DA_DONG_Y' && inv.SdtNguoiNhan && (
                  <p className="text-[#0e3a2c] font-semibold">SĐT liên hệ: {inv.SdtNguoiNhan}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {inviteTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-[#0e3a2c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleSendInvite} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 border border-[rgba(20,32,27,0.1)]">
            <h3 className="text-base font-bold text-[#14201b]">Gửi lời mời kết nối tới {inviteTarget.HoTen}</h3>
            <textarea
              rows={3}
              required
              value={inviteMessage}
              onChange={(e) => setInviteMessage(e.target.value)}
              placeholder="Giới thiệu ngắn về lịch học và khu vực bạn muốn thuê cùng..."
              className="w-full p-3 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs sm:text-sm"
            />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setInviteTarget(null)} className="px-4 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold">Hủy</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold">Gửi lời mời</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
