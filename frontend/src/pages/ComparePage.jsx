import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  GitCompare,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ImageOff,
  Tag,
  Plus,
} from 'lucide-react';
import api from '../services/api';
import { formatVndPrice } from '../components/rooms/RoomCard';

// Bảng so sánh chi tiết từ 2 đến 4 phòng trọ
export default function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawIds = (searchParams.get('ids') || '').trim();
  const universityId = searchParams.get('universityId') || '1';

  const [compareData, setCompareData] = useState(null);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [pickedIds, setPickedIds] = useState([]);
  const [occupants, setOccupants] = useState(1);
  const [vehicles, setVehicles] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/rooms?limit=30')
      .then((res) => {
        if (res.data?.success) setAvailableRooms(res.data.data || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!rawIds) {
      setCompareData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadComparison() {
      setLoading(true);
      setError('');
      try {
        const qs = new URLSearchParams({
          ids: rawIds,
          universityId,
          occupantCount: String(occupants),
          vehicleCount: String(vehicles),
        });
        const res = await api.get(`/rooms/compare?${qs.toString()}`);
        if (!cancelled && res.data?.success) {
          setCompareData(res.data);
        }
      } catch {
        if (!cancelled) setError('Chưa tải được bảng so sánh. Vui lòng thử lại.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadComparison();
    return () => {
      cancelled = true;
    };
  }, [rawIds, universityId, occupants, vehicles]);

  const togglePick = (id) => {
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const applyPicked = () => {
    if (pickedIds.length < 2) return;
    setSearchParams({ ids: pickedIds.join(','), universityId });
  };

  const addAnotherRoom = (roomId) => {
    const existing = rawIds
      .split(',')
      .map((x) => parseInt(x, 10))
      .filter((n) => Number.isInteger(n));
    if (existing.includes(roomId) || existing.length >= 4) return;
    setSearchParams({ ids: [...existing, roomId].join(','), universityId });
  };

  if (!rawIds) {
    return (
      <div className="ss-wrap max-w-5xl py-6 space-y-6">
        <div className="ss-phead space-y-2">
          <h1 className="font-display font-bold text-[clamp(30px,4vw,48px)] text-[#14201b] leading-[1.08]">
            So sánh phòng trọ
          </h1>
          <p className="text-sm text-[#14201b]/80 max-w-[54ch]">
            Chọn từ 2 đến 4 phòng đang còn trống để đối chiếu tiền thuê, tổng chi phí tháng đầu, ưu đãi và khoảng cách đường thẳng.
          </p>
        </div>

        {availableRooms.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center space-y-3">
            <p className="text-sm text-[#4a5650]">Chưa có phòng nào được chọn để so sánh.</p>
            <Link to="/rooms" className="inline-block px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold">
              Mở danh sách tìm phòng
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#14201b]">
                Chọn phòng ({pickedIds.length}/4 đã chọn)
              </span>
              <button
                type="button"
                onClick={applyPicked}
                disabled={pickedIds.length < 2}
                className="px-4 py-2 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold"
              >
                So sánh {pickedIds.length >= 2 ? `(${pickedIds.length} phòng)` : '(chọn ít nhất 2)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableRooms.map((r) => {
                const selected = pickedIds.includes(r.MaTin);
                return (
                  <button
                    key={r.MaTin}
                    type="button"
                    onClick={() => togglePick(r.MaTin)}
                    className={`text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      selected ? 'border-[#14201b] bg-[#eef8d9]/80' : 'border-[rgba(20,32,27,0.1)] bg-white hover:border-[rgba(20,32,27,0.18)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#14201b] truncate">
                        #{r.MaTin} · {r.TieuDe}
                      </p>
                      <p className="text-xs text-[#6b766f] truncate">
                        {r.TenKhuVuc}{r.TinhThanh ? ` · ${r.TinhThanh}` : ''} · {r.DienTich} m²
                      </p>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#0e3a2c] shrink-0">
                      {formatVndPrice(r.GiaThue)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-4 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-1/3" />
        <div className="h-96 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  const rooms = compareData?.rooms || [];
  const unavailableIds = compareData?.unavailableIds || [];
  const completeCostRooms = rooms.filter((r) => !r.costEstimate?.hasMissingFees);
  const lowestCompleteRoomId =
    completeCostRooms.length >= 2
      ? completeCostRooms.reduce((best, cur) =>
          cur.costEstimate.totals.firstMonth.estimatedTotal < best.costEstimate.totals.firstMonth.estimatedTotal
            ? cur
            : best
        ).MaTin
      : null;

  return (
    <div className="ss-wrap py-6 space-y-6">
      <div className="ss-phead flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Link to="/rooms" className="inline-flex items-center gap-1 text-xs font-semibold text-[#14201b]/80 hover:text-[#14201b] mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại danh sách phòng
          </Link>
          <h1 className="font-display font-bold text-[clamp(28px,3.8vw,44px)] text-[#14201b] leading-[1.08]">
            Bảng so sánh phòng
          </h1>
          {compareData?.targetUniversity && (
            <p className="text-xs sm:text-sm text-[#14201b]/80 mt-2">
              Mốc tính khoảng cách đường thẳng: <strong>{compareData.targetUniversity}</strong>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-[rgba(20,32,27,0.1)]">
            <span className="text-[#4a5650]">Số người:</span>
            <select
              value={occupants}
              onChange={(e) => setOccupants(parseInt(e.target.value, 10))}
              className="font-semibold text-[#14201b] bg-transparent outline-none"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n} người</option>
              ))}
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-[rgba(20,32,27,0.1)]">
            <span className="text-[#4a5650]">Số xe:</span>
            <select
              value={vehicles}
              onChange={(e) => setVehicles(parseInt(e.target.value, 10))}
              className="font-semibold text-[#14201b] bg-transparent outline-none"
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>{n} xe</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="px-3 py-1.5 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-[#14201b] font-semibold hover:border-[#14201b]"
          >
            Chọn lại phòng
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {unavailableIds.length > 0 && (
        <div role="alert" className="p-4 rounded-xl bg-[#ffe9a8]/55 border border-[rgba(154,91,0,0.22)] text-[#14201b] text-xs sm:text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Một số tin trong liên kết so sánh đã ngừng hiển thị:</strong>{' '}
            {unavailableIds.map((u) => `Phòng #${u.maTin} (${u.reason})`).join(', ')}. Các tin còn hiệu lực vẫn được giữ lại bên dưới.
          </div>
        </div>
      )}

      {rooms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#14201b]">Không còn tin công khai nào trong danh sách so sánh này.</p>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="px-4 py-2 rounded-xl bg-[#0e3a2c] text-white text-sm font-semibold"
          >
            Chọn phòng khác để so sánh
          </button>
        </div>
      ) : (
        <>
          {rooms.length === 1 && availableRooms.length > 1 && (
            <div className="p-4 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] text-xs text-[#14201b] flex flex-wrap items-center justify-between gap-2">
              <span>Hiện chỉ có 1 phòng trong bảng. Chọn thêm phòng để đối chiếu:</span>
              <div className="flex flex-wrap gap-1.5">
                {availableRooms
                  .filter((r) => r.MaTin !== rooms[0].MaTin)
                  .slice(0, 3)
                  .map((r) => (
                    <button
                      key={r.MaTin}
                      type="button"
                      onClick={() => addAnotherRoom(r.MaTin)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[rgba(14,58,44,0.2)] text-[#0e3a2c] font-semibold"
                    >
                      <Plus className="w-3 h-3" /> Phòng #{r.MaTin}
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="overflow-x-auto bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] shadow-sm">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[rgba(20,32,27,0.1)] bg-[#f4f2ec]">
                  <th className="p-4 w-48 text-xs font-bold text-[#4a5650] uppercase">Tiêu chí</th>
                  {rooms.map((room) => (
                    <th key={room.MaTin} className="p-4 w-64 align-top">
                      <div className="space-y-2.5">
                        <div className="w-full h-32 rounded-xl overflow-hidden bg-[#ebe8df] border border-[rgba(20,32,27,0.1)] flex items-center justify-center">
                          {room.thumbnail ? (
                            <img src={room.thumbnail} alt={room.TieuDe} className="w-full h-full object-cover" />
                          ) : (
                            <div className="text-slate-400 flex flex-col items-center text-[11px]">
                              <ImageOff className="w-5 h-5" />
                              <span>Chưa có ảnh</span>
                            </div>
                          )}
                        </div>
                        <Link to={`/rooms/${room.MaTin}`} className="font-bold text-sm text-[#14201b] hover:text-[#0e3a2c] line-clamp-2 block">
                          #{room.MaTin} · {room.TieuDe}
                        </Link>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Giá thuê gốc</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 font-mono font-bold text-[#0e3a2c]">
                      {formatVndPrice(r.GiaThue)}/tháng
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Ưu đãi tháng đầu</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5">
                      {r.bestVoucher ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e3a2c] bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] px-2 py-1 rounded-lg">
                          <Tag className="w-3.5 h-3.5 shrink-0" />
                          {r.bestVoucher.badgeText}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Không có</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#eef8d9]/30">
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#eef8d9]/60">Ước tính tháng đầu ({occupants} người, {vehicles} xe)</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5">
                      <strong className="font-mono text-[#14201b]">
                        ~{formatVndPrice(r.costEstimate.totals.firstMonth.estimatedTotal)}
                      </strong>
                      {lowestCompleteRoomId === r.MaTin && (
                        <span className="block text-[11px] font-semibold text-[#0e3a2c] mt-0.5">
                          Thấp nhất (đã đủ biểu phí)
                        </span>
                      )}
                      {r.costEstimate.hasMissingFees && (
                        <span className="block text-[11px] text-amber-700 mt-0.5">
                          Chưa đủ: {r.costEstimate.missingFees.join(', ')} (không xếp thấp nhất)
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Ước tính từ tháng 2</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 font-mono font-semibold text-[#14201b]">
                      ~{formatVndPrice(r.costEstimate.totals.subsequentMonth.estimatedTotal)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Tiền cọc hoàn lại</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 font-mono text-[#14201b]">
                      {r.TienCoc !== null ? formatVndPrice(r.TienCoc) : 'Chưa ghi rõ'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Khoảng cách đường thẳng</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 text-xs text-[#14201b] font-medium">
                      {r.distanceLabel}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Diện tích</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 text-[#14201b]">{r.DienTich} m²</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Điểm từng ngập gần khu vực</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 text-xs">
                      {r.floodAssessment?.points?.length > 0 ? (
                        <span className="text-[#9a5b00] font-medium">
                          Có {r.floodAssessment.points.length} điểm ghi nhận gần khu vực
                        </span>
                      ) : (
                        <span className="text-[#6b766f]">Chưa có thông tin điểm ngập gần phòng</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#14201b] bg-[#f4f2ec]/50">Xác minh chủ trọ</td>
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5 text-xs">
                      {r.ChuTroXacMinh ? (
                        <span className="inline-flex items-center gap-1 text-[#0e3a2c] font-semibold">
                          <ShieldCheck className="w-4 h-4" /> Đã xác minh chủ trọ
                        </span>
                      ) : (
                        <span className="text-[#6b766f]">Thông tin do chủ trọ cung cấp</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 bg-[#f4f2ec]/50" />
                  {rooms.map((r) => (
                    <td key={r.MaTin} className="p-3.5">
                      <Link
                        to={`/rooms/${r.MaTin}`}
                        className="block text-center py-2 px-3 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
                      >
                        Xem chi tiết
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
