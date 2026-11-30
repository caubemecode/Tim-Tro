import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MapPin, CheckCircle2 } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-slate-800">
          {/* Col 1: Brand info */}
          <div className="lg:col-span-4 space-y-3.5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#006ce4] text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-xl font-bold text-white tracking-tight">SafeStay</span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Hệ thống hỗ trợ tìm kiếm phòng trọ, minh bạch tổng chi phí điện nước, cảnh báo tuyến đường ngập và kết nối người ở ghép cho sinh viên Đại học Công nghiệp Hà Nội (HaUI).
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-800 text-emerald-400 border border-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Tin đăng qua kiểm duyệt
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-800 text-sky-400 border border-slate-700">
                SafeStay AI trích dẫn SQL
              </span>
            </div>
          </div>

          {/* Col 2 */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Tìm kiếm</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/rooms" className="hover:text-white transition-colors">Danh sách phòng trọ</Link></li>
              <li><Link to="/rooms?universityId=1" className="hover:text-white transition-colors">Gần HaUI Cơ sở 1</Link></li>
              <li><Link to="/rooms?universityId=2" className="hover:text-white transition-colors">Gần HaUI Cơ sở 2</Link></li>
              <li><Link to="/rooms?maxPrice=2500000" className="hover:text-white transition-colors">Phòng dưới 2,5 triệu</Link></li>
            </ul>
          </div>

          {/* Col 3 */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Tiện ích an toàn</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/map" className="hover:text-white transition-colors">Bản đồ điểm ngập mùa mưa</Link></li>
              <li><Link to="/compare" className="hover:text-white transition-colors">Bảng so sánh phòng trọ</Link></li>
              <li><Link to="/roommates" className="hover:text-white transition-colors">Ghép bạn ở cùng theo lối sống</Link></li>
              <li><Link to="/chatbot" className="hover:text-white transition-colors">Trợ lý ảo SafeStay AI</Link></li>
              <li><Link to="/community" className="hover:text-white transition-colors">Phản ánh cộng đồng 48 giờ</Link></li>
            </ul>
          </div>

          {/* Col 4 */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Khu vực trọng điểm</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>Phố Nhổn & Nguyên Xá, Minh Khai</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>Đường Cầu Diễn, Bắc Từ Liêm</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>Đường Tây Tựu (Gần HaUI CS2)</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>Đường Hồ Tùng Mậu, Cầu Giấy</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom legal row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© 2026 SafeStay · Đồ án nhóm sinh viên Kỹ thuật phần mềm — Trường ĐH Công nghiệp Hà Nội (HaUI).</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/terms" className="hover:text-white transition-colors">Điều khoản sử dụng</Link>
            <Link to="/privacy" className="hover:text-white transition-colors">Chính sách bảo mật</Link>
            <a href="/credits.html" className="hover:text-white transition-colors">Nguồn hình ảnh</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
