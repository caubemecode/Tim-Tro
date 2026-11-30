import React from 'react';
import { Link } from 'react-router-dom';

export function PrivacyPage() {
  return (
    <section className="ss-legal">
      <div className="wrap">
        <h1>Chính sách bảo mật SafeStay</h1>
        <p className="t-lead muted">
          Cập nhật năm 2026 · Dự án hệ thống hỗ trợ tìm phòng trọ và kết nối người ở ghép cho sinh viên HaUI.
        </p>

        <h2>1. Dữ liệu tài khoản được thu thập</h2>
        <p>
          SafeStay chỉ lưu thông tin cần thiết để xác thực người dùng, đăng tin phòng trọ và gợi ý người ở ghép: họ tên, địa chỉ email, vai trò tài khoản, tùy chọn khu vực và lối sống sinh hoạt do người dùng tự khai báo.
        </p>

        <h2>2. Bảo mật mật khẩu và phiên đăng nhập</h2>
        <ul>
          <li>Mật khẩu được băm một chiều trên máy chủ, không lưu dạng văn bản thuần.</li>
          <li>Phiên truy cập sử dụng mã thông báo JWT có thời hạn và kiểm tra phân quyền tại mọi điểm cuối quản trị.</li>
          <li>Mã xác thực OTP đăng ký có hiệu lực 5 phút và chỉ dùng một lần.</li>
        </ul>

        <h2>3. Quyền riêng tư khi phản ánh cộng đồng</h2>
        <p>
          Người dùng có thể bật chế độ ẩn danh khi gửi cảnh báo đặt cọc hoặc phản ánh tuyến đường ngập. Thông tin tài khoản gửi bài chỉ hiển thị với quản trị viên để chống lạm dụng.
        </p>

        <div className="btn-row">
          <Link className="btn btn--secondary" to="/">Quay lại trang chủ</Link>
        </div>
      </div>
    </section>
  );
}

export function TermsPage() {
  return (
    <section className="ss-legal">
      <div className="wrap">
        <h1>Điều khoản sử dụng SafeStay</h1>
        <p className="t-lead muted">
          Quy định đăng tin phòng trọ, kết nối ở ghép và sử dụng trợ lý SafeStay AI.
        </p>

        <h2>1. Trách nhiệm đối với tin đăng</h2>
        <p>
          Chủ trọ chịu trách nhiệm về tính trung thực của giá phòng, đơn giá điện nước, diện tích và tình trạng phòng trống. Mọi tin đăng phải qua kiểm duyệt trước khi hiển thị công khai.
        </p>

        <h2>2. Quy tắc an toàn giao dịch</h2>
        <ul>
          <li>Sinh viên không chuyển tiền đặt cọc khi chưa xem phòng thực tế và xác minh chủ nhà.</li>
          <li>SafeStay không thu phí môi giới từ sinh viên tìm phòng trên nền tảng.</li>
          <li>Tin đăng vi phạm hoặc sai lệch giá sẽ bị ẩn và ghi nhận trong nhật ký quản trị.</li>
        </ul>

        <h2>3. Phạm vi tư vấn của Chatbot AI</h2>
        <p>
          Trợ lý SafeStay AI chỉ tổng hợp và so sánh dựa trên tin đăng đã duyệt cùng dữ liệu cảnh báo ngập hiện có trong cơ sở dữ liệu. Người thuê cần đối chiếu trực tiếp điều khoản hợp đồng trước khi ký kết.
        </p>

        <div className="btn-row">
          <Link className="btn btn--secondary" to="/">Quay lại trang chủ</Link>
        </div>
      </div>
    </section>
  );
}
