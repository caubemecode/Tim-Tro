# SafeStay — Hệ thống tìm phòng trọ và ghép bạn cùng phòng cho sinh viên

SafeStay là ứng dụng web hỗ trợ sinh viên và người mới đi làm tìm phòng trọ, căn hộ mini, ký túc xá tư nhân và tìm bạn ở ghép quanh hơn 160 trường đại học thuộc ba miền Bắc, Trung, Nam. Dự án được xây dựng trong khuôn khổ học phần chuyên ngành Kỹ thuật phần mềm tại Khoa Công nghệ thông tin — Trường Đại học Công nghiệp Hà Nội (HaUI).

Hệ thống tập trung vào tính minh bạch chi phí và an toàn thực tế khi đi thuê: niêm yết tách bạch tiền thuê, đơn giá điện, nước, phí dịch vụ, phí gửi xe và tiền cọc; không thu tiền đặt cọc giữ chỗ qua mạng mà kết nối đặt lịch đi xem phòng trực tiếp với chủ nhà.

## Các chức năng chính

- **Tìm kiếm theo 3 miền và trường đại học**: Tra cứu phòng đang còn trống quanh 162 trường đại học và học viện tại Miền Bắc, Miền Trung và Miền Nam (khảo sát trọng tâm từ khu vực Nhổn — Cầu Diễn quanh Trường ĐH Công nghiệp Hà Nội mở rộng ra toàn quốc). Tự động nhận diện các trường thuộc khối Quân đội, Công an ở nội trú bắt buộc để thông báo rõ cho tân sinh viên.
- **Dự toán và so sánh tổng chi phí hàng tháng**: Tính tổng số tiền thực trả mỗi tháng theo số người ở, số xe và mức tiêu thụ điện nước; đối chiếu song song từ 2 đến 4 phòng trọ trên cùng một bảng.
- **Mã giảm giá tiền thuê tháng đầu**: Người thuê xem danh sách mã ưu đãi, thể lệ, khu vực và các nhà trọ áp dụng, giữ mã khi đi xem phòng và xác nhận đối chiếu hai chiều với chủ trọ.
- **Đặt lịch xem phòng và nhắn tin trực tiếp**: Hẹn lịch xem phòng trong khung giờ 07:00 – 20:00, theo dõi phản hồi của chủ nhà và trao đổi thời gian thực qua Socket.IO.
- **Tìm bạn ở ghép và bản đồ điểm ngập**: Chấm điểm mức độ phù hợp theo ngân sách, khu vực, giờ sinh hoạt, thói quen gọn gàng; hiển thị vị trí phòng, trường học, điểm thường ngập khi mưa lớn và phản ánh từ cộng đồng.
- **Hỏi đáp tư vấn phòng trọ (RAG + Google Gemini)**: Truy vấn dữ liệu phòng thật trực tiếp từ SQL Server kết hợp Google Gemini API (`gemini-2.5-flash`) để tư vấn tự nhiên và lập bảng so sánh chi phí mà không tự bịa mã phòng hay giá thuê.
- **Kênh Chủ trọ và Quản trị viên**: Chủ trọ đăng tin, cập nhật phòng trống, xử lý lịch hẹn; Quản trị viên kiểm duyệt tin đăng, xét duyệt hồ sơ CCCD chủ trọ, quản lý mã giảm giá, trường đại học, kho tri thức tư vấn và hạn mức hệ thống.

## Công nghệ sử dụng

- **Giao diện (Frontend)**: React 18, Vite, Tailwind CSS, React Router, Leaflet / OpenStreetMap, Recharts, Socket.IO Client.
- **Máy chủ (Backend)**: Node.js, Express, `mssql`, JSON Web Token (JWT), `bcryptjs`, Socket.IO, Multer, Nodemailer.
- **Cơ sở dữ liệu**: Microsoft SQL Server 2022 (`Collation: Vietnamese_CI_AS`).
- **Tích hợp mô hình ngôn ngữ**: Google Gemini API (`gemini-2.5-flash`, dự phòng `gemini-2.0-flash`).

## Cấu trúc thư mục

```text
Tim Tro/
├── backend/
│   ├── scripts/
│   │   └── syncData.js            # Đồng bộ tài khoản, trường ĐH 3 miền, phòng trọ và kho tri thức
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js              # Kết nối SQL Server
│   │   │   └── gemini.js          # Cấu hình khóa Google Gemini API
│   │   ├── data/
│   │   │   ├── universities.js    # Danh mục 162 trường đại học 3 miền
│   │   │   └── seedData.js        # Dữ liệu khu vực, phòng trọ mẫu và kho tri thức
│   │   ├── middleware/
│   │   │   └── auth.js            # Xác thực JWT và kiểm tra quyền
│   │   ├── routes/                # Các nhóm REST API (auth, rooms, vouchers, chatbot, admin...)
│   │   ├── services/
│   │   │   ├── chatService.js     # Xử lý truy vấn CSDL và kiểm chứng dữ liệu cho Chatbot
│   │   │   ├── geminiClient.js    # Kết nối Google Gemini API
│   │   │   └── voucherService.js  # Nghiệp vụ giữ và đối chiếu mã giảm giá
│   │   ├── sockets/
│   │   │   └── chatSocket.js      # Nhắn tin trực tiếp thời gian thực
│   │   ├── utils/                 # Tính chi phí, khoảng cách, ghép ở chung, khởi tạo DB
│   │   └── server.js              # Điểm khởi chạy máy chủ Backend (cổng 5000)
│   └── package.json
├── database/
│   ├── schema.sql                 # Cấu trúc các bảng cơ sở dữ liệu
│   ├── indexes.sql                # Các chỉ mục truy vấn
│   ├── seed_categories.sql        # Danh mục loại phòng và tiện ích gốc
│   ├── seed.sql                   # Dữ liệu mẫu ban đầu
│   └── migrations/                # Các bản cập nhật mở rộng CSDL (001 -> 004)
├── frontend/
│   ├── src/
│   │   ├── components/            # Thanh điều hướng, chân trang, thẻ phòng trọ
│   │   ├── context/               # Quản lý phiên đăng nhập
│   │   ├── pages/                 # Các trang giao diện Người thuê, Chủ trọ và Quản trị
│   │   └── services/api.js        # Cấu hình gọi API
│   ├── vite.config.js             # Cấu hình cổng 3000 và proxy mạng LAN
│   └── package.json
├── scripts/                       # Các tệp .bat chạy lẻ từng thành phần khi phát triển
├── docs/                          # Tài liệu kiến trúc, cơ sở dữ liệu, API và kiểm thử
├── tests/                         # Bộ kiểm thử API và nghiệp vụ tự động
├── BaoCao_SafeStay.docx           # Báo cáo thuyết minh hệ thống (Chương 2, 3, 4)
├── docker-compose.yml             # Khởi tạo nhanh SQL Server 2022 qua Docker
└── KHOIDONGALLCHUONGTRINH.bat     # Chạy toàn bộ dự án bằng 1 lần nhấp chuột
```

## Yêu cầu môi trường

- **Node.js** phiên bản 18 trở lên.
- **Docker Desktop** (để chạy container `safestay-mssql` SQL Server 2022 ở cổng `1433`), hoặc Microsoft SQL Server 2022 cài trực tiếp trên máy Windows.

---

## Hướng dẫn chạy trên Laptop (Windows)

### Cách 1: Khởi động tự động toàn bộ bằng 1 tệp duy nhất

Tại thư mục gốc của dự án, nhấp đúp chuột vào tệp:

```text
KHOIDONGALLCHUONGTRINH.bat
```

Tệp này tự động kiểm tra thư viện `node_modules`, bật Docker Desktop cùng container SQL Server (`safestay-mssql`), khởi tạo và đồng bộ cơ sở dữ liệu nếu chạy lần đầu, mở Backend ở cổng `5000`, mở giao diện Web ở cổng `3000`, in ra địa chỉ truy cập cho cả Laptop lẫn Điện thoại rồi tự mở trình duyệt tại `http://localhost:3000`.

### Cách 2: Chạy thủ công từng bước bằng dòng lệnh

1. **Bật cơ sở dữ liệu SQL Server 2022**:
   ```powershell
   docker compose up -d sqlserver
   ```
   *(Nếu dùng SQL Server cài sẵn trên máy, chỉnh lại `DB_SERVER`, `DB_USER`, `DB_PASSWORD` trong `backend/.env`).*

2. **Cài đặt thư viện, khởi tạo CSDL và chạy Backend (cổng 5000)**:
   ```powershell
   cd backend
   copy .env.example .env
   npm install
   npm run init-db
   npm run sync-data
   npm start
   ```

3. **Cài đặt thư viện và chạy Frontend (cổng 3000)** ở cửa sổ Terminal thứ hai:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. Mở trình duyệt trên Laptop tại địa chỉ: `http://localhost:3000`.

---

## Hướng dẫn chạy và mở trên Điện thoại (Mobile)

Hệ thống đã cấu hình sẵn Vite (`host: '0.0.0.0'`) chuyển tiếp toàn bộ đường dẫn `/api`, `/uploads` và WebSocket `/socket.io` về Backend, nên điện thoại chỉ cần truy cập duy nhất qua cổng `3000` của Laptop mà không phải sửa lại IP trong mã nguồn.

### Trường hợp 1: Điện thoại và Laptop bắt cùng một mạng Wi-Fi

1. Khởi động dự án trên Laptop bằng `KHOIDONGALLCHUONGTRINH.bat` (hoặc chạy Backend + Frontend như trên).
2. Xem dòng **`Mo tren Dien thoai`** hiển thị trên cửa sổ khởi động (hoặc dòng `Network: http://192.168.x.x:3000` trên cửa sổ Frontend).
   - Có thể tự xem IP Wi-Fi của Laptop bằng cách mở PowerShell / CMD và gõ `ipconfig`, tìm dòng **IPv4 Address** thuộc mục **Wireless LAN adapter Wi-Fi** (ví dụ `192.168.1.99`).
3. Trên điện thoại (iPhone hoặc Android đang bắt cùng mạng Wi-Fi đó), mở trình duyệt Safari hoặc Chrome và nhập:
   ```text
   http://192.168.x.x:3000
   ```
   *(thay `192.168.x.x` bằng địa chỉ IPv4 thực tế của Laptop).*

**Lưu ý nếu điện thoại báo không tải được trang (do Tường lửa Windows chặn cổng 3000):**
- Kiểm tra hồ sơ mạng Wi-Fi trên Laptop đang để **Private network** (Mạng riêng tư), hoặc mở **PowerShell với quyền Administrator** trên Laptop chạy 1 lần lệnh sau để cho phép cổng `3000` qua Windows Firewall:
  ```powershell
  New-NetFirewallRule -DisplayName "SafeStay Web LAN 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
  ```

### Trường hợp 2: Điện thoại dùng 4G/5G hoặc khác mạng Wi-Fi với Laptop

Khi điện thoại không nằm chung mạng Wi-Fi nội bộ (ví dụ mang lên lớp báo cáo bằng 4G hoặc gửi link cho bạn cùng nhóm kiểm tra từ xa):

1. Giữ nguyên dự án đang chạy trên Laptop ở cổng `3000`.
2. Mở thêm một cửa sổ PowerShell trên Laptop và chạy một trong hai lệnh tạo đường dẫn công khai sau:
   - Dùng Cloudflare Quick Tunnel:
     ```powershell
     npx cloudflared tunnel --url http://localhost:3000
     ```
   - Hoặc dùng Localtunnel:
     ```powershell
     npx localtunnel --port 3000
     ```
3. Sao chép đường dẫn `https://....trycloudflare.com` (hoặc `https://....loca.lt`) xuất hiện trên màn hình và mở trực tiếp trên trình duyệt điện thoại qua 4G/5G.

---

## Cấu hình khóa Google Gemini API cho Chatbot

Khi chưa gắn khóa API, trang `/chatbot` vẫn hoạt động đầy đủ dựa trên bộ truy vấn SQL Server và mẫu đối chiếu chi phí nội bộ. Để bật hội thoại tự nhiên qua Google Gemini:

- **Cách 1 (trực tiếp trên giao diện Web)**: Mở trang `http://localhost:3000/chatbot` bấm nút **Gắn API Gemini** (hoặc đăng nhập Quản trị viên vào `/admin` -> **Kho tri thức & File Train**), dán mã `AIza...` lấy từ [Google AI Studio](https://aistudio.google.com/apikey) rồi bấm **Lưu & Kích hoạt**.
- **Cách 2 (sửa trong file cấu hình)**: Mở `backend/src/config/gemini.js`, dán mã vào biến `GOOGLE_GEMINI_API_KEY` rồi lưu file (hệ thống tự nhận khóa mới ngay mà không cần tắt/bật lại Backend).

## Tài khoản dùng thử sẵn có

| Vai trò | Họ và tên | Tên đăng nhập / Email | Mật khẩu |
|---|---|---|---|
| Quản trị viên (Admin) | **Nguyễn Duy Khánh** | `admin` hoặc `admin@safestay.vn` | `SafeStay@2026` |
| Chủ trọ | **Nghiêm Trọng Lâm** | `nghiemtronglam` hoặc `chutro.lam@safestay.vn` | `SafeStay@2026` |
| Sinh viên | **Nguyễn Đình Luân Kiệt** | `luankiet` hoặc `sinhvien.kiet@safestay.vn` | `SafeStay@2026` |
| Sinh viên | **Nguyễn Văn Tuấn** | `nguyenvantuan` hoặc `sinhvien.tuan@safestay.vn` | `SafeStay@2026` |

## Chạy kiểm thử tự động

Khi SQL Server đang bật, có thể kiểm tra toàn bộ luồng nghiệp vụ và API bằng lệnh:

```powershell
scripts\chay-test.bat
```

## Tài liệu dự án & Tài liệu tham khảo (Trường Đại học Công nghiệp Hà Nội — HaUI)

### 1. Tài liệu học tập và hướng dẫn đồ án Trường ĐH Công nghiệp Hà Nội (HaUI)
- Đề cương và hướng dẫn thực hiện Bài tập lớn / Đồ án chuyên ngành Kỹ thuật phần mềm — Khoa Công nghệ thông tin, Trường Đại học Công nghiệp Hà Nội ([haui.edu.vn](https://www.haui.edu.vn) · [fit-haui.edu.vn](https://fit-haui.edu.vn)).
- Tài liệu học phần *Phân tích thiết kế hệ thống*, *Công nghệ phần mềm* và *Hệ quản trị cơ sở dữ liệu SQL Server* — Khoa CNTT, Trường Đại học Công nghiệp Hà Nội (HaUI).
- Báo cáo thuyết minh hệ thống đính kèm trong kho mã nguồn: [BaoCao_SafeStay.docx](BaoCao_SafeStay.docx) (trình bày kiến trúc RAG áp dụng trong hệ thống, thiết kế hệ thống phần mềm và cài đặt thử nghiệm).

### 2. Tài liệu kỹ thuật trong dự án
- [Kiến trúc hệ thống 3 lớp & luồng xử lý RAG](docs/kien-truc.md)
- [Thiết kế cơ sở dữ liệu SQL Server 2022](docs/co-so-du-lieu.md)
- [Hướng dẫn khởi tạo CSDL (`database/`)](database/README.md)
- [Danh sách các đầu mục REST API](docs/api.md)
- [Công thức tính chi phí, khoảng cách và ghép ở chung](docs/thuat-toan.md)
- [Kịch bản kiểm thử thực tế](docs/kiem-thu.md)

### 3. Tài liệu công nghệ đối chiếu
- Amazon Web Services — [Retrieval-Augmented Generation (RAG) là gì?](https://aws.amazon.com/vi/what-is/retrieval-augmented-generation/)
- Google AI for Developers — [Tài liệu tích hợp Gemini API](https://ai.google.dev/gemini-api/docs)
- Microsoft Learn — [Tài liệu kỹ thuật Microsoft SQL Server 2022](https://learn.microsoft.com/en-us/sql/sql-server/)

---

**Tác giả: NDK** (Nguyễn Duy Khánh — Khoa Công nghệ thông tin, Trường Đại học Công nghiệp Hà Nội - HaUI)
