# HƯỚNG DẪN CƠ SỞ DỮ LIỆU SAFESTAY (MICROSOFT SQL SERVER 2022)

## 1. Thông tin cấu hình mặc định
- **Database Engine:** Microsoft SQL Server 2022
- **Tên Database:** `SafeStay`
- **Cổng kết nối:** `1433`
- **Tài khoản SA mặc định:**
  - **User:** `sa`
  - **Password:** `SafeStay@2026`
- **Collation:** `Vietnamese_CI_AS` (Hỗ trợ tiếng Việt không phân biệt hoa thường và tìm kiếm chuẩn xác)

## 2. Các tệp SQL trong thư mục
- `create_database.sql`: Tạo cơ sở dữ liệu `SafeStay` với collation chuẩn tiếng Việt.
- `schema.sql`: Định nghĩa toàn bộ 39 bảng quan hệ (30 bảng BTL6 + 9 bảng mở rộng: Auth providers, WebAuthn Passkeys, Cảnh báo ngập, Phản ánh cộng đồng 48h, Đặt cọc, Giao dịch QR, Hợp đồng, Audit log).
- `indexes.sql`: Tạo các chỉ mục Non-clustered tối ưu tìm kiếm theo giá, tọa độ địa lý (HaUI), lịch xem và hồ sơ ở ghép.
- `seed.sql`: Khởi tạo dữ liệu mẫu thực tế tại khu vực Trường Đại học Công nghiệp Hà Nội (HaUI - Nhổn, Minh Khai, Tây Tựu, Cầu Diễn), tài khoản demo và kiến thức an toàn cho AI.

## 3. Cách chạy bằng Node.js script (Khuyên dùng - Tự động 100%)
Tại thư mục `backend`:
```bash
npm run init-db
```
Script sẽ tự động:
1. Kết nối đến SQL Server 2022 qua thư viện `mssql`.
2. Tạo database `SafeStay` nếu chưa có.
3. Thực thi `schema.sql`, `indexes.sql` và `seed.sql`.
4. Báo cáo trạng thái bảng và số lượng bản ghi đã khởi tạo.

## 4. Cách chạy bằng SQL Server Management Studio (SSMS)
1. Mở SSMS, kết nối đến Server `localhost,1433` với Authentication là **SQL Server Authentication**, đăng nhập bằng `sa` / `SafeStay@2026`.
2. Mở file `create_database.sql` và nhấn **Execute (F5)**.
3. Mở file `schema.sql` và nhấn **Execute (F5)**.
4. Mở file `indexes.sql` và nhấn **Execute (F5)**.
5. Mở file `seed.sql` và nhấn **Execute (F5)**.

## 5. Tài khoản demo được tạo sẵn trong `seed.sql`
| Vai trò | Email | Mật khẩu | Ghi chú |
|---|---|---|---|
| Quản trị viên (Admin) | `admin@safestay.vn` | `SafeStay@2026` | Quản trị toàn quyền, kiểm duyệt tin & báo cáo |
| Chủ trọ (Landlord) | `landlord.an@safestay.vn` | `SafeStay@2026` | Đã xác minh CCCD, có 3 phòng trọ quanh HaUI |
| Chủ trọ (Landlord) | `landlord.binh@safestay.vn` | `SafeStay@2026` | Đã xác minh CCCD, có 2 phòng trọ quanh HaUI |
| Sinh viên (Student) | `sinhvien.minh@safestay.vn` | `SafeStay@2026` | Sinh viên HaUI K17 (Tìm phòng & Ở ghép) |
| Sinh viên (Student) | `sinhvien.trang@safestay.vn` | `SafeStay@2026` | Sinh viên HaUI K18 (Tìm phòng & Ở ghép) |
