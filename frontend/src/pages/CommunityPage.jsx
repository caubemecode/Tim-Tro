import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, PlusCircle, ThumbsUp, Clock, MapPin, CloudRain, RefreshCw, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const TYPE_LABELS = {
  DUONG_NGAP: { label: 'Đường ngập', color: 'bg-[#ffe9a8]/55 text-[#9a5b00] border-[rgba(154,91,0,0.22)]' },
  LUA_DAO_COC: { label: 'Cảnh báo cọc ảo', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  PHONG_KHAC_HINH: { label: 'Phòng khác hình', color: 'bg-orange-50 text-orange-800 border-orange-200' },
  DOI_CHI_PHI: { label: 'Tăng chi phí', color: 'bg-[#ffe9a8] text-[#14201b] border-[rgba(20,32,27,0.14)]' },
  KINH_NGHIEM: { label: 'Kinh nghiệm thuê', color: 'bg-[#eef8d9] text-[#0e3a2c] border-[rgba(14,58,44,0.18)]' },
  KHAC: { label: 'Phản ánh khác', color: 'bg-[#ebe8df] text-[#14201b] border-[rgba(20,32,27,0.1)]' },
};

// Phản ánh tình hình khu vực và cảnh báo ngập
export default function CommunityPage() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [floodPoints, setFloodPoints] = useState([]);
  const [floodLoading, setFloodLoading] = useState(true);
  const [floodError, setFloodError] = useState(false);
  const [activeFilter, setActiveFilter] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [tieuDe, setTieuDe] = useState('');
  const [noiDung, setNoiDung] = useState('');
  const [loaiPhanAnh, setLoaiPhanAnh] = useState('DUONG_NGAP');
  const [diaChi, setDiaChi] = useState('');
  const [laAnDanh, setLaAnDanh] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const url = activeFilter ? `/community/posts?type=${activeFilter}` : '/community/posts';
      const res = await api.get(url);
      if (res.data?.success) setPosts(res.data.posts || []);
    } catch {
      setFeedback({ type: 'error', text: 'Chưa tải được bài viết phản ánh.' });
    } finally {
      setLoading(false);
    }
  };

  const loadFloodPoints = async () => {
    setFloodLoading(true);
    setFloodError(false);
    try {
      const res = await api.get('/maps/flood-points');
      if (res.data?.success) {
        setFloodPoints(res.data.floodPoints || []);
      }
    } catch {
      setFloodError(true);
    } finally {
      setFloodLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, [activeFilter]);

  useEffect(() => {
    loadFloodPoints();
  }, []);

  const openModalWithType = (type = 'DUONG_NGAP') => {
    setLoaiPhanAnh(type);
    setModalOpen(true);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/community/posts', {
        tieuDe,
        noiDung,
        loaiPhanAnh,
        diaChi,
        laAnDanh: laAnDanh ? 1 : 0,
        tenNguoiGui: laAnDanh ? 'Thành viên ẩn danh' : user?.HoTen,
      });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        setModalOpen(false);
        setTieuDe('');
        setNoiDung('');
        setDiaChi('');
        loadPosts();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được phản ánh.' });
    }
  };

  const handleVerifyPost = async (postId) => {
    if (!isAuthenticated) {
      setFeedback({ type: 'error', text: 'Đăng nhập để xác nhận độ chính xác của phản ánh.' });
      return;
    }
    try {
      const res = await api.post(`/community/posts/${postId}/verify`, { agree: true });
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadPosts();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gửi được xác nhận.' });
    }
  };

  const handleDeletePost = async (postId) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.delete(`/community/posts/${postId}`);
      if (res.data?.success) {
        setFeedback({ type: 'success', text: res.data.message });
        loadPosts();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Chưa gỡ được bài phản ánh.' });
    }
  };

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(30px,4vw,48px)] text-[#14201b] leading-[1.08]">
            Phản ánh khu vực quanh HaUI
          </h1>
          <p className="text-sm text-[#14201b]/80 mt-2 max-w-[56ch]">
            Tổng hợp điểm từng ghi nhận ngập, cảnh báo rủi ro cọc ảo và kinh nghiệm thuê phòng thực tế. Bài ẩn danh hiển thị trong 48 giờ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModalWithType(activeFilter || 'DUONG_NGAP')}
          className="ss-btn ss-btn-primary !min-h-[44px] self-start sm:self-end shrink-0"
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          <span>Gửi phản ánh mới</span>
        </button>
      </div>

      {feedback.text && (
        <div role="alert" className={`p-3 rounded-xl border text-xs ${feedback.type === 'success' ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.18)] text-[#0e3a2c]' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        {[
          { id: '', label: 'Tất cả' },
          { id: 'DUONG_NGAP', label: 'Đường ngập' },
          { id: 'LUA_DAO_COC', label: 'Cảnh báo cọc ảo' },
          { id: 'PHONG_KHAC_HINH', label: 'Phòng khác hình' },
          { id: 'DOI_CHI_PHI', label: 'Tăng chi phí' },
          { id: 'KINH_NGHIEM', label: 'Kinh nghiệm thuê' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setActiveFilter(f.id)}
            className={`px-3 py-1.5 rounded-xl border whitespace-nowrap ${
              activeFilter === f.id ? 'bg-[#0e3a2c] text-white border-[#14201b]' : 'bg-white text-[#14201b] border-[rgba(20,32,27,0.1)] hover:border-[rgba(20,32,27,0.18)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {(activeFilter === '' || activeFilter === 'DUONG_NGAP') && (
        <section className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#14201b] flex items-center gap-2">
                <CloudRain className="w-5 h-5 text-amber-600 shrink-0" />
                <span>Điểm từng ghi nhận ngập gần khu vực</span>
              </h2>
              <p className="text-xs text-[#6b766f] mt-0.5">
                Dữ liệu tham khảo từ các phản ánh trước đây; tình trạng thực tế phụ thuộc lượng mưa từng thời điểm.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openModalWithType('DUONG_NGAP')}
                className="text-xs font-semibold text-[#9a5b00] hover:underline"
              >
                + Báo thêm điểm ngập
              </button>
              <Link to="/map" className="text-xs font-semibold text-[#0e3a2c] hover:underline">
                Xem bản đồ
              </Link>
            </div>
          </div>

          {floodLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-xl bg-[#ebe8df] animate-pulse" />
              ))}
            </div>
          ) : floodError ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-xs text-[#4a5650]">
              <span>Chưa tải được dữ liệu điểm từng ghi nhận ngập.</span>
              <button
                type="button"
                onClick={loadFloodPoints}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[rgba(20,32,27,0.18)] font-semibold text-[#14201b] hover:border-[#14201b]"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Thử lại
              </button>
            </div>
          ) : floodPoints.length === 0 ? (
            <p className="text-xs text-[#6b766f]">Chưa có thông tin điểm ngập trong dữ liệu hiện có.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {floodPoints.map((fp) => (
                <div key={fp.MaDiemNgap} className="p-3.5 rounded-xl bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-xs space-y-1.5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#14201b] leading-snug">{fp.TenDiemNgap}</span>
                      <span className="px-2 py-0.5 rounded bg-[#ffe9a8] text-[#14201b] font-semibold text-[11px] shrink-0">
                        {fp.MucDoNgap === 'NGHIEM_TRONG' ? 'Ngập sâu' : fp.MucDoNgap === 'TRUNG_BINH' ? 'Ngập vừa' : 'Đọng nước nhẹ'}
                      </span>
                    </div>
                    <p className="text-[#4a5650] leading-relaxed">{fp.MoTa}</p>
                  </div>
                  <p className="text-[11px] text-[#6b766f] pt-1 border-t border-[rgba(20,32,27,0.1)]/70">
                    Nguồn: {fp.NguonDuLieu || 'Chưa rõ nguồn'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => <div key={n} className="h-36 bg-slate-200 rounded-2xl animate-pulse" />)}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center text-sm text-[#6b766f]">
          Chưa có phản ánh nào trong mục này.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {posts.map((p) => {
            const badge = TYPE_LABELS[p.LoaiPhanAnh] || TYPE_LABELS.KHAC;
            return (
              <article key={p.MaPhanAnh} className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`px-2 py-0.5 rounded-md font-semibold border ${badge.color}`}>{badge.label}</span>
                    {p.LaAnDanh && (
                      <span className="inline-flex items-center gap-1 text-[#6b766f]">
                        <Clock className="w-3 h-3" /> Ẩn danh (48 giờ)
                      </span>
                    )}
                  </div>
                  <h2 className="font-bold text-[#14201b] text-sm sm:text-base">{p.TieuDe}</h2>
                  {p.DiaChi && (
                    <p className="text-xs text-[#6b766f] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" /> {p.DiaChi}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm text-[#14201b] whitespace-pre-line leading-relaxed">{p.NoiDung}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#4a5650] font-medium">{p.TenNguoiGui}</span>
                  <div className="flex items-center gap-2">
                    {(isAdmin || (user && p.MaNguoiDung && Number(p.MaNguoiDung) === Number(user.MaNguoiDung))) && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(p.MaPhanAnh)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Gỡ bài
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVerifyPost(p.MaPhanAnh)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[rgba(20,32,27,0.1)] hover:border-[#14201b] text-[#14201b] font-semibold"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Xác nhận ({p.SoXacNhan || 0})
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-[#0e3a2c]/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePost} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3.5 border border-[rgba(20,32,27,0.1)] text-xs sm:text-sm">
            <h2 className="text-base font-bold text-[#14201b]">Gửi phản ánh cộng đồng</h2>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Phân loại</label>
              <select value={loaiPhanAnh} onChange={(e) => setLoaiPhanAnh(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white">
                <option value="DUONG_NGAP">Điểm đọng nước / đường ngập</option>
                <option value="LUA_DAO_COC">Cảnh báo cọc ảo</option>
                <option value="PHONG_KHAC_HINH">Phòng thực tế khác hình</option>
                <option value="DOI_CHI_PHI">Tăng chi phí bất hợp lý</option>
                <option value="KINH_NGHIEM">Kinh nghiệm thuê phòng</option>
                <option value="KHAC">Khác</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Tiêu đề</label>
              <input type="text" required value={tieuDe} onChange={(e) => setTieuDe(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
            </div>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Địa chỉ liên quan</label>
              <input type="text" value={diaChi} onChange={(e) => setDiaChi(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
            </div>
            <div>
              <label className="block font-semibold text-[#14201b] mb-1">Nội dung chi tiết</label>
              <textarea rows={3} required value={noiDung} onChange={(e) => setNoiDung(e.target.value)} className="w-full p-3 rounded-xl border border-[rgba(20,32,27,0.18)]" />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#14201b] cursor-pointer">
              <input type="checkbox" checked={laAnDanh} onChange={(e) => setLaAnDanh(e.target.checked)} />
              <span>Đăng ẩn danh (tự ẩn sau 48 giờ)</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold">Hủy</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-xs font-semibold">Đăng phản ánh</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
