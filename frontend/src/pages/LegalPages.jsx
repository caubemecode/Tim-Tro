import React from 'react';
import { Link } from 'react-router-dom';

export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 sm:p-8 space-y-5 text-sm text-[#14201b] leading-relaxed">
        <div>
          <h1 className="text-2xl font-bold text-[#14201b]">Chính sách bảo mật</h1>
          <p className="text-xs text-[#6b766f] mt-1">Áp dụng cho toàn bộ người dùng khách hàng, chủ trọ và quản trị trên SafeStay.</p>
        </div>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">1. Thông tin tài khoản thu thập</h2>
          <p>
            SafeStay lưu trữ thông tin cần thiết để đăng nhập, liên hệ xem phòng, quản lý tin cho thuê và ghép bạn ở cùng: họ tên, email, số điện thoại và thông tin liên kết Google/Facebook khi bạn chủ động chọn đăng nhập nhanh.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">2. Bảo vệ mật khẩu & quyền riêng tư</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Mật khẩu và mã xác minh OTP đều được mã hóa một chiều trên máy chủ.</li>
            <li>Số điện thoại và email trong mục Ở ghép được ẩn mặc định cho tới khi hai bên đồng ý kết nối.</li>
            <li>Người dùng có thể xóa lịch sử tra cứu cá nhân tại mục Hỏi về phòng bất cứ lúc nào.</li>
          </ul>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">3. Phản ánh khu vực ẩn danh</h2>
          <p>
            Khi bạn chọn đăng phản ánh ẩn danh (ví dụ cảnh báo thu cọc bất thường hoặc điểm ngập nước), tên của bạn không hiển thị công khai và bài ẩn danh tự động đóng sau 48 giờ.
          </p>
        </section>

        <div className="pt-2">
          <Link to="/" className="inline-flex items-center px-4 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b] hover:border-[#14201b]">
            ← Quay lại trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] p-6 sm:p-8 space-y-5 text-sm text-[#14201b] leading-relaxed">
        <div>
          <h1 className="text-2xl font-bold text-[#14201b]">Điều khoản sử dụng</h1>
          <p className="text-xs text-[#6b766f] mt-1">Quy định sử dụng dành cho khách tìm phòng, chủ nhà trọ và ban quản trị.</p>
        </div>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">1. Quy định đăng tin của chủ trọ</h2>
          <p>
            Chủ trọ cam kết đăng đúng ảnh thực tế, địa chỉ, tiền thuê hàng tháng và đơn giá điện, nước, dịch vụ, gửi xe. Tin đăng mới hoặc chỉnh sửa thông tin giá đều qua bước kiểm duyệt trước khi hiển thị công khai.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">2. Xem phòng và nhận ưu đãi tháng đầu</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Khách thuê xem phòng trực tiếp và làm việc với chủ nhà, không chuyển tiền giữ chỗ online khi chưa kiểm tra phòng thực tế.</li>
            <li>Ưu đãi tháng đầu là khoản giảm trực tiếp vào tiền thuê tháng đầu tiên khi hai bên ký hợp đồng thuê ngoài thực tế.</li>
            <li>Nếu phát sinh sai lệch so với mức giảm đã giữ suất, khách hàng hoặc chủ trọ gửi báo chênh lệch để quản trị viên kiểm tra xử lý.</li>
          </ul>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#14201b]">3. Tra cứu tại mục Hỏi về phòng</h2>
          <p>
            Mục Hỏi về phòng tổng hợp dữ liệu từ các tin phòng đang mở cho thuê và danh sách điểm từng ghi nhận ngập để bạn tham khảo nhanh trước khi đặt lịch xem trực tiếp.
          </p>
        </section>

        <div className="pt-2">
          <Link to="/" className="inline-flex items-center px-4 py-2 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b] hover:border-[#14201b]">
            ← Quay lại trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
