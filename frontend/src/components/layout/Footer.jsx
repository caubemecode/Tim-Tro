import React from 'react';
import { Link } from 'react-router-dom';
import { Home, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#0e3a2c] text-white/75 mt-12">
      <div className="ss-wrap py-12 lg:py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <span className="w-9 h-9 rounded-[11px] bg-[#c4f26a] text-[#0e3a2c] grid place-items-center">
              <Home className="w-4 h-4 stroke-[2.2]" />
            </span>
            <span className="font-display font-extrabold text-2xl tracking-[-0.04em]">SafeStay</span>
          </Link>
          <p className="text-sm text-white/75 leading-relaxed max-w-sm">
            Tìm phòng trọ quanh trường, xem rõ đơn giá điện nước tách biệt tiền cọc, nhận giảm giá trực tiếp tiền thuê tháng đầu khi ký hợp đồng và đặt lịch xem với chủ nhà.
          </p>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-white">Tìm phòng</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/rooms" className="hover:text-[#c4f26a] transition-colors">Phòng đang còn trống</Link></li>
            <li><Link to="/rooms?hasVoucher=1" className="hover:text-[#c4f26a] transition-colors">Có ưu đãi tháng đầu</Link></li>
            <li><Link to="/rooms?universityId=1" className="hover:text-[#c4f26a] transition-colors">Gần HaUI Cơ sở 1</Link></li>
            <li><Link to="/rooms?universityId=2" className="hover:text-[#c4f26a] transition-colors">Gần HaUI Cơ sở 2</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-white">Tiện ích</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/compare" className="hover:text-[#c4f26a] transition-colors">So sánh chi phí phòng</Link></li>
            <li><Link to="/map" className="hover:text-[#c4f26a] transition-colors">Bản đồ & điểm từng ngập</Link></li>
            <li><Link to="/roommates" className="hover:text-[#c4f26a] transition-colors">Tìm người ở ghép</Link></li>
            <li><Link to="/community" className="hover:text-[#c4f26a] transition-colors">Phản ánh & góp ý khu vực</Link></li>
            <li><Link to="/chatbot" className="hover:text-[#c4f26a] transition-colors">Hỏi về phòng</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-white">Khu vực quanh HaUI</h3>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
              <span>Minh Khai, Phố Nhổn, Nguyên Xá</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
              <span>Cầu Diễn, Phúc Diễn, Phú Diễn</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
              <span>Tây Tựu (HaUI Cơ sở 2)</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
              <span>Mai Dịch, Hồ Tùng Mậu</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="bg-[#c4f26a] text-[#1b1b4d]">
        <div className="ss-wrap pt-7 sm:pt-10 pb-6">
          <div className="flex items-center justify-center gap-3 sm:gap-5 select-none">
            <span className="w-11 h-11 sm:w-16 sm:h-16 rounded-2xl bg-[#0e3a2c] text-[#c4f26a] grid place-items-center shrink-0">
              <Home className="w-6 h-6 sm:w-9 sm:h-9 stroke-[2.2]" />
            </span>
            <p className="font-display font-extrabold text-[clamp(48px,8vw,116px)] tracking-[-0.06em] leading-[0.9] text-[#0e3a2c]">
              SafeStay
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-[rgba(27,27,77,0.16)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#1b1b4d]/80">
            <p>© 2026 SafeStay</p>
            <div className="flex flex-wrap items-center gap-5 font-semibold text-[#1b1b4d]">
              <Link to="/terms" className="hover:underline underline-offset-4">Điều khoản sử dụng</Link>
              <Link to="/privacy" className="hover:underline underline-offset-4">Chính sách bảo mật</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
