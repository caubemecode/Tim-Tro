# KIẾN TRÚC HỆ THỐNG SAFESTAY

Dự án: **SafeStay - "Tìm trọ an tâm – Ở ghép phù hợp"**  
Nhóm sinh viên: Kỹ thuật phần mềm – Trường Đại học Công nghiệp Hà Nội (HaUI)

---

## 1. MÔ HÌNH KIẾN TRÚC TỔNG THỂ (3-TIER ARCHITECTURE)

Hệ thống được thiết kế theo chuẩn kiến trúc 3 lớp phân tách rõ ràng trách nhiệm:

```
[ FRONTEND LAYER: ReactJS + Vite + Tailwind CSS ]
                       │
             REST API  │  WebSocket (Socket.IO)
                       ▼
[ BACKEND API LAYER: Node.js (LTS) + ExpressJS ]
   ├── Controllers / Routes (Auth, Rooms, Landlord, Admin, AI, Maps, Roommates)
   ├── Services / Business Logic (MatchingService, GeoUtils, CostCalculator)
   ├── External Adapters (GeminiAdapter, MapAdapter, MailAdapter)
   └── Data Access Layer (MSSQL Parameterized Queries & Pool Manager)
                       │
                       ▼
[ DATABASE LAYER: Microsoft SQL Server 2022 ]
   ├── 30 Bảng cốt lõi (Báo cáo BTL6)
   ├── 9 Bảng mở rộng (Auth OAuth, Passkeys, Flood, 48h Community, Contracts)
   └── Collation: Vietnamese_CI_AS
```

---

## 2. NGUYÊN TẮC THIẾT KẾ & BẢO MẬT

1. **Adapter Pattern cho các Dịch vụ Ngoài:**
   - `GeminiAdapter`: Cho phép chuyển đổi linh hoạt giữa Google Gemini API và SafeStay Intelligent Fallback Engine.
   - `MapAdapter`: Cho phép tích hợp Google Maps Platform hoặc Leaflet / OpenStreetMap.
   - `MailAdapter`: Tự động sử dụng SMTP thật nếu có tài khoản, hoặc xuất log trực tiếp ra console khi thử nghiệm.

2. **Chống SQL Injection & XSS:**
   - 100% truy vấn tới SQL Server đều sử dụng câu lệnh tham số hóa (Parameterized queries) qua thư viện `mssql`.
   - Dữ liệu đầu vào người dùng được làm sạch và kiểm tra kiểu dữ liệu nghiêm ngặt.

3. **Mã hóa Mật khẩu & OTP:**
   - Mật khẩu người dùng được băm một chiều an toàn bằng **bcrypt** với salt rounds = 10. Không bao giờ lưu văn bản thuần.
   - Mã OTP 6 chữ số có thời hạn chính xác 5 phút, tự hủy sau khi sử dụng hoặc sau 3 lần nhập sai.

4. **Phân quyền vai trò (Role-Based Access Control - RBAC):**
   - Xác thực danh tính qua **JWT (JSON Web Token)**.
   - Kiểm tra quyền chặt chẽ trên Backend qua middleware `requireRoles(...)`:
     - `KHACH`: Xem công khai, tìm kiếm, thử nghiệm chatbot (10 câu/ngày).
     - `SINHVIEN`: Quản lý hồ sơ, lưu yêu thích, đặt lịch xem, ghép người ở, phản ánh cộng đồng, chat AI (50 câu/ngày).
     - `CHUTRO`: Quản lý phòng trọ, quy trình đăng tin 5 bước, quản lý lịch hẹn, xem thống kê chuyển đổi.
     - `QUANTRIVIEN`: Quản trị toàn hệ thống, duyệt/từ chối tin, khóa tài khoản, quản lý điểm ngập lụt, kho tri thức AI.
