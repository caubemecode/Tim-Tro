# Thiết kế cơ sở dữ liệu SafeStay

Hệ quản trị cơ sở dữ liệu: **Microsoft SQL Server 2022** (`Vietnamese_CI_AS`).

## Nhóm bảng chính trong hệ thống

### 1. Tài khoản và phân quyền
- `NGUOIDUNG`: Thông tin tài khoản, email, số điện thoại, mật khẩu băm, vai trò (`SINHVIEN`, `CHUTRO`, `QUANTRIVIEN`), trạng thái hoạt động và liên kết đăng nhập Google/Facebook.
- `SINHVIEN`, `CHUTRO`, `QUANTRIVIEN`: Thông tin mở rộng theo từng nhóm người dùng.
- `MAOTP`: Lưu mã băm OTP xác thực đăng ký và đặt lại mật khẩu.
- `YEUCAUXACMINH`: Hồ sơ đăng ký nâng cấp lên tài khoản Chủ trọ (họ tên theo CCCD, số CCCD, số điện thoại, địa chỉ nhà trọ).

### 2. Danh mục địa lý và phòng trọ
- `TRUONGDAIHOC`: Danh mục 162 trường đại học 3 miền Bắc, Trung, Nam kèm tọa độ và cờ `NoiTruBatBuoc` cho các trường Quân đội / Công an.
- `KHUVUC`: Các khu vực, quận/huyện, tỉnh/thành phố và miền (`BAC`, `TRUNG`, `NAM`).
- `LOAIPHONG`, `TIENICH`: Loại hình phòng trọ và danh sách tiện ích.
- `TINDANG`, `TINDANG_TIENICH`, `HINHANHTIN`: Tin đăng phòng trọ, bảng giá điện/nước/dịch vụ/gửi xe, kỳ thanh toán, nội thất bàn giao, giờ mở cổng và hình ảnh thực tế.
- `PHONGYEUTHICH`, `DANHGIA`: Phòng đã lưu và đánh giá từ người đã đi xem thực tế.

### 3. Lịch xem phòng và mã giảm giá tháng đầu
- `LICHXEMPHONG`: Lịch hẹn xem phòng trực tiếp trong khung giờ 07:00 – 20:00 và lịch sử phản hồi của chủ trọ.
- `CHUONGTRINHUUDAI`, `CHUONGTRINHUUDAI_PHONG`: Chương trình mã giảm giá tiền thuê tháng đầu, hạn mức số lượng, thời hạn và danh sách phòng áp dụng.
- `YEUCAUUUDAI`: Lượt giữ mã của người thuê, số tiền giảm cố định tại thời điểm giữ và trạng thái xác nhận đối chiếu hai chiều.

### 4. Ở ghép, nhắn tin, cộng đồng và tư vấn
- `HOSOOGHEP`, `LOIMOIKETNOI`: Hồ sơ thói quen sinh hoạt, ngân sách tìm bạn ở ghép và lời mời kết nối.
- `CUOCTROCHUYEN`, `THANHVIENCUOCTROCHUYEN`, `TINNHAN`: Hội thoại trực tiếp thời gian thực.
- `KHUYENVUNGNGAP`, `PHANANHCONGDONG`, `HINHANHPHANANH`, `XACNHANPHANANH`: Điểm ngập mùa mưa và bản tin phản ánh khu vực.
- `PHIENCHATBOT`, `TINNHANCHATBOT`, `KHOTRITHUC`: Lịch sử tư vấn Chatbot và kho bài viết hướng dẫn thuê trọ an toàn.
- `BAOCAOVIPHAM`, `THONGBAO`, `CAUHINHHETHONG`, `LICHSUTRANGTHAI`: Báo cáo vi phạm, thông báo ứng dụng, tham số vận hành và nhật ký thao tác quản trị.

---

**Tác giả: NDK**
