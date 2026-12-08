# Danh sách REST API chính

Địa chỉ gốc khi chạy cục bộ: `http://localhost:5000/api`

## 1. Xác thực và tài khoản (`/api/auth`)
- `POST /api/auth/register`: Đăng ký tài khoản mới và gửi mã OTP 6 số.
- `POST /api/auth/verify-otp`: Xác thực mã OTP kích hoạt tài khoản.
- `POST /api/auth/login`: Đăng nhập bằng email, tên tài khoản hoặc số điện thoại.
- `GET /api/auth/oauth/:provider/start`: Đăng nhập qua Google hoặc Facebook.
- `GET /api/auth/me`: Lấy thông tin phiên đăng nhập hiện tại.
- `PUT /api/auth/profile`: Cập nhật thông tin cá nhân.
- `POST /api/auth/request-landlord`: Gửi hồ sơ CCCD đăng ký mở quyền Chủ trọ.

## 2. Phòng trọ và danh mục (`/api/rooms`, `/api/categories`, `/api/maps`)
- `GET /api/categories/all`: Lấy danh sách trường đại học 3 miền, khu vực, loại phòng và tiện ích.
- `GET /api/rooms`: Tìm kiếm và lọc phòng theo miền, tỉnh/thành, trường đại học, bán kính, mức giá và tiện ích.
- `GET /api/rooms/compare`: Đối chiếu chi phí từ 2 đến 4 phòng.
- `GET /api/rooms/:id`: Xem thông tin chi tiết phòng trọ.
- `GET /api/rooms/:id/cost-estimate`: Tính tổng chi phí hàng tháng và khoản cần chuẩn bị khi dọn vào.
- `GET /api/maps/markers`: Lấy tọa độ phòng trọ, trường học và điểm ngập để hiển thị bản đồ.

## 3. Mã giảm giá và lịch hẹn (`/api/vouchers`, `/api/appointments`)
- `GET /api/vouchers/public`: Danh sách mã giảm giá đang mở, thể lệ và các phòng trọ áp dụng.
- `POST /api/vouchers/claim`: Giữ mã giảm giá tháng đầu cho phòng đã chọn.
- `POST /api/vouchers/claims/:id/confirm`: Xác nhận đối chiếu số tiền giảm giữa người thuê và chủ trọ.
- `POST /api/appointments`: Đặt lịch hẹn đi xem phòng (khung giờ 07:00 – 20:00).
- `PUT /api/appointments/:id/status`: Chủ trọ xác nhận, đề xuất giờ khác hoặc đánh dấu hoàn thành buổi xem.

## 4. Chatbot tư vấn, ở ghép và cộng đồng (`/api/chatbot`, `/api/roommates`, `/api/community`)
- `POST /api/chatbot/chat`: Gửi câu hỏi tìm phòng hoặc yêu cầu kẻ bảng so sánh phòng.
- `GET /api/chatbot/quota`: Kiểm tra số lượt hỏi còn lại trong ngày và trạng thái khóa Gemini.
- `GET /api/roommates/matches`: Xem danh sách hồ sơ ở ghép phù hợp.
- `GET /api/community/posts` & `POST /api/community/posts`: Xem và đăng phản ánh tình hình khu vực.

## 5. Kênh Chủ trọ và Quản trị viên (`/api/landlord`, `/api/admin`)
- `GET /api/landlord/listings`, `POST /api/landlord/listings`: Quản lý và đăng tin phòng trọ.
- `PATCH /api/landlord/listings/:id/availability`: Cập nhật nhanh tình trạng còn phòng / hết phòng.
- `GET /api/admin/statistics`: Số liệu vận hành toàn hệ thống.
- `PUT /api/admin/listings/:id/moderate`: Duyệt hoặc từ chối tin đăng.
- `PUT /api/admin/landlord-requests/:id`: Duyệt hồ sơ nâng cấp tài khoản Chủ trọ.
- `POST /api/vouchers/admin/campaigns`, `PUT /api/vouchers/admin/campaigns/:id`, `PATCH .../quota`, `DELETE ...`: Quản trị viên thêm, sửa, cấp số lượng và xóa mã giảm giá.
- `PUT /api/admin/gemini-config` & `POST /api/admin/gemini-test`: Lưu và kiểm tra kết nối Google Gemini API.

---

**Tác giả: NDK**
