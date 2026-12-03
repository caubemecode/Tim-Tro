# Hướng Dẫn Khởi Động Hệ Thống SafeStay

Tài liệu hướng dẫn từng bước khởi động, nâng cấp cơ sở dữ liệu và kiểm thử hệ thống **SafeStay** trên Windows.

## Kiến trúc dịch vụ

| Thành phần | Thư mục | Cổng | Đường dẫn kiểm tra |
| :--- | :--- | :---: | :--- |
| **SQL Server 2022** | `database/` | `1433` | `localhost,1433` (CSDL `SafeStay`) |
| **Backend API + Socket.IO** | `backend/` | `5000` | `http://localhost:5000/api/health` |
| **Frontend Web (Vite + React)** | `frontend/` | `3000` | `http://localhost:3000/` |

> **Windows PowerShell:** Dùng `npm.cmd` thay cho `npm` nếu PowerShell bật chính sách chặn script.

---

## Bước 1: Khởi động SQL Server (cổng `1433`)

```powershell
cd "D:\7.Du An\Tim Tro"
docker start safestay-mssql
# Hoặc nếu tạo container lần đầu:
# docker compose up -d sqlserver
```

Kiểm tra SQL Server đã mở sẵn sàng (đợi quá trình Recovery kết thúc):

```powershell
node backend/src/utils/checkDbReady.js 30
```

---

## Bước 2: Cấu hình biến môi trường (`backend/.env`)

```powershell
cd "D:\7.Du An\Tim Tro\backend"
Copy-Item .env.example .env
```

Điền tối thiểu các biến sau trong `backend/.env`:
- `DB_SERVER`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET`, `OTP_SECRET` (chuỗi bí mật ngẫu nhiên đủ dài)
- **Trợ lý Hỏi về phòng (tùy chọn):** `LLM_PROVIDER=gemini` (hoặc `openai`), kèm `GEMINI_API_KEY` hoặc `OPENAI_API_KEY`, `LLM_TIMEOUT_MS=30000`, `LLM_GUEST_DAILY_LIMIT=10`, `LLM_USER_DAILY_LIMIT=50`. Thiếu khóa API web vẫn khởi động và trả dữ liệu thực từ CSDL.
- **Email SMTP (tùy chọn cho OTP & Quên mật khẩu):** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

---

## Bước 3: Cài thư viện, khởi tạo CSDL & chạy Migration

```powershell
# Backend
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd install

# Frontend
cd "D:\7.Du An\Tim Tro\frontend"
npm.cmd install
```

### Khởi tạo lần đầu (không tạo tài khoản mẫu dùng chung)
```powershell
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd run init-db
```
Lệnh này tạo CSDL `SafeStay`, chạy `schema.sql`, `indexes.sql`, `seed_reference.sql` (chỉ danh mục trường, khu vực, tiện ích, điểm ngập tham khảo) và toàn bộ `database/migrations/*.sql`.

### Nâng cấp CSDL đã có dữ liệu (Migration không mất dữ liệu, chạy lại an toàn)
```powershell
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd run migrate
```
*(Nếu cần hoàn tác riêng các bảng v2 mới thêm mà giữ nguyên bảng v1, dùng `database/migrations/002_safestay_v2_rollback.sql`.)*

### Tạo tài khoản Quản trị viên thật cho môi trường triển khai
```powershell
cd "D:\7.Du An\Tim Tro\backend"
$env:ADMIN_EMAIL="admin@tenmien.vn"; $env:ADMIN_PASSWORD="MatKhauManh!2026"; $env:ADMIN_NAME="Quản trị SafeStay"; node src/utils/createAdmin.js
```

### Tạo dữ liệu fixture chỉ dành cho môi trường kiểm thử
```powershell
cd "D:\7.Du An\Tim Tro\backend"
$env:NODE_ENV="test"; $env:ALLOW_TEST_FIXTURES="true"; npm.cmd run seed-test
```

---

## Bước 4: Khởi động Backend (`5000`) và Frontend (`3000`)

**Terminal 1 (Backend):**
```powershell
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd run dev
```

**Terminal 2 (Frontend):**
```powershell
cd "D:\7.Du An\Tim Tro\frontend"
npm.cmd run dev
```

Mở trình duyệt tại **http://localhost:3000/**.

---

## Bước 5: Chạy kiểm thử tự động & luồng ưu đãi tháng đầu

```powershell
cd "D:\7.Du An\Tim Tro"
$env:NODE_ENV="test"; $env:ALLOW_TEST_FIXTURES="true"; node tests/api.test.js
node tests/regression.test.js
```

### Tự kiểm tra nhanh luồng Ưu đãi tháng đầu trên trình duyệt
1. Mở **http://localhost:3000/rooms?hasVoucher=1** để lọc các phòng đang có ưu đãi tháng đầu.
2. Mở một tin phòng → xem giá thuê gốc, số tiền giảm tháng đầu, tổng tháng sau và tiền cọc tách riêng → bấm **Dùng ưu đãi**.
3. Đăng nhập (hệ thống tự quay lại đúng phòng) → nhận mã tham chiếu `SS-...` ở trạng thái **Chờ xác nhận thuê**.
4. Mở **Kênh chủ trọ** (`/landlord` → tab **Ưu đãi tháng đầu**) để chủ trọ đối chiếu mã tham chiếu và bấm **Xác nhận đã giảm**.
5. Người thuê mở **Hồ sơ → Mã ưu đãi** (`/profile?tab=vouchers`) và bấm **Xác nhận đã giảm** (hoặc **Số tiền chưa đúng** để gửi tranh chấp cho Quản trị viên tại `/admin`).
