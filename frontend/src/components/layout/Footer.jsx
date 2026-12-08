import React from 'react';
import { Link } from 'react-router-dom';
import { Home, MapPin } from 'lucide-react';

const FOOTER_LINKS = [
  {
    title: 'Tìm theo miền',
    links: [
      { label: 'Phòng trọ Miền Bắc', to: '/rooms?region=BAC' },
      { label: 'Phòng trọ Miền Trung', to: '/rooms?region=TRUNG' },
      { label: 'Phòng trọ Miền Nam', to: '/rooms?region=NAM' },
      { label: 'Kho mã giảm giá tháng đầu', to: '/vouchers' },
    ],
  },
  {
    title: 'Công cụ người thuê',
    links: [
      { label: 'Bảng so sánh chi phí', to: '/compare' },
      { label: 'Bản đồ trường & điểm ngập', to: '/map' },
      { label: 'Tìm bạn ở ghép', to: '/roommates' },
      { label: 'Phản ánh khu vực', to: '/community' },
      { label: 'Hỏi đáp & kẻ bảng so sánh', to: '/chatbot' },
    ],
  },
];

const HOT_AREAS = [
  { label: 'Hà Nội: Nhổn, Cầu Diễn, Bách Khoa, Chùa Láng', to: '/rooms?province=Hà%20Nội' },
  { label: 'Đà Nẵng & Huế: Hòa Khánh, Mỹ An, An Cựu', to: '/rooms?region=TRUNG' },
  { label: 'Gia Lai: Diên Hồng, Phù Đổng (TP. Pleiku)', to: '/rooms?province=Gia%20Lai' },
  { label: 'TP.HCM & Cần Thơ: Làng ĐH Thủ Đức, Bình Thạnh, Ninh Kiều', to: '/rooms?region=NAM' },
];

// Chân trang và liên kết khu vực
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
            Kênh tìm phòng trọ, căn hộ dịch vụ, ký túc xá và ở ghép quanh các trường đại học Bắc · Trung · Nam. Ghi rõ tiền điện, nước, cọc từng khoản; hẹn xem trực tiếp với chủ nhà, không thu cọc giữ chỗ qua mạng.
          </p>
          <Link
            to="/profile?tab=become-landlord"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#c4f26a] ss-link"
          >
            Đăng tin cho thuê phòng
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
          <h3 className="font-sans text-sm font-semibold text-white">Khu vực nhiều sinh viên tìm thuê</h3>
          <ul className="space-y-2.5 text-sm">
            {HOT_AREAS.map((a) => (
              <li key={a.label} className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#c4f26a] shrink-0 mt-0.5" />
                <Link to={a.to} className="hover:text-white transition-colors">
                  {a.label}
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
            <p>© {new Date().getFullYear()} SafeStay · Dữ liệu đại học Bắc - Trung - Nam</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
              <Link to="/terms" className="ss-link">Điều khoản sử dụng</Link>
              <Link to="/privacy" className="ss-link">Chính sách bảo mật</Link>
              <a href="/credits.html" className="ss-link font-normal">Nguồn hình ảnh minh họa</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
