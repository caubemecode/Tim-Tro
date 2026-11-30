import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Users, Building, AlertTriangle, CheckCircle, 
  XCircle, Lock, Unlock, BarChart3, PieChart as PieChartIcon, 
  Layers, MapPin, Eye
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import api from '../services/api';

const COLORS = ['#0284c7', '#0d9488', '#f59e0b', '#ec4899', '#6366f1', '#8b5cf6'];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tabs: 'stats' | 'listings' | 'users' | 'reports'
  const [activeTab, setActiveTab] = useState('stats');

  useEffect(() => {
    loadAdminData();
  }, []);

  async function loadAdminData() {
    setLoading(true);
    try {
      const [statsRes, listRes, usersRes, reportsRes] = await Promise.all([
        api.get('/admin/statistics'),
        api.get('/admin/listings'),
        api.get('/admin/users'),
        api.get('/admin/reports')
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (listRes.data.success) setListings(listRes.data.listings);
      if (usersRes.data.success) setUsers(usersRes.data.users);
      if (reportsRes.data.success) setReports(reportsRes.data.reports);
    } catch (err) {
      console.error('Admin data load error:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleModerateListing = async (roomId, action) => {
    let reason = null;
    if (action === 'REJECT') {
      reason = prompt('Nhập lý do từ chối tin đăng:');
      if (!reason) return;
    }

    try {
      const res = await api.put(`/admin/listings/${roomId}/moderate`, { action, reason });
      if (res.data.success) {
        alert(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleUserLock = async (userId, currentStatus) => {
    const newStatus = currentStatus === 'KHOA' ? 'HOAT_DONG' : 'KHOA';
    try {
      const res = await api.put(`/admin/users/${userId}/status`, { status: newStatus });
      if (res.data.success) {
        alert(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Title & Tabs */}
      <div className="flex flex-col sm:flex-row items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            <span>Dashboard Quản trị Hệ thống SafeStay</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kiểm duyệt tin đăng, đối soát tài khoản, xử lý phản ánh và thống kê báo cáo CSDL thời gian thực
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('stats')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'stats' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Thống kê & Biểu đồ
          </button>
          <button
            onClick={() => setActiveTab('listings')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'listings' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Duyệt tin ({listings.filter(l => l.TrangThai === 'CHO_DUYET').length} chờ)
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Người dùng ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3 py-2 rounded-xl transition ${activeTab === 'reports' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Báo cáo vi phạm ({reports.length})
          </button>
        </div>
      </div>

      {/* TAB 1: REAL-TIME RECHARTS ANALYTICS */}
      {activeTab === 'stats' && stats && (
        <div className="space-y-8">
          
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-xs font-medium text-slate-400">Tổng tài khoản</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.users.total}</div>
              <div className="text-[11px] text-slate-500 mt-1 flex gap-2">
                <span>SV: {stats.users.student}</span> • <span>Chủ trọ: {stats.users.landlord}</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-xs font-medium text-slate-400">Tin đăng phòng</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.listings.total}</div>
              <div className="text-[11px] text-emerald-600 mt-1">
                {stats.listings.approved} đã duyệt • {stats.listings.pending} chờ duyệt
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-xs font-medium text-slate-400">Lịch xem phòng</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.totalAppointments}</div>
              <div className="text-[11px] text-slate-500 mt-1">Tổng lịch hẹn phát sinh</div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-xs font-medium text-slate-400">Kết nối ở ghép</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.roommateStats.matchedCount}</div>
              <div className="text-[11px] text-teal-600 mt-1">
                {stats.roommateStats.totalProfiles} hồ sơ ở ghép đang mở
              </div>
            </div>
          </div>

          {/* 2 Recharts Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Chart 1: Listings by Area */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-brand-600" />
                <span>Phân bố phòng trọ theo Phường / Khu vực (HaUI)</span>
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.charts.areaDistribution}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Số lượng phòng" fill="#0284c7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Price Bracket Distribution */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-teal-600" />
                <span>Phân bố theo khoảng giá thuê</span>
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.charts.priceDistribution}
                      dataKey="count"
                      nameKey="priceRange"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {stats.charts.priceDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* TAB 2: LISTINGS MODERATION */}
      {activeTab === 'listings' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 font-bold text-slate-600">Phòng & Địa chỉ</th>
                <th className="p-4 font-bold text-slate-600">Chủ trọ</th>
                <th className="p-4 font-bold text-slate-600">Giá thuê</th>
                <th className="p-4 font-bold text-slate-600">Trạng thái</th>
                <th className="p-4 font-bold text-slate-600 text-right">Kiểm duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map(room => (
                <tr key={room.MaTin} className="hover:bg-slate-50/50">
                  <td className="p-4">
                    <span className="font-bold text-slate-900 block">{room.TieuDe}</span>
                    <span className="text-slate-400 text-[11px]">{room.DiaChiChiTiet}</span>
                  </td>
                  <td className="p-4">
                    <span className="font-semibold text-slate-800 block">{room.TenChuTro}</span>
                    <span className="text-slate-400 text-[11px]">{room.SdtChuTro}</span>
                  </td>
                  <td className="p-4 font-bold text-brand-700">
                    {room.GiaThue.toLocaleString('vi-VN')} đ
                  </td>
                  <td className="p-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      room.TrangThai === 'DA_DUYET' ? 'bg-emerald-100 text-emerald-800' :
                      room.TrangThai === 'CHO_DUYET' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {room.TrangThai}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    {room.TrangThai === 'CHO_DUYET' && (
                      <>
                        <button
                          onClick={() => handleModerateListing(room.MaTin, 'APPROVE')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition"
                        >
                          Duyệt tin
                        </button>
                        <button
                          onClick={() => handleModerateListing(room.MaTin, 'REJECT')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 font-semibold transition"
                        >
                          Từ chối
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: USERS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 font-bold text-slate-600">Họ tên & Email</th>
                <th className="p-4 font-bold text-slate-600">Số điện thoại</th>
                <th className="p-4 font-bold text-slate-600">Vai trò</th>
                <th className="p-4 font-bold text-slate-600">Trạng thái</th>
                <th className="p-4 font-bold text-slate-600 text-right">Khóa / Mở</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map(u => (
                <tr key={u.MaNguoiDung} className="hover:bg-slate-50/50">
                  <td className="p-4">
                    <span className="font-bold text-slate-900 block">{u.HoTen}</span>
                    <span className="text-slate-400 text-[11px]">{u.Email}</span>
                  </td>
                  <td className="p-4 text-slate-600">{u.SoDienThoai || 'Chưa cung cấp'}</td>
                  <td className="p-4">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                      {u.VaiTro}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      u.TrangThai === 'HOAT_DONG' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {u.TrangThai}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => handleToggleUserLock(u.MaNguoiDung, u.TrangThai)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        u.TrangThai === 'KHOA'
                          ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      {u.TrangThai === 'KHOA' ? 'Mở khóa' : 'Khóa tài khoản'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-bold text-slate-900 text-base">Báo cáo vi phạm từ người dùng</h3>
          {reports.length === 0 ? (
            <p className="text-slate-400 text-xs py-8 text-center">Chưa có báo cáo vi phạm nào.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {reports.map(r => (
                <div key={r.MaBaoCao} className="py-3 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block">{r.LyDo}</span>
                    <span className="text-slate-500">Người báo cáo: {r.TenNguoiBaoCao} ({r.EmailNguoiBaoCao})</span>
                  </div>
                  <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded font-semibold text-[10px]">
                    {r.TrangThai}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

    </div>
  );
}
