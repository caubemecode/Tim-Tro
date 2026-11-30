import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, CheckCircle2, Clock, MapPin, 
  DollarSign, Sparkles, Send, ShieldCheck, Heart, User, ArrowRight
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function RoommatesPage() {
  const { user, isAuthenticated } = useAuth();
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasOwnProfile, setHasOwnProfile] = useState(false);

  // Tab: 'candidates' | 'my_profile' | 'invitations'
  const [activeTab, setActiveTab] = useState('candidates');

  // My profile form
  const [myProfile, setMyProfile] = useState({
    khuVucMongMuon: '',
    nganSachToiDa: 2000000,
    gioNgu: '23:30 - 07:00',
    thoiQuenNauAn: 'THUONG_XUYEN',
    mucDoGonGang: 4,
    hutThuoc: 0,
    nuoiThuCung: 0,
    tiepKhach: 0,
    gioiThieu: ''
  });

  // Invitations
  const [invitations, setInvitations] = useState({ received: [], sent: [] });
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [inviteMessage, setInviteMessage] = useState('');

  useEffect(() => {
    loadMatches();
    if (isAuthenticated) {
      loadMyProfile();
      loadInvitations();
    }
  }, [isAuthenticated]);

  async function loadMatches() {
    setLoading(true);
    try {
      const res = await api.get('/roommates/matches');
      if (res.data.success) {
        setCandidates(res.data.matches);
        setHasOwnProfile(res.data.hasOwnProfile);
      }
    } catch (err) {
      console.error('Roommate matches error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadMyProfile() {
    try {
      const res = await api.get('/roommates/profile/my');
      if (res.data.success && res.data.profile) {
        const p = res.data.profile;
        setMyProfile({
          khuVucMongMuon: p.KhuVucMongMuon || '',
          nganSachToiDa: p.NganSachToiDa || 2000000,
          gioNgu: p.GioNgu || '23:30 - 07:00',
          thoiQuenNauAn: p.ThoiQuenNauAn || 'THUONG_XUYEN',
          mucDoGonGang: p.MucDoGonGang || 4,
          hutThuoc: p.HutThuoc ? 1 : 0,
          nuoiThuCung: p.NuoiThuCung ? 1 : 0,
          tiepKhach: p.TiepKhach ? 1 : 0,
          gioiThieu: p.GioiThieu || ''
        });
      }
    } catch (err) {
      console.error('Load my profile error:', err);
    }
  }

  async function loadInvitations() {
    try {
      const res = await api.get('/roommates/invitations');
      if (res.data.success) {
        setInvitations(res.data);
      }
    } catch (err) {
      console.error('Invitations error:', err);
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/roommates/profile', myProfile);
      if (res.data.success) {
        alert(res.data.message);
        loadMatches();
        setActiveTab('candidates');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    try {
      const res = await api.post('/roommates/invitations', {
        receiverId: selectedCandidate.MaNguoiDung,
        loiNhan: inviteMessage
      });
      if (res.data.success) {
        alert(res.data.message);
        setInviteModalOpen(false);
        setInviteMessage('');
        loadInvitations();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleRespondInvite = async (inviteId, action) => {
    try {
      const res = await api.put(`/roommates/invitations/${inviteId}/respond`, { action });
      if (res.data.success) {
        alert(res.data.message);
        loadInvitations();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Title & Tabs */}
      <div className="flex flex-col md:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-brand-600" />
            <span>Tìm người ở ghép phù hợp lối sống</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Thuật toán MatchingService tính tương thích theo Ngân sách, Giờ giấc, Thói quen sinh hoạt và Khu vực quanh trường
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
          <button
            onClick={() => setActiveTab('candidates')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'candidates' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Danh sách gợi ý
          </button>
          <button
            onClick={() => {
              if (!isAuthenticated) { alert('Vui lòng đăng nhập!'); return; }
              setActiveTab('my_profile');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === 'my_profile' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hồ sơ của tôi
          </button>
          <button
            onClick={() => {
              if (!isAuthenticated) { alert('Vui lòng đăng nhập!'); return; }
              setActiveTab('invitations');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition relative ${
              activeTab === 'invitations' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lời mời kết nối
            {invitations.received.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                {invitations.received.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: CANDIDATES LIST */}
      {activeTab === 'candidates' && (
        <div className="space-y-6">
          {!hasOwnProfile && (
            <div className="p-4 rounded-2xl bg-brand-50 border border-brand-200 text-xs text-brand-900 flex items-center justify-between">
              <div>
                <strong>Mẹo hay:</strong> Bạn chưa tạo hồ sơ ở ghép cá nhân. Hãy tạo hồ sơ để thuật toán MatchingService đo lường độ tương thích chính xác nhất!
              </div>
              <button
                onClick={() => setActiveTab('my_profile')}
                className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold whitespace-nowrap ml-4"
              >
                Cập nhật ngay
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-72 rounded-3xl bg-slate-200 animate-pulse"></div>
              ))}
            </div>
          ) : candidates.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl text-center border border-slate-200">
              <p className="text-slate-500 text-sm">Hiện chưa có hồ sơ ở ghép nào khác đang mở.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {candidates.map(cand => (
                <div
                  key={cand.MaHoSo}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-6 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    {/* Header Card */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={cand.AnhDaiDien || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                          alt={cand.HoTen}
                          className="w-12 h-12 rounded-2xl object-cover border border-slate-200"
                        />
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">{cand.HoTen}</h3>
                          <span className="text-[11px] text-slate-500 block">
                            {cand.TruongHoc ? `${cand.TruongHoc}` : 'Sinh viên tìm phòng'}
                          </span>
                        </div>
                      </div>

                      {/* Compatibility Badge */}
                      <div className="text-right">
                        <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-50 text-teal-800 border border-teal-200 font-extrabold text-sm">
                          <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                          <span>{cand.matchScore}%</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Tương thích</span>
                      </div>
                    </div>

                    {/* Bio */}
                    <p className="text-xs text-slate-600 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                      "{cand.GioiThieu || 'Chào mọi người, mình đang tìm bạn ở ghép văn minh, cùng nhau chia sẻ tiền trọ.'}"
                    </p>

                    {/* Key Attributes */}
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Khu vực:</span>
                        <span className="font-semibold text-slate-800">{cand.KhuVucMongMuon}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Ngân sách tối đa:</span>
                        <span className="font-semibold text-brand-700">{cand.NganSachToiDa?.toLocaleString('vi-VN')} đ/tháng</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Khung giờ ngủ:</span>
                        <span className="font-medium text-slate-800">{cand.GioNgu}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Thuốc lá / Thú cưng:</span>
                        <span className="font-medium text-slate-800">
                          {cand.HutThuoc ? 'Có hút thuốc' : 'Không hút thuốc'} • {cand.NuoiThuCung ? 'Nuôi pet' : 'Không nuôi'}
                        </span>
                      </div>
                    </div>

                    {/* Explanations checklist */}
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      {cand.explanations?.slice(0, 3).map((exp, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                          {exp.status === 'PHU_HOP' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          )}
                          <span className="text-slate-600">{exp.detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Connect Action */}
                  <div className="pt-4 mt-4 border-t border-slate-100">
                    <button
                      onClick={() => {
                        if (!isAuthenticated) {
                          alert('Vui lòng đăng nhập để gửi lời mời kết nối!');
                          return;
                        }
                        setSelectedCandidate(cand);
                        setInviteModalOpen(true);
                      }}
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Gửi lời mời kết nối</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY ROOMMATE PROFILE FORM */}
      {activeTab === 'my_profile' && (
        <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Thiết lập hồ sơ tìm người ở ghép</h2>
            <p className="text-xs text-slate-500 mt-1">
              Thông tin này giúp thuật toán gợi ý những bạn sinh viên có lối sống tương thích nhất với bạn.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Khu vực bạn mong muốn thuê trọ</label>
              <input
                type="text"
                required
                placeholder="VD: Quanh cổng trường HaUI CS1 hoặc Kiều Mai"
                value={myProfile.khuVucMongMuon}
                onChange={(e) => setMyProfile({ ...myProfile, khuVucMongMuon: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Ngân sách tối đa bạn có thể chi trả (đ/tháng)</label>
                <input
                  type="number"
                  required
                  step="100000"
                  value={myProfile.nganSachToiDa}
                  onChange={(e) => setMyProfile({ ...myProfile, nganSachToiDa: parseFloat(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Khung giờ đi ngủ thường ngày</label>
                <input
                  type="text"
                  placeholder="VD: 23:30 - 07:00"
                  value={myProfile.gioNgu}
                  onChange={(e) => setMyProfile({ ...myProfile, gioNgu: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Thói quen nấu ăn</label>
                <select
                  value={myProfile.thoiQuenNauAn}
                  onChange={(e) => setMyProfile({ ...myProfile, thoiQuenNauAn: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                >
                  <option value="THUONG_XUYEN">Tự nấu thường xuyên</option>
                  <option value="THINH_THOANG">Thỉnh thoảng nấu</option>
                  <option value="KHONG_NAU">Không nấu (Ăn ngoài)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mức độ gọn gàng (1 - 5)</label>
                <select
                  value={myProfile.mucDoGonGang}
                  onChange={(e) => setMyProfile({ ...myProfile, mucDoGonGang: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                >
                  <option value="5">Rất ngăn nắp sạch sẽ (5/5)</option>
                  <option value="4">Gọn gàng tiêu chuẩn (4/5)</option>
                  <option value="3">Bình thường (3/5)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Hút thuốc lá</label>
                <select
                  value={myProfile.hutThuoc}
                  onChange={(e) => setMyProfile({ ...myProfile, hutThuoc: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                >
                  <option value="0">Không hút thuốc</option>
                  <option value="1">Có hút thuốc</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Giới thiệu ngắn về bản thân và mong muốn</label>
              <textarea
                rows="3"
                placeholder="Ví dụ: Mình là sinh viên K17 CNTT HaUI, tính tình vui vẻ, hòa đồng, muốn tìm bạn nam ở ghép..."
                value={myProfile.gioiThieu}
                onChange={(e) => setMyProfile({ ...myProfile, gioiThieu: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md transition"
            >
              Lưu hồ sơ ở ghép
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: INVITATIONS */}
      {activeTab === 'invitations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Received */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-base flex items-center justify-between">
              <span>Lời mời nhận được</span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{invitations.received.length}</span>
            </h3>

            {invitations.received.length === 0 ? (
              <p className="text-slate-400 text-xs py-4 text-center">Chưa có lời mời kết nối nào.</p>
            ) : (
              <div className="space-y-3">
                {invitations.received.map(inv => (
                  <div key={inv.MaLoiMoi} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{inv.TenNguoiGui}</span>
                      <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                        Tương thích {inv.DiemTuongThich}%
                      </span>
                    </div>
                    <p className="text-slate-600 italic">"{inv.LoiNhan || 'Chào bạn, mình muốn kết nối ở ghép cùng bạn!'}"</p>
                    
                    {inv.TrangThai === 'CHO_PHAN_HOI' ? (
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => handleRespondInvite(inv.MaLoiMoi, 'ACCEPT')}
                          className="flex-1 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                        >
                          Đồng ý kết nối
                        </button>
                        <button
                          onClick={() => handleRespondInvite(inv.MaLoiMoi, 'REJECT')}
                          className="flex-1 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold"
                        >
                          Từ chối
                        </button>
                      </div>
                    ) : (
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        {inv.TrangThai}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sent */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-base flex items-center justify-between">
              <span>Lời mời đã gửi</span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{invitations.sent.length}</span>
            </h3>

            {invitations.sent.length === 0 ? (
              <p className="text-slate-400 text-xs py-4 text-center">Bạn chưa gửi lời mời nào.</p>
            ) : (
              <div className="space-y-3">
                {invitations.sent.map(inv => (
                  <div key={inv.MaLoiMoi} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">Gửi đến: {inv.TenNguoiNhan}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        {inv.TrangThai}
                      </span>
                    </div>
                    <p className="text-slate-500">"{inv.LoiNhan}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {/* SEND INVITATION MODAL */}
      {inviteModalOpen && selectedCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in">
            <h3 className="font-bold text-slate-900 text-base">Gửi lời mời kết nối ở ghép</h3>
            <p className="text-xs text-slate-500">
              Gửi lời nhắn tới bạn <strong>{selectedCandidate.HoTen}</strong> (Độ tương thích: {selectedCandidate.matchScore}%). Lời mời sẽ tự động hết hạn sau 7 ngày nếu chưa được phản hồi.
            </p>

            <form onSubmit={handleSendInvite} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Lời nhắn của bạn</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Chào bạn, mình thấy hai đứa có ngân sách và giờ giấc rất giống nhau, bạn có muốn kết nối tìm phòng chung không?"
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 outline-none font-medium"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold shadow-md transition"
                >
                  Gửi lời mời ngay
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
