# SAFESTAY - HỆ THỐNG FULL-STACK TÌM TRỌ & Ở GHÉP CHO SINH VIÊN

> **Khẩu hiệu:** "Tìm trọ an tâm – Ở ghép phù hợp"  
> **Đề tài:** "PHÂN TÍCH, THIẾT KẾ VÀ XÂY DỰNG HỆ THỐNG SAFESTAY HỖ TRỢ TÌM KIẾM PHÒNG TRỌ VÀ KẾT NỐI NGƯỜI Ở GHÉP CHO SINH VIÊN, TÍCH HỢP CHATBOT AI HỖ TRỢ TRA CỨU VÀ SO SÁNH PHÒNG TRỌ"  
> **Đơn vị thực hiện:** Nhóm sinh viên năm 3 ngành Kỹ thuật phần mềm, Trường Đại học Công nghiệp Hà Nội (HaUI).

---

## I. GIỚI THIỆU & CÔNG NGHỆ SỬ DỤNG

SafeStay là hệ thống Full-Stack hoàn chỉnh, không phải website tĩnh hay bản vẽ mockup. Hệ thống giải quyết trực tiếp các khó khăn thực tế của sinh viên: tìm phòng gần cơ sở trường, minh bạch chi phí sinh hoạt hàng tháng, cảnh báo các điểm đen ngập lụt mùa mưa bão, thuật toán ghép bạn cùng phòng tương thích và trợ lý AI thông minh hỗ trợ tra cứu dữ liệu CSDL SQL Server thật.

- **Frontend:** ReactJS, Vite, Tailwind CSS, Lucide Icons, Recharts, React Router.
- **Backend:** Node.js (v24), ExpressJS, Socket.IO, JWT, BcryptJS, Nodemailer.
- **Database:** Microsoft SQL Server 2022 (39 bảng quan hệ, Collation `Vietnamese_CI_AS`).
- **AI Engine:** Google Gemini API kết hợp cùng SafeStay Heuristic Grounding Engine.
- **Bản đồ:** Hệ tọa độ thực tế khu vực HaUI (Nhổn, Tây Tựu, Cầu Diễn, Kiều Mai).

---

## II. HƯỚNG DẪN CÀI ĐẶT & CHẠY TRÊN WINDOWS 11

### 1. Yêu cầu môi trường
- **Node.js** (v18 trở lên hoặc v24) và **npm**.
- **Microsoft SQL Server 2022** (Chạy qua Docker Desktop hoặc SQL Server cài trực tiếp trên Windows).

### 2. Khởi động SQL Server 2022
Nếu sử dụng Docker (Khuyên dùng):
```bash
docker run -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD=SafeStay@2026 -p 1433:1433 --name safestay-mssql -d mcr.microsoft.com/mssql/server:2022-latest
```

### 3. Khởi tạo Cơ sở dữ liệu tự động
Vào thư mục `backend` và chạy lệnh khởi tạo:
```bash
cd backend
npm install
npm run init-db
```
Script sẽ tự động tạo cơ sở dữ liệu `SafeStay`, nạp 39 bảng (`database/schema.sql`), tạo chỉ mục (`database/indexes.sql`) và nạp dữ liệu mẫu thực tế quanh HaUI (`database/seed.sql`).

### 4. Khởi động Backend API Server (Port 5000)
Tại thư mục `backend`:
```bash
npm start
```
Server sẽ chạy tại: `http://localhost:5000`

### 5. Khởi động Frontend Web Application (Port 3000)
Mở một cửa sổ Terminal mới, vào thư mục `frontend`:
```bash
cd frontend
npm install
npm run dev
```
Mở trình duyệt và truy cập: **`http://localhost:3000`**

---

## III. TÀI KHOẢN DÙNG THỬ CÓ SẴN TRONG HỆ THỐNG

Tất cả tài khoản demo sử dụng mật khẩu chung: **`SafeStay@2026`**

| Vai trò | Email đăng nhập | Mật khẩu | Chức năng nổi bật |
|---|---|---|---|
| **Quản trị viên (Admin)** | `admin@safestay.vn` | `SafeStay@2026` | Duyệt tin đăng, quản lý tài khoản, xem biểu đồ thống kê CSDL |
| **Chủ trọ (Landlord)** | `landlord.an@safestay.vn` | `SafeStay@2026` | Quản lý phòng trọ, quy trình đăng tin 5 bước, duyệt lịch hẹn |
| **Chủ trọ (Landlord)** | `landlord.binh@safestay.vn` | `SafeStay@2026` | Quản lý tin trọ tại Nguyên Xá / Tây Tựu |
| **Sinh viên HaUI (Student)** | `sinhvien.minh@safestay.vn` | `SafeStay@2026` | Tìm phòng, so sánh phòng, ghép người ở, phản ánh cộng đồng |
| **Sinh viên HaUI (Student)** | `sinhvien.trang@safestay.vn` | `SafeStay@2026` | Đặt lịch xem phòng, hỏi đáp chatbot SafeStay AI |

---

## IV. KIỂM THỬ TỰ ĐỘNG (AUTOMATED TEST SUITE)

Để chạy bộ kiểm thử tự động kiểm tra tính toàn vẹn của REST API và CSDL:
```bash
node tests/api.test.js
```
Kết quả kiểm thử: **8/8 bài kiểm tra đạt (100% Passed)**:
- Server & MSSQL Health Check
- Categories Fetching
- Rooms Search with Distance to HaUI
- Room Comparison API (Phòng 1 & 2)
- Map Hotspots & Flood points
- SafeStay AI Query Grounding
- Community Posts (Bộ lọc 48h tự động)
- Authentication Login with Bcrypt

---

## V. CẤU TRÚC THƯ MỤC DỰ ÁN

```
Tim Tro/
├── backend/                   # REST API Server (Node.js/Express)
│   ├── src/
│   │   ├── config/            # Kết nối MSSQL pool
│   │   ├── middleware/        # JWT & RBAC phân quyền
│   │   ├── routes/            # Auth, Rooms, Landlord, Admin, Chatbot, Maps, Roommates...
│   │   ├── services/          # SafeStay AI Service & Query Extractor
│   │   ├── sockets/           # Nhắn tin Socket.IO thời gian thực
│   │   ├── utils/             # MatchingService, GeoUtils, CostCalculator, Mailer, InitDB
│   │   └── server.js          # File chạy máy chủ chính
│   ├── package.json
│   └── .env
├── frontend/                  # Single Page Application (React/Vite/Tailwind)
│   ├── src/
│   │   ├── components/        # Header, Footer, RoomCard...
│   │   ├── context/           # AuthContext
│   │   ├── pages/             # 13 Màn hình hoàn chỉnh
│   │   ├── services/          # Axios API client
│   │   ├── App.jsx            # Định tuyến React Router
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── database/                  # Tệp CSDL Microsoft SQL Server
│   ├── create_database.sql    # Tạo Database SafeStay
│   ├── schema.sql             # Tạo 39 bảng quan hệ
│   ├── indexes.sql            # Tạo chỉ mục tối ưu tìm kiếm
│   ├── seed.sql               # Dữ liệu mẫu quanh HaUI
│   └── README.md
├── docs/                      # Tài liệu kỹ thuật chi tiết
│   ├── ARCHITECTURE.md        # Kiến trúc 3 lớp & Adapter
│   ├── DATABASE_ERD.md        # Sơ đồ ERD 39 bảng
│   ├── API_DOCUMENTATION.md   # Đặc tả RESTful API
│   ├── ALGORITHMS.md          # Thuật toán ghép phòng & Haversine
│   └── TESTING_SCENARIOS.md   # Kiểm thử 10 kịch bản thực tế
├── tests/                     # Kịch bản kiểm thử tự động
│   └── api.test.js
├── docker-compose.yml         # Triển khai Docker toàn hệ thống
└── README.md                  # Hướng dẫn tổng thể dự án
```
