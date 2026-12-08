# Hướng dẫn cơ sở dữ liệu SafeStay (SQL Server 2022)

## Thông số kết nối mặc định

- **Hệ quản trị CSDL**: Microsoft SQL Server 2022
- **Tên Database**: `SafeStay`
- **Cổng kết nối**: `1433`
- **Tài khoản mặc định**: `sa` / `SafeStay@2026`
- **Bảng mã**: `Vietnamese_CI_AS`

## Danh sách tệp trong thư mục `database/`

- `create_database.sql`: Khởi tạo database `SafeStay`.
- `schema.sql`: Tạo cấu trúc các bảng nghiệp vụ.
- `indexes.sql`: Tạo chỉ mục tối ưu tìm kiếm theo giá, khu vực, tọa độ và lịch hẹn.
- `seed_categories.sql`: Khởi tạo danh mục loại phòng và tiện ích cơ bản.
- `seed.sql`: Dữ liệu mẫu ban đầu và tài khoản dùng thử.
- `migrations/`:
  - `001_init_schema.sql`: Cấu trúc bảng nền tảng.
  - `002_vouchers_chat.sql`: Mở rộng hệ thống mã giảm giá tháng đầu, đối chiếu hai chiều và nhật ký trạng thái.
  - `003_oauth_login.sql`: Mở rộng đăng nhập Google, Facebook và đăng nhập bằng số điện thoại / tên tài khoản.
  - `004_universities_admin.sql`: Mở rộng danh mục 162 trường đại học 3 miền, cờ nội trú Quân đội / Công an và quản trị vận hành.

## Khởi tạo và đồng bộ bằng dòng lệnh

Từ thư mục `backend`:

```powershell
npm run init-db
npm run sync-data
```
