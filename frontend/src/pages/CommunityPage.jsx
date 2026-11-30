import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, PlusCircle, AlertTriangle, ThumbsUp, 
  Clock, ShieldAlert, CheckCircle2, User, Filter, MapPin
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CommunityPage() {
  const { user, isAuthenticated } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('');

  // Modal create post
  const [modalOpen, setModalOpen] = useState(false);
  const [tieuDe, setTieuDe] = useState('');
  const [noiDung, setNoiDung] = useState('');
  const [loaiPhanAnh, setLoaiPhanAnh] = useState('DUONG_NGAP');
  const [diaChi, setDiaChi] = useState('');
  const [laAnDanh, setLaAnDanh] = useState(false);
  const [tenNguoiGui, setTenNguoiGui] = useState('');

  useEffect(() => {
    loadPosts();
  }, [activeFilter]);

  async function loadPosts() {
    setLoading(true);
    try {
      const url = activeFilter ? `/community/posts?type=${activeFilter}` : '/community/posts';
      const res = await api.get(url);
      if (res.data.success) {
        setPosts(res.data.posts);
      }
    } catch (err) {
      console.error('Community error:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreatePost = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/community/posts', {
        tieuDe,
        noiDung,
        loaiPhanAnh,
        diaChi,
        laAnDanh: laAnDanh ? 1 : 0,
        tenNguoiGui: tenNguoiGui || (laAnDanh ? 'Thành viên ẩn danh SafeStay' : user?.HoTen)
      });
      if (res.data.success) {
        alert(res.data.message);
        setModalOpen(false);
        setTieuDe('');
        setNoiDung('');
        setDiaChi('');
        loadPosts();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleVerifyPost = async (postId) => {
    if (!isAuthenticated) {
      alert('Vui lòng đăng nhập để xác nhận độ tin cậy của phản ánh.');
      return;
    }
    try {
      const res = await api.post(`/community/posts/${postId}/verify`, { agree: true });
      if (res.data.success) {
        alert(res.data.message);
        loadPosts();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const typeLabels = {
    DUONG_NGAP: { label: 'Đường ngập', color: 'bg-amber-100 text-amber-800' },
    LUA_DAO_COC: { label: 'Cảnh báo cọc ảo', color: 'bg-rose-100 text-rose-800' },
    PHONG_KHAC_HINH: { label: 'Phòng khác hình', color: 'bg-orange-100 text-orange-800' },
    DOI_CHI_PHI: { label: 'Tăng chi phí', color: 'bg-purple-100 text-purple-800' },
    KINH_NGHIEM: { label: 'Kinh nghiệm thuê', color: 'bg-emerald-100 text-emerald-800' },
    KHAC: { label: 'Phản ánh khác', color: 'bg-slate-100 text-slate-800' }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Title & Action Bar */}
      <div className="flex flex-col sm:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-brand-600" />
            <span>Cộng đồng sinh viên SafeStay</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Nơi chia sẻ kinh nghiệm thuê trọ, cảnh báo đường ngập và bảo vệ sinh viên trước các thủ đoạn cọc ảo
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs shadow-md transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Tạo phản ánh mới</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setActiveFilter('')}
          className={`px-3 py-1.5 rounded-xl font-semibold transition ${
            activeFilter === '' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả phản ánh
        </button>
        <button
          onClick={() => setActiveFilter('DUONG_NGAP')}
          className={`px-3 py-1.5 rounded-xl font-semibold transition ${
            activeFilter === 'DUONG_NGAP' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
          }`}
        >
          Đường ngập
        </button>
        <button
          onClick={() => setActiveFilter('LUA_DAO_COC')}
          className={`px-3 py-1.5 rounded-xl font-semibold transition ${
            activeFilter === 'LUA_DAO_COC' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
          }`}
        >
          Cảnh giác lừa cọc
        </button>
        <button
          onClick={() => setActiveFilter('KINH_NGHIEM')}
          className={`px-3 py-1.5 rounded-xl font-semibold transition ${
            activeFilter === 'KINH_NGHIEM' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}
        >
          Kinh nghiệm trọ
        </button>
      </div>

      {/* POSTS LIST */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-slate-200 rounded-3xl animate-pulse"></div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl text-center border border-slate-200 text-slate-500 text-sm">
          Chưa có bài phản ánh nào trong danh mục này.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {posts.map(p => {
            const badge = typeLabels[p.LoaiPhanAnh] || typeLabels.KHAC;
            return (
              <div
                key={p.MaPhanAnh}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-4 hover:border-brand-300 transition"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${badge.color}`}>
                      {badge.label}
                    </span>

                    {p.LaAnDanh && (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3 text-amber-500" /> Hết hạn sau 48h
                      </span>
                    )}
                  </div>

                  {/* Title & Content */}
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{p.TieuDe}</h3>
                    {p.DiaChi && (
                      <span className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {p.DiaChi}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {p.NoiDung}
                  </p>
                </div>

                {/* Footer Author & Upvote */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-500">
                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700">
                      {p.TenNguoiGui?.charAt(0) || 'U'}
                    </div>
                    <span className="font-medium">{p.TenNguoiGui}</span>
                  </div>

                  <button
                    onClick={() => handleVerifyPost(p.MaPhanAnh)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 text-slate-600 font-semibold transition"
                    title="Xác nhận độ chính xác"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Xác thực ({p.SoXacNhan || 0})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE POST MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in">
            <h3 className="font-bold text-slate-900 text-lg">Đăng phản ánh cộng đồng SafeStay</h3>
            <p className="text-xs text-slate-500">
              Bạn có thể đăng bằng danh tính tài khoản hoặc gửi phản ánh ẩn danh (tự động hết hạn hiển thị sau 48 giờ).
            </p>

            <form onSubmit={handleCreatePost} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Loại phản ánh</label>
                <select
                  value={loaiPhanAnh}
                  onChange={(e) => setLoaiPhanAnh(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                >
                  <option value="DUONG_NGAP">Đường ngập mùa mưa bão</option>
                  <option value="LUA_DAO_COC">Cảnh báo lừa đảo đặt cọc ảo</option>
                  <option value="PHONG_KHAC_HINH">Phòng trọ thực tế khác xa hình ảnh</option>
                  <option value="DOI_CHI_PHI">Chủ trọ tự ý tăng chi phí dịch vụ</option>
                  <option value="KINH_NGHIEM">Chia sẻ kinh nghiệm thuê trọ quanh HaUI</option>
                  <option value="KHAC">Vấn đề khác</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Tiêu đề phản ánh</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Cảnh báo điểm ngập ngã tư ga Metro Nhổn lúc mưa to"
                  value={tieuDe}
                  onChange={(e) => setTieuDe(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Địa chỉ / Đoạn đường liên quan</label>
                <input
                  type="text"
                  placeholder="VD: Đoạn giao Văn Tiến Dũng và QL32, Bắc Từ Liêm"
                  value={diaChi}
                  onChange={(e) => setDiaChi(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Nội dung chi tiết</label>
                <textarea
                  rows="4"
                  required
                  placeholder="Mô tả cụ thể sự việc, tình trạng thực tế để các bạn sinh viên khác nắm rõ..."
                  value={noiDung}
                  onChange={(e) => setNoiDung(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 outline-none font-medium"
                />
              </div>

              {/* Anonymous Checkbox */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block">Đăng ẩn danh (Tự hết hạn sau 48h)</span>
                  <span className="text-[11px] text-slate-500">Bảo vệ danh tính cá nhân khi phản ánh thông tin nhạy cảm</span>
                </div>
                <input
                  type="checkbox"
                  checked={laAnDanh}
                  onChange={(e) => setLaAnDanh(e.target.checked)}
                  className="w-4 h-4 text-brand-600 rounded"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-md transition"
                >
                  Gửi phản ánh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
