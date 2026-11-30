# Thư mục Khởi Động Nhanh SafeStay (`KhoiDong`)

Chỉ cần **double-click** trực tiếp vào các file `.bat` theo thứ tự đánh số bên dưới (không cần gõ lệnh thủ công):

## Khởi động nhanh chỉ bằng 1 cú click (Khuyên dùng)
- **`00_KHOI_DONG_FULL_QUY_TRINH.bat`** ⭐ — **Chạy trọn bộ từ A đến Z trong 1 lần click**: tự tạo `.env` & cài `node_modules` nếu thiếu → tự mở Docker Desktop & bật `safestay-mssql` → chờ SQL Server hoàn tất Recovery thật → tự chạy `init-db` nếu DB chưa có dữ liệu → bật Backend (`5000`) & chờ `/api/health` báo `UP` → bật Frontend (`3000`) → tự chạy bộ test `8/8 API` (`tests/api.test.js`) → tự mở trình duyệt `http://localhost:3000/`.
- **`00_CHAY_TAT_CA_SAFESTAY.bat`** — Bật nhanh SQL Server + Backend + Frontend và mở trình duyệt (bỏ qua bước chạy test API nếu muốn mở cực nhanh).

## Hoặc click chạy lần lượt từng bước
| Thứ tự | Tên file | Chức năng | Khi nào cần bấm |
| :---: | :--- | :--- | :--- |
| 1 | `01_Bat_SQL_Server_Docker.bat` | Khởi động SQL Server 2022 trên cổng `1433` qua Docker | Mỗi lần bật máy nếu muốn chạy dữ liệu SQL thật |
| 2 | `02_Cai_Thu_Vien_Va_Khoi_Tao_DB.bat` | Tạo `.env`, cài `node_modules` Backend + Frontend và chạy `init-db` (tạo DB + 39 bảng + dữ liệu mẫu HaUI) | **Chỉ cần chạy 1 lần đầu** trên máy mới (hoặc khi muốn khởi tạo lại DB) |
| 3 | `03_Chay_Backend_5000.bat` | Mở Backend API + Socket.IO tại `http://localhost:5000` | Mỗi lần chạy hệ thống Full-Stack |
| 4 | `04_Chay_Frontend_3000.bat` | Mở giao diện Web tại `http://localhost:3000/` và tự mở trình duyệt | Có thể bấm độc lập ngay cả khi chưa bật SQL/Backend để xem giao diện với dữ liệu mẫu HaUI |
| 5 | `05_Chay_Kiem_Thu_API.bat` | Chạy bộ kiểm thử tự động `tests/api.test.js` | Kiểm tra trước khi demo / bảo vệ đồ án |
| 99 | `99_TAT_TAT_CA.bat` | Tắt gọn các tiến trình đang chiếm cổng `3000` & `5000` (tùy chọn dừng Docker SQL Server) | Khi kết thúc phiên làm việc |

> **Lưu ý:** Nếu lần đầu chạy trên máy mới, bấm **`01`** → **`02`** trước, từ những lần sau chỉ cần bấm duy nhất **`00_CHAY_TAT_CA_SAFESTAY.bat`**.
