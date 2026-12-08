# Kiến trúc hệ thống SafeStay

Hệ thống được tổ chức theo mô hình 3 lớp tách biệt giao diện, xử lý nghiệp vụ và lưu trữ dữ liệu:

```text
[ Giao diện Web: React + Vite + Tailwind CSS ]
                     │
           REST API  │  WebSocket (Socket.IO)
                     ▼
[ Máy chủ Backend: Node.js + Express ]
   ├── Routes (auth, rooms, landlord, vouchers, appointments, roommates, chatbot, admin)
   ├── Services (chatService, geminiClient, voucherService)
   ├── Utils (costCalculator, geoUtils, matchingService, roomVisibility)
   └── Data Access (mssql connection pool & truy vấn tham số hóa)
                     │
                     ▼
[ Cơ sở dữ liệu: Microsoft SQL Server 2022 (Vietnamese_CI_AS) ]
```

## Các nguyên tắc chính trong mã nguồn

1. **Tách biệt truy xuất dữ liệu và tạo câu trả lời trong Chatbot (RAG)**:
   - `chatService.js` bóc tách nhu cầu (trường học, miền, ngân sách, tiện ích), truy vấn phòng thật đang mở từ SQL Server và tính chi phí bằng `costCalculator.js`.
   - `geminiClient.js` chỉ diễn đạt lại dựa trên ngữ cảnh dữ liệu đã truy xuất, sau đó `verifyGroundedReply` kiểm tra lại mã phòng để ngăn hiện tượng bịa thông tin.
   - Khi chưa cấu hình khóa Gemini hoặc mất kết nối mạng ngoài, hệ thống tự chuyển sang mẫu trả lời và bảng so sánh nội bộ.

2. **Bảo mật truy vấn và xác thực**:
   - Toàn bộ câu lệnh SQL đi qua tham số hóa (`request.input(...)`) của thư viện `mssql`.
   - Mật khẩu băm bằng `bcryptjs`, mã OTP 6 số lưu dưới dạng băm HMAC có thời hạn 5 phút và giới hạn số lần nhập sai.
   - Middleware `authenticateToken` đối chiếu trạng thái tài khoản trực tiếp trong bảng `NGUOIDUNG` để áp dụng ngay khi tài khoản bị khóa hoặc vừa được duyệt nâng cấp lên Chủ trọ.

3. **Phân quyền người dùng**:
   - Khách vãng lai: Tra cứu phòng, xem bản đồ, so sánh chi phí, xem mã giảm giá và hỏi đáp tư vấn (giới hạn lượt mỗi ngày).
   - Người thuê (`SINHVIEN`): Lưu phòng, giữ mã giảm giá tháng đầu, đặt lịch xem phòng (07:00 – 20:00), tạo hồ sơ tìm bạn ở ghép, nhắn tin với chủ nhà và gửi hồ sơ đăng ký làm chủ trọ.
   - Chủ trọ (`CHUTRO`): Đăng và quản lý phòng trọ, bật/tắt tình trạng còn phòng, xử lý lịch hẹn và đối chiếu mã giảm giá.
   - Quản trị viên (`QUANTRIVIEN`): Duyệt tin đăng, xét duyệt hồ sơ CCCD chủ trọ, xử lý báo cáo vi phạm, quản lý danh mục 162 trường đại học, khu vực, điểm ngập, mã giảm giá, kho tri thức và cấu hình hệ thống.

---

**Tài liệu tham khảo**: Hướng dẫn học phần Kỹ thuật phần mềm — Khoa CNTT, Trường Đại học Công nghiệp Hà Nội (HaUI).  
**Tác giả: NDK**
