import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  GitCompare, ArrowLeft, CheckCircle2, XCircle, AlertTriangle, 
  ShieldCheck, Compass, Sparkles, Building2, MapPin
} from 'lucide-react';
import api from '../services/api';

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const roomIds = searchParams.get('ids') || '1,2';
  const universityId = searchParams.get('universityId') || '1';

  const [compareData, setCompareData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadComparison() {
      setLoading(true);
      try {
        const res = await api.get(`/rooms/compare?ids=${roomIds}&universityId=${universityId}`);
        if (res.data.success) {
          setCompareData(res.data);
        }
      } catch (err) {
        console.error('Compare error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadComparison();
  }, [roomIds, universityId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-4 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-1/4"></div>
        <div className="h-96 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!compareData || compareData.rooms.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-800">Chưa có dữ liệu phòng để so sánh</h2>
        <p className="text-sm text-slate-500 mt-2">Vui lòng chọn từ 2 đến 4 phòng từ danh sách tìm kiếm.</p>
        <Link to="/rooms" className="text-brand-600 font-semibold mt-4 inline-block">Tìm phòng trọ</Link>
      </div>
    );
  }

  const { rooms, targetUniversity } = compareData;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div>
        <Link to="/rooms" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 mb-3">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách phòng
        </Link>
        <div className="flex flex-col md:flex-row items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <GitCompare className="w-7 h-7 text-brand-600" />
              <span>Bảng so sánh phòng trọ đa tiêu chí</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Điểm mốc tính khoảng cách: <strong className="text-slate-800">{targetUniversity}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* COMPARISON MATRIX TABLE */}
      <div className="overflow-x-auto bg-white rounded-3xl border border-slate-200 shadow-sm">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50">
              <th className="p-4 w-48 text-xs font-bold text-slate-500 uppercase tracking-wider">Tiêu chí đối chiếu</th>
              {rooms.map(room => (
                <th key={room.MaTin} className="p-4 w-64 align-top">
                  <div className="space-y-3">
                    <img
                      src={room.thumbnail}
                      alt={room.TieuDe}
                      className="w-full h-36 object-cover rounded-xl border border-slate-200"
                    />
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-100 text-brand-800 block w-fit mb-1">
                        Phòng #{room.MaTin}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm line-clamp-2 hover:text-brand-600">
                        <Link to={`/rooms/${room.MaTin}`}>{room.TieuDe}</Link>
                      </h4>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            
            {/* Row 1: Rent Price */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Giá thuê niêm yết</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 font-extrabold text-brand-700 text-base">
                  {r.GiaThue.toLocaleString('vi-VN')} đ/tháng
                </td>
              ))}
            </tr>

            {/* Row 2: Deposit */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Tiền cọc ban đầu</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 text-slate-700 font-medium">
                  {r.TienCoc ? `${r.TienCoc.toLocaleString('vi-VN')} đ` : '0 đ'}
                </td>
              ))}
            </tr>

            {/* Row 3: Estimated Monthly Total */}
            <tr className="hover:bg-slate-50/50 bg-brand-50/20">
              <td className="p-4 font-bold text-brand-900 bg-brand-50/40">
                Tổng sinh hoạt dự kiến (Điện + Nước + Dịch vụ)
              </td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 font-bold text-slate-900">
                  ~{r.costEstimate.totals.monthlyTotal.toLocaleString('vi-VN')} đ
                  <span className="block text-[11px] font-normal text-slate-500">
                    (~{r.costEstimate.totals.perPersonMonthly.toLocaleString('vi-VN')} đ/bạn khi ở 2)
                  </span>
                </td>
              ))}
            </tr>

            {/* Row 4: Distance to Campus */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Khoảng cách tới trường</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Compass className="w-4 h-4 text-brand-600" />
                    <span>{r.distanceKm} km</span>
                  </div>
                  <span className="text-slate-500 text-[11px] block mt-0.5">
                    ~{r.travelTime.motorbikeMinutes}p xe máy / {r.travelTime.walkingMinutes}p đi bộ
                  </span>
                </td>
              ))}
            </tr>

            {/* Row 5: Area */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Diện tích phòng</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 font-medium text-slate-700">
                  {r.DienTich} m²
                </td>
              ))}
            </tr>

            {/* Row 6: Flood Route Assessment */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Rủi ro đường ngập mưa</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4">
                  {r.floodAssessment.riskLevel === 'AN_TOAN' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ít nguy cơ ngập
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5" /> Tuyến đường có điểm trũng
                    </span>
                  )}
                </td>
              ))}
            </tr>

            {/* Row 7: Landlord Verification */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Xác minh chủ trọ</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4">
                  {r.ChuTroXacMinh ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" /> Đã xác thực CCCD
                    </span>
                  ) : (
                    <span className="text-slate-400">Chưa xác minh</span>
                  )}
                </td>
              ))}
            </tr>

            {/* Row 8: Pros */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Ưu điểm nổi bật</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 space-y-1">
                  {r.pros.map((p, idx) => (
                    <div key={idx} className="flex items-start gap-1 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                      <span>{p}</span>
                    </div>
                  ))}
                </td>
              ))}
            </tr>

            {/* Row 9: Cons */}
            <tr className="hover:bg-slate-50/50">
              <td className="p-4 font-bold text-slate-700 bg-slate-50/30">Điểm cần lưu ý</td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4 space-y-1">
                  {r.cons.length > 0 ? (
                    r.cons.map((c, idx) => (
                      <div key={idx} className="flex items-start gap-1 text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                        <span>{c}</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-slate-400">Không có hạn chế đáng kể</span>
                  )}
                </td>
              ))}
            </tr>

            {/* Action Row */}
            <tr>
              <td className="p-4 bg-slate-50/30"></td>
              {rooms.map(r => (
                <td key={r.MaTin} className="p-4">
                  <Link
                    to={`/rooms/${r.MaTin}`}
                    className="block text-center py-2 px-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold transition"
                  >
                    Xem chi tiết & Đặt lịch
                  </Link>
                </td>
              ))}
            </tr>

          </tbody>
        </table>
      </div>

    </div>
  );
}
