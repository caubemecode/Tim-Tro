# Các kịch bản kiểm thử thực tế

Bộ kiểm thử tự động trong thư mục `tests/` (`tests/regression.test.js` và `tests/api.test.js`) kiểm tra trực tiếp trên máy chủ Express, Socket.IO và cơ sở dữ liệu SQL Server các tình huống sau:

1. **Tra cứu phòng trọ 3 miền và trường Quân đội / Công an**:
   - Lọc phòng theo miền Bắc, Trung, Nam, theo tỉnh/thành phố (Hà Nội, Đà Nẵng, Huế, Gia Lai, TP.HCM, Cần Thơ...) và bán kính quanh trường đại học.
   - Khi chọn trường thuộc khối Quân đội hoặc Công an có `NoiTruBatBuoc = 1`, giao diện và Chatbot thông báo rõ quy định ở nội trú, không gợi ý sai phòng thuê ngoài.

2. **Đăng ký tài khoản, xác thực OTP và đăng ký làm Chủ trọ**:
   - Người dùng mới đăng ký nhận mã OTP 6 số (lưu dạng băm trong CSDL), kích hoạt tài khoản thành công.
   - Gửi biểu mẫu đăng ký làm Chủ trọ kèm họ tên theo CCCD, số CCCD, số điện thoại và địa chỉ nhà trọ; Quản trị viên duyệt hồ sơ và quyền `CHUTRO` có hiệu lực ngay trên phiên hiện tại.

3. **Chu trình đăng tin và kiểm duyệt phòng trọ**:
   - Chủ trọ lưu bản nháp hoặc gửi tin chờ duyệt (yêu cầu tối thiểu 3 ảnh phòng). Tin chưa duyệt hoặc đã đánh dấu hết phòng không hiển thị trên trang tìm kiếm công khai.
   - Sau khi Quản trị viên duyệt, phòng xuất hiện trên trang danh sách, bản đồ và Chatbot.

4. **Đặt lịch xem phòng (07:00 – 20:00) và đánh giá sau khi đi xem**:
   - Hệ thống chặn đặt lịch ngoài khung 07:00 – 20:00, chặn đặt sát giờ hoặc trùng lịch đang chờ trên cùng phòng.
   - Chỉ người thuê đã hoàn thành buổi xem phòng hoặc hoàn tất đối chiếu ưu đãi mới gửi được đánh giá sao cho phòng đó.

5. **Mã giảm giá tháng đầu và chống tranh chấp số lượng**:
   - Khi hai người cùng bấm giữ 1 lượt mã cuối cùng tại một thời điểm, giao dịch khóa dòng trong SQL Server đảm bảo chỉ đúng 1 người giữ thành công.
   - Các lượt giữ quá hạn không xác nhận được tự động thu hồi lại số lượng.

6. **Chatbot tư vấn và kẻ bảng so sánh phòng**:
   - Hiểu các cách hỏi tự nhiên như *"tầm 2tr5 gần Công nghiệp Nhổn"*, *"trọ tại Pleiku Gia Lai"*, *"so sánh phòng 1 và 2"*.
   - Không tạo mã phòng hoặc giá tiền ngoài dữ liệu có thật trong SQL Server.

---

**Tác giả: NDK**
