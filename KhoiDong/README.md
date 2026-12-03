# Thư mục Khởi Động Nhanh SafeStay (`KhoiDong`)

- **`01_Bat_SQL_Server_Docker.bat`**: Khởi động container SQL Server 2022 (`safestay-mssql`, cổng `1433`).
- **`02_Cai_Thu_Vien_Va_Khoi_Tao_DB.bat`**: Cài `node_modules`, chạy `init-db` và `migrate` (không tạo tài khoản mẫu dùng chung ở chế độ mặc định).
- **`03_Chay_Backend_5000.bat`**: Chạy Backend API + Socket.IO trên cổng `5000`.
- **`04_Chay_Frontend_3000.bat`**: Chạy giao diện Vite trên cổng `3000`.
- **`05_Chay_Kiem_Thu_API.bat`**: Chạy bộ kiểm thử tự động `tests/api.test.js` (dùng fixture môi trường test).
- **`00_CHAY_TAT_CA_SAFESTAY.bat`** / **`00_KHOI_DONG_FULL_QUY_TRINH.bat`**: Chạy gộp các bước khởi động.
- **`99_TAT_TAT_CA.bat`**: Dừng các tiến trình trên cổng `3000` và `5000`.

Xem chi tiết biến môi trường, lệnh `migrate`, `createAdmin.js` và hướng dẫn kiểm thử trong `HUONG_DAN_KHOI_DONG.md`.
