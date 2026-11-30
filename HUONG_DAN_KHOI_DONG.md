# Hướng Dẫn Khởi Động Hệ Thống SafeStay (Step-by-Step)

Tài liệu hướng dẫn từng bước từ lúc bật máy đến khi chạy đầy đủ hệ thống **SafeStay** (*"Tìm trọ an tâm – Ở ghép phù hợp"* cho sinh viên HaUI) trên Windows.

> **Khởi động nhanh bằng 1 click (không cần gõ lệnh):** Mở thư mục `D:\7.Du An\Tim Tro\KhoiDong\` và double-click **`00_KHOI_DONG_FULL_QUY_TRINH.bat`** (tự chạy trọn bộ từ Docker → SQL Server → `init-db` nếu thiếu → Backend `5000` → Frontend `3000` → test `8/8 API` → mở trình duyệt). Xem chi tiết trong `KhoiDong\README.md`.

---

## Tổng quan kiến trúc & cổng dịch vụ

| Thành phần | Thư mục | Cổng | Địa chỉ kiểm tra |
| :--- | :--- | :---: | :--- |
| **Database** (Microsoft SQL Server 2022) | `database/` | `1433` | `localhost,1433` (DB: `SafeStay`) |
| **Backend API** (Node.js + Express + Socket.IO) | `backend/` | `5000` | `http://localhost:5000/api/health` |
| **Frontend Web** (React + Vite) | `frontend/` | `3000` | `http://localhost:3000/` |

> **Lưu ý trên Windows PowerShell:** Nếu máy báo lỗi bị chặn chạy script `npm.ps1` (`ExecutionPolicy`), hãy dùng `npm.cmd` thay cho `npm` (các lệnh bên dưới đã viết sẵn `npm.cmd` để chạy ổn định trên mọi máy Windows).

---

## Cách 1: Chạy nhanh chỉ xem giao diện Frontend (không cần SQL Server)

Phù hợp khi bạn chỉ muốn xem nhanh giao diện trang chủ, bảng tính chi phí, danh sách phòng và chi tiết phòng mẫu khu vực HaUI (Frontend có sẵn dữ liệu mẫu fallback khi Backend chưa bật):

1. Mở **PowerShell** hoặc **Terminal** trong VS Code.
2. Chạy lần lượt:
   ```powershell
   cd "D:\7.Du An\Tim Tro\frontend"
   npm.cmd install
   npm.cmd run dev
   ```
   *(Nếu đã từng cài `node_modules` rồi thì bỏ qua bước `npm.cmd install`.)*
3. Mở trình duyệt truy cập: **http://localhost:3000/**

---

## Cách 2: Khởi động đầy đủ hệ thống Full-Stack từ đầu (SQL Server + Backend + Frontend)

### Bước 1: Kiểm tra công cụ cần có

Đảm bảo máy đã cài đặt:
- **Node.js** phiên bản `18+` (khuyên dùng `20+` hoặc `22+`). Kiểm tra nhanh:
  ```powershell
  node -v
  npm.cmd -v
  ```
- **Docker Desktop** (khuyên dùng để chạy SQL Server 2022 nhanh, không cần cài thủ công) **HOẶC** đã cài sẵn **Microsoft SQL Server 2022** chạy local trên cổng `1433`.

---

### Bước 2: Khởi động cơ sở dữ liệu SQL Server 2022 (cổng `1433`)

#### Phương án A — Dùng Docker Desktop (Khuyên dùng)
1. Mở ứng dụng **Docker Desktop** và chờ biểu tượng Docker ở góc dưới màn hình báo **Engine running** (màu xanh).
2. Mở PowerShell tại thư mục gốc dự án và chỉ khởi động container `sqlserver`:
   ```powershell
   cd "D:\7.Du An\Tim Tro"
   docker compose up -d sqlserver
   ```
   > **Lưu ý:** Dùng đúng lệnh `docker compose up -d sqlserver` (không bỏ chữ `sqlserver`), vì `backend` và `frontend` chạy trực tiếp bằng Node.js trên máy dev.
3. Kiểm tra container `safestay-mssql` đã ở trạng thái `Up`:
   ```powershell
   docker ps
   ```
4. Chờ khoảng **10–15 giây** cho SQL Server khởi tạo xong dịch vụ bên trong container lần đầu.

#### Phương án B — Dùng SQL Server cài sẵn trên Windows (không dùng Docker)
1. Mở **SQL Server Configuration Manager** → bật **TCP/IP** cho cổng `1433` và khởi động service **SQL Server**.
2. Bật chế độ đăng nhập **SQL Server and Windows Authentication mode**, đảm bảo tài khoản `sa` đã được bật với mật khẩu khớp trong `backend\.env`.

---

### Bước 3: Kiểm tra cấu hình biến môi trường (`backend\.env`)

1. Kiểm tra file `D:\7.Du An\Tim Tro\backend\.env`. Nếu chưa có, tạo bản sao từ `.env.example`:
   ```powershell
   cd "D:\7.Du An\Tim Tro\backend"
   Copy-Item .env.example .env
   ```
2. Mở file `backend\.env` và kiểm tra các thông số cốt lõi:
   ```env
   PORT=5000
   NODE_ENV=development

   DB_SERVER=localhost
   DB_PORT=1433
   DB_USER=sa
   DB_PASSWORD=SafeStay@2026
   DB_NAME=SafeStay
   DB_ENCRYPT=false
   DB_TRUST_SERVER_CERTIFICATE=true

   JWT_SECRET=SafeStay_SuperSecretKey_2026_HaUI_FullStack_System
   JWT_EXPIRES_IN=7d

   # Tùy chọn — điền nếu muốn dùng AI Gemini thật / Google Maps / OAuth / gửi email OTP thật
   GEMINI_API_KEY=
   GEMINI_MODEL=gemini-1.5-flash
   GOOGLE_MAPS_API_KEY=
   CLIENT_URL=http://localhost:3000
   ```
   > **Mẹo:** Khi chưa điền `GEMINI_API_KEY` hay SMTP, hệ thống vẫn khởi động và vận hành bình thường bằng dữ liệu SQL Server nội bộ; khi cần demo Chatbot AI trả lời bằng Google Gemini thật, chỉ cần dán API key vào `GEMINI_API_KEY` rồi khởi động lại Backend.

---

### Bước 4: Cài đặt thư viện (chỉ cần làm 1 lần đầu hoặc khi đổi `package.json`)

```powershell
# 1. Cài thư viện Backend
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd install

# 2. Cài thư viện Frontend
cd "D:\7.Du An\Tim Tro\frontend"
npm.cmd install
```

---

### Bước 5: Khởi tạo Database, 39 bảng, Index và dữ liệu mẫu HaUI (chỉ cần làm lần đầu)

Chạy script tự động tại thư mục `backend`:

```powershell
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd run init-db
```

Script `init-db` sẽ tự động thực hiện 4 việc:
1. Kết nối tới SQL Server (`localhost:1433`) và tạo database `SafeStay` với collation `Vietnamese_CI_AS`.
2. Thực thi `database/schema.sql` (tạo toàn bộ 39 bảng quan hệ).
3. Thực thi `database/indexes.sql` (tạo chỉ mục tối ưu lọc giá, khu vực, tọa độ quanh HaUI).
4. Thực thi `database/seed.sql` (nạp tài khoản demo, trường đại học, phòng trọ quanh Nhổn/Cầu Diễn/Tây Tựu/Hồ Tùng Mậu, 4 điểm cảnh báo ngập, hồ sơ ở ghép và kho tri thức AI).

Khi thấy dòng sau là hoàn tất:
```text
>>> SafeStay Database initialization completed successfully! <<<
```

*(Hoặc nếu muốn chạy thủ công bằng SSMS: kết nối `localhost,1433` với `sa` / `SafeStay@2026` và Execute F5 lần lượt `create_database.sql` → `schema.sql` → `indexes.sql` → `seed.sql`.)*

---

### Bước 6: Khởi động Backend API (Terminal số 1 — cổng `5000`)

Mở **cửa sổ PowerShell thứ 1** và chạy:

```powershell
cd "D:\7.Du An\Tim Tro\backend"
npm.cmd run dev
```

*(Hoặc chạy không tự reload: `npm.cmd start`.)*

Kiểm tra nhanh Backend + SQL Server đã thông chưa bằng cách mở trình duyệt hoặc PowerShell:
- Truy cập: **http://localhost:5000/api/health**
- Kết quả mong đợi có `"status": "UP"`.

> **Giữ nguyên cửa sổ Terminal số 1 đang chạy** (không đóng cửa sổ này).

---

### Bước 7: Khởi động Frontend Web (Terminal số 2 — cổng `3000`)

Mở **cửa sổ PowerShell thứ 2** và chạy:

```powershell
cd "D:\7.Du An\Tim Tro\frontend"
npm.cmd run dev
```

Khi Terminal hiển thị:
```text
  ➜  Local:   http://localhost:3000/
```
Mở trình duyệt truy cập: **http://localhost:3000/**

Vite đã cấu hình sẵn proxy `/api` và `/uploads` sang `http://localhost:5000`, đồng thời khóa cứng `port: 3000` (`strictPort: true`) để không bao giờ bị nhảy nhầm sang cổng của dự án khác (như `5173`).

---

### Bước 8: Chạy kiểm thử tự động API (khuyên chạy trước khi demo giảng viên)

Khi cả **SQL Server (1433)** và **Backend (5000)** đang chạy, mở **cửa sổ PowerShell thứ 3**:

```powershell
cd "D:\7.Du An\Tim Tro"
node tests/api.test.js
```

Bộ test sẽ tự kiểm tra Health Check, kết nối SQL Server, danh mục trường học, tìm phòng theo khoảng cách tới HaUI, công thức tính chi phí và API so sánh phòng.

---

## Tài khoản demo có sẵn sau khi chạy `init-db`

| Vai trò | Email đăng nhập | Mật khẩu | Chức năng chính để demo |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (Admin)** | `admin@safestay.vn` | `SafeStay@2026` | Dashboard quản trị (`/admin`), duyệt tin đăng, quản lý danh mục & phản ánh |
| **Chủ trọ 1 (Landlord)** | `landlord.an@safestay.vn` | `SafeStay@2026` | Dashboard chủ trọ (`/landlord`), đăng tin, quản lý 3 phòng quanh HaUI & lịch hẹn |
| **Chủ trọ 2 (Landlord)** | `landlord.binh@safestay.vn` | `SafeStay@2026` | Quản lý 2 phòng trọ quanh HaUI |
| **Sinh viên 1 (Student)** | `sinhvien.minh@safestay.vn` | `SafeStay@2026` | Tìm phòng, đặt lịch xem, ở ghép, nhắn tin, chatbot AI, tạo phản ánh |
| **Sinh viên 2 (Student)** | `sinhvien.trang@safestay.vn` | `SafeStay@2026` | Sinh viên HaUI K18, thử ghép đôi ở ghép & nhắn tin 2 chiều |

---

## Checklist khởi động nhanh cho những lần mở máy tiếp theo (30 giây)

Sau khi đã cài `node_modules` và chạy `init-db` ở lần đầu, từ lần thứ 2 trở đi bạn chỉ cần làm đúng **3 bước**:

1. **Bật Docker Desktop** → chạy SQL Server:
   ```powershell
   cd "D:\7.Du An\Tim Tro"
   docker compose up -d sqlserver
   ```
2. **Terminal 1 — Bật Backend (5000):**
   ```powershell
   cd "D:\7.Du An\Tim Tro\backend"
   npm.cmd run dev
   ```
3. **Terminal 2 — Bật Frontend (3000):**
   ```powershell
   cd "D:\7.Du An\Tim Tro\frontend"
   npm.cmd run dev
   ```
4. **Mở trình duyệt:** **http://localhost:3000/**

### Cách dừng hệ thống gọn gàng sau khi dùng xong
- Nhấn `Ctrl + C` ở Terminal 1 (Backend) và Terminal 2 (Frontend).
- (Tùy chọn) Dừng container SQL Server mà vẫn giữ nguyên toàn bộ dữ liệu trong volume `mssql_data`:
  ```powershell
  cd "D:\7.Du An\Tim Tro"
  docker compose stop sqlserver
  ```

---

## Xử lý nhanh các lỗi thường gặp trên Windows

| Lỗi gặp phải | Nguyên nhân | Cách khắc phục |
| :--- | :--- | :--- |
| **`ERR_CONNECTION_REFUSED` tại `localhost:3000`** | Frontend dev server chưa được bật (hoặc đã đóng Terminal). | Chạy `cd "D:\7.Du An\Tim Tro\frontend"` rồi `npm.cmd run dev`. |
| **Vào `localhost:5173` thấy web khác** | Cổng `5173` là dự án khác; SafeStay khóa cứng cổng `3000`. | Truy cập đúng địa chỉ **http://localhost:3000/**. |
| **PowerShell báo `running scripts is disabled` khi gõ `npm`** | Chính sách `ExecutionPolicy` mặc định của Windows chặn `npm.ps1`. | Dùng `npm.cmd` thay cho `npm` (ví dụ `npm.cmd run dev`). |
| **`Port 3000 is already in use`** | Đã có một tiến trình Node/Vite khác đang chiếm cổng `3000`. | Tìm và tắt tiến trình chiếm cổng:<br>`netstat -ano \| findstr :3000`<br>`taskkill /PID <so_PID> /F` |
| **Backend báo lỗi kết nối SQL Server (`ESOCKET` / `ECONNREFUSED 1433`)** | Docker Desktop chưa bật hoặc container `safestay-mssql` vừa lên chưa kịp mở cổng. | Mở Docker Desktop, chạy `docker compose up -d sqlserver`, chờ 15 giây rồi chạy lại `npm.cmd run dev`. |
| **Lỗi đăng nhập SQL `Login failed for user 'sa'`** | Mật khẩu trong `backend\.env` không khớp mật khẩu container SQL Server. | Đảm bảo `DB_PASSWORD=SafeStay@2026` trong `backend\.env` khớp với `MSSQL_SA_PASSWORD` trong `docker-compose.yml`. |
| **Muốn build bản Production kiểm tra trước khi nộp** | Kiểm tra đóng gói tĩnh `dist/`. | Tại `frontend`: `npm.cmd run build` rồi `npm.cmd run preview`. |
