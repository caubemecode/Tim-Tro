# TÀI LIỆU RESTFUL API SAFESTAY

Base URL: `http://localhost:5000/api`

---

## 1. XÁC THỰC VÀ TÀI KHOẢN (`/api/auth`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Đăng ký tài khoản (Tạo OTP 6 số, hiệu lực 5 phút) |
| `POST` | `/api/auth/verify-otp` | Public | Xác thực mã OTP và kích hoạt tài khoản |
| `POST` | `/api/auth/resend-otp` | Public | Gửi lại mã OTP mới |
| `POST` | `/api/auth/login` | Public | Đăng nhập bằng Email & Mật khẩu (Trả về JWT) |
| `GET` | `/api/auth/me` | Authenticated | Lấy thông tin tài khoản hiện tại |
| `PUT` | `/api/auth/profile` | Authenticated | Cập nhật hồ sơ cá nhân / Hoàn thiện hồ sơ |
| `GET` | `/api/auth/oauth/status`| Public | Kiểm tra trạng thái tích hợp Google / Facebook / WebAuthn |

---

## 2. PHÒNG TRỌ VÀ TÌM KIẾM (`/api/rooms`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/rooms` | Public | Tìm kiếm phòng trọ với bộ lọc đa tiêu chí (Trường ĐH, bán kính, giá, tiện ích, rủi ro ngập) |
| `GET` | `/api/rooms/:id` | Public | Xem chi tiết phòng, bộ tính chi phí và cảnh báo tuyến đường ngập |
| `GET` | `/api/rooms/compare` | Public | So sánh từ 2 đến 4 phòng cùng lúc |
| `POST` | `/api/rooms/:id/favorite` | Authenticated | Lưu / Bỏ lưu phòng yêu thích |
| `GET` | `/api/rooms/favorites/my` | Authenticated | Lấy danh sách phòng đã lưu |

---

## 3. CHỦ TRỌ (`/api/landlord`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/landlord/statistics` | CHUTRO / ADMIN | Thống kê tin đăng, lượt xem, lịch hẹn và tỷ lệ chuyển đổi |
| `GET` | `/api/landlord/listings` | CHUTRO / ADMIN | Quản lý danh sách phòng của chủ trọ |
| `POST` | `/api/landlord/listings` | CHUTRO / ADMIN | Quy trình tạo tin đăng 5 bước (Bản nháp hoặc Gửi duyệt) |
| `PUT` | `/api/landlord/listings/:id/status`| CHUTRO / ADMIN | Tạm ẩn / Kích hoạt lại tin đăng |
| `GET` | `/api/landlord/appointments` | CHUTRO / ADMIN | Xem và xác nhận các lịch hẹn xem phòng |

---

## 4. QUẢN TRỊ VIÊN (`/api/admin`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/admin/statistics` | QUANTRIVIEN | Dữ liệu thống kê CSDL và biểu đồ Recharts |
| `GET` | `/api/admin/listings` | QUANTRIVIEN | Danh sách tin đăng cần duyệt |
| `PUT` | `/api/admin/listings/:id/moderate` | QUANTRIVIEN | Duyệt (`DA_DUYET`) hoặc từ chối (`BI_TU_CHOI`) tin |
| `GET` | `/api/admin/users` | QUANTRIVIEN | Quản lý tài khoản người dùng |
| `PUT` | `/api/admin/users/:id/status` | QUANTRIVIEN | Khóa / Mở khóa tài khoản |
| `GET` | `/api/admin/flood-points` | QUANTRIVIEN | Quản lý các điểm đen ngập lụt |
| `POST` | `/api/admin/flood-points` | QUANTRIVIEN | Thêm mới điểm cảnh báo ngập |

---

## 5. TÌM NGƯỜI Ở GHÉP (`/api/roommates`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/roommates/matches` | Public / Auth | Thuật toán MatchingService tính độ tương thích |
| `GET` | `/api/roommates/profile/my` | Authenticated | Lấy hồ sơ ở ghép của người dùng hiện tại |
| `POST` | `/api/roommates/profile` | Authenticated | Tạo hoặc cập nhật hồ sơ ở ghép |
| `POST` | `/api/roommates/invitations` | Authenticated | Gửi lời mời kết nối (Hết hạn sau 7 ngày) |
| `GET` | `/api/roommates/invitations` | Authenticated | Xem lời mời đã nhận và đã gửi |
| `PUT` | `/api/roommates/invitations/:id/respond`| Authenticated| Đồng ý hoặc từ chối lời mời |

---

## 6. SAFESTAY AI CHATBOT (`/api/chatbot`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/chatbot/chat` | Public / Auth | Trò chuyện với SafeStay AI, trích xuất tiêu chí & truy vấn CSDL |
| `GET` | `/api/chatbot/quota` | Public / Auth | Lấy hạn mức câu hỏi còn lại trong ngày |

---

## 7. BẢN ĐỒ & CỘNG ĐỒNG (`/api/maps` & `/api/community`)

| Phương thức | Endpoint | Yêu cầu quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/maps/map-data` | Public | Dữ liệu vị trí trường, phòng trọ và điểm ngập |
| `POST` | `/api/maps/route-risk` | Public | Đánh giá rủi ro ngập lụt giữa 2 tọa độ bất kỳ |
| `GET` | `/api/community/posts` | Public | Danh sách phản ánh (Tự lọc phản ánh ẩn danh hết hạn sau 48h) |
| `POST` | `/api/community/posts` | Public / Auth | Đăng phản ánh (có danh tính hoặc ẩn danh 48h) |
| `POST` | `/api/community/posts/:id/verify` | Authenticated | Xác thực độ tin cậy từ cộng đồng |
