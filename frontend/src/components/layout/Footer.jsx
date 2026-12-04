import React from 'react';
import { Link } from 'react-router-dom';
import { Home, MapPin } from 'lucide-react';

const FOOTER_LINKS = [
  {
    title: 'Tìm phòng',
    links: [
      { label: 'Phòng còn trống', to: '/rooms' },
      { label: 'Phòng có giảm tháng đầu', to: '/rooms?hasVoucher=1' },
      { label: 'Gần HaUI Cơ sở 1', to: '/rooms?universityId=1' },
      { label: 'Gần HaUI Cơ sở 2', to: '/rooms?universityId=2' },
    ],
  },
  {
    title: 'Trước khi thuê',
    links: [
      { label: 'So sánh chi phí phòng', to: '/compare' },
      { label: 'Bản đồ điểm từng ngập', to: '/map' },
      { label: 'Tìm người ở ghép', to: '/roommates' },
      { label: 'Phản ánh khu vực', to: '/community' },
      { label: 'Hỏi về phòng', to: '/chatbot' },
    ],
  },
];

const AREAS = [
  'Minh Khai, Phố Nhổn, Nguyên Xá',
  'Cầu Diễn, Phúc Diễn, Phú Diễn',
  'Tây Tựu, gần HaUI Cơ sở 2',
  'Mai Dịch, Hồ Tùng Mậu',
];

export default function Footer() {
  return (
    <footer className="bg-[#0e3a2c] text-white/75 mt-16">
      <div className="ss-wrap py-12 lg:py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <span className="w-9 h-9 rounded-[11px] bg-[#c4f26a] text-[#0e3a2c] grid place-items-center">
              <Home className="w-4 h-4 stroke-[2.2]" />
            </span>
            <span className="font-display font-bold text-2xl tracking-[-0.03em]">SafeStay</span>
          </Link>
          <p className="text-sm text-white/70 leading-relaxed max-w-sm">
            Tin cho thuê phòng quanh Đại học Công nghiệp Hà Nội. Giá thuê, điện nước và tiền cọc ghi riêng từng khoản, hẹn xem trực tiếp với chủ nhà.
          </p>
          <Link
            to="/profile?tab=become-landlord"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#c4f26a] ss-link"
          >
            Đăng phòng cho thuê
          </Link>
        </div>

        {FOOTER_LINKS.map((col) => (
          <div key={col.title} className="lg:col-span-2 space-y-3">
            <h3 className="font-sans text-sm font-semibold text-white">{col.title}</h3>
            <ul className="space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-white transition-colors ss-link">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="lg:col-span-4 space-y-3">
          <h3 className="font-sans text-sm font-semibold text-white">Khu vực có tin đăng</h3>
          <ul className="space-y-2.5 text-sm">
            {AREAS.map((a) => (
              <li key={a} className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
                <Link to={`/rooms?keyword=${encodeURIComponent(a.split(',')[0])}`} className="hover:text-white transition-colors">
                  {a}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-[#c4f26a] text-[#0e3a2c]">
        <div className="ss-wrap pt-8 sm:pt-10 pb-6">
          <p
            aria-hidden="true"
            className="font-display font-bold text-center text-[clamp(56px,11vw,150px)] tracking-[-0.055em] leading-[0.85] select-none"
          >
            SafeStay
          </p>

          <div className="mt-7 pt-5 border-t border-[rgba(14,58,44,0.18)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <p>© {new Date().getFullYear()} SafeStay</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
              <Link to="/terms" className="ss-link">Điều khoản sử dụng</Link>
              <Link to="/privacy" className="ss-link">Chính sách bảo mật</Link>
              <a href="/credits.html" className="ss-link font-normal">Ảnh minh họa từ Wikimedia Commons</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
