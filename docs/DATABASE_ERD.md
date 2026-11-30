# CƠ SỞ DỮ LIỆU & SƠ ĐỒ THỰC THỂ QUAN HỆ (ERD) SAFESTAY

RDBMS: **Microsoft SQL Server 2022**  
Collation: `Vietnamese_CI_AS` (Chuẩn tiếng Việt, hỗ trợ tìm kiếm không phân biệt hoa thường và dấu tiếng Việt)

---

## 1. DANH SÁCH 39 BẢNG TRONG HỆ THỐNG

### A. Nhóm 30 bảng nghiệp vụ cốt lõi (Bám sát báo cáo BTL6)
1. `NGUOIDUNG`: Tài khoản gốc, họ tên, email (unique), số điện thoại, mật khẩu băm, vai trò, trạng thái.
2. `SINHVIEN`: Thông tin mở rộng sinh viên (mã sinh viên, trường học, ngành học, năm học, trạng thái xác minh).
3. `CHUTRO`: Thông tin mở rộng chủ trọ (số CCCD, ngày cấp, nơi cấp, đánh giá trung bình, số đánh giá).
4. `QUANTRIVIEN`: Thông tin cấp bậc, bộ phận kiểm duyệt của admin.
5. `MAOTP`: Quản lý OTP 6 số xác thực đăng ký / quên mật khẩu (hiệu lực 5 phút).
6. `YEUCAUXACMINH`: Yêu cầu gửi CCCD/thẻ sinh viên lên ban quản trị.
7. `KHUVUC`: Danh mục phường, quận huyện (tập trung Bắc Từ Liêm, Nam Từ Liêm, Cầu Giấy quanh HaUI).
8. `TRUONGDAIHOC`: Danh mục trường ĐH & tọa độ thực tế (HaUI Cơ sở 1, Cơ sở 2, TMU, VNU, HVCS, HUMG).
9. `LOAIPHONG`: Danh mục loại phòng (Khép kín, CCMN, Studio, KTX tư nhân/Sleepbox, Nhà nguyên căn).
10. `TIENICH`: 12 tiện ích sinh hoạt (Điều hòa, Nóng lạnh, Máy giặt, Tủ lạnh, Kệ bếp, Để xe, Khóa vân tay...).
11. `TINDANG`: Bảng phòng trọ chính (tiêu đề, giá, cọc, điện, nước, tọa độ, trạng thái kiểm duyệt, số người tối đa).
12. `TINDANG_TIENICH`: Bảng quan hệ nhiều-nhiều giữa phòng trọ và tiện ích.
13. `HINHANHTIN`: Lưu trữ 3-10 ảnh thật cho mỗi phòng trọ.
14. `PHONGYEUTHICH`: Danh sách phòng trọ sinh viên đã lưu yêu thích.
15. `BOLOCDALUU`: Bộ lọc tìm kiếm sinh viên đã lưu.
16. `LICHXEMPHONG`: Lịch hẹn xem phòng (ngày, giờ từ 07h-21h, trạng thái xác nhận, chống trùng lặp).
17. `DANHGIA`: Đánh giá 1-5 sao và nhận xét phòng trọ từ sinh viên đã thuê.
18. `HOSOOGHEP`: Hồ sơ tìm bạn ở ghép (ngân sách, khu vực, giờ ngủ, thói quen nấu ăn, gọn gàng, hút thuốc).
19. `LOIMOIKETNOI`: Lời mời kết nối ở ghép (điểm tương thích, hết hạn sau 7 ngày).
20. `CUOCTROCHUYEN`: Cuộc trò chuyện nhắn tin giữa hai người hoặc nhóm.
21. `THANHVIENCUOCTROCHUYEN`: Bảng liên kết thành viên trong cuộc trò chuyện.
22. `TINNHAN`: Tin nhắn trao đổi thời gian thực qua Socket.IO.
23. `PHIENCHATBOT`: Phiên hội thoại với SafeStay AI.
24. `TINNHANCHATBOT`: Tin nhắn người dùng & câu trả lời của AI kèm danh sách ID phòng đã kiểm chứng.
25. `KHOTRITHUC`: Kiến thức thuê trọ an toàn, dấu hiệu lừa cọc, điểm ngập mùa mưa để AI trích xuất.
26. `CAUHINHHETHONG`: Cấu hình trọng số thuật toán ghép phòng, hạn mức câu hỏi AI theo ngày.
27. `BAOCAOVIPHAM`: Báo cáo vi phạm tin đăng, người dùng lên ban kiểm duyệt.
28. `THONGBAO`: Thông báo trong ứng dụng (khi duyệt tin, có lịch xem mới, lời mời ở ghép).
29. `NHATKYHETHONG`: Audit log ghi nhận hành động quan trọng và địa chỉ IP.

### B. Nhóm 9 bảng mở rộng nâng cao
30. `AUTH_PROVIDERS`: Liên kết tài khoản mạng xã hội (Google OAuth, Facebook Login).
31. `WEBAUTHN_CREDENTIALS`: Lưu trữ khóa công khai và credential passkey (Windows Hello, FaceID).
32. `KHUYENVUNGNGAP`: Danh mục các điểm đen ngập lụt được khảo sát quanh HaUI (Ngã tư Nhổn, Văn Tiến Dũng, Kiều Mai).
33. `PHANANHCONGDONG`: Phản ánh sự cố từ cộng đồng sinh viên (hỗ trợ phản ánh ẩn danh hết hạn sau 48h).
34. `HINHANHPHANANH`: Hình ảnh bằng chứng cho phản ánh cộng đồng.
35. `XACNHANPHANANH`: Người dùng cộng đồng upvote xác thực độ chính xác của phản ánh.
36. `DATCOC`: Đặt cọc giữ phòng trực tuyến (mở rộng).
37. `GIAODICH`: Giao dịch thanh toán QR và chế độ Sandbox thử nghiệm.
38. `HOPDONG`: Hợp đồng thuê phòng điện tử nội bộ giữa chủ trọ và sinh viên.
39. `LICHSUTRANGTHAI`: Audit log theo dõi lịch sử chuyển trạng thái nghiệp vụ.

---

## 2. QUAN HỆ KHÓA CHÍNH - KHÓA NGOẠI TIÊU BIỂU

```mermaid
erDiagram
    NGUOIDUNG ||--o| SINHVIEN : "is student"
    NGUOIDUNG ||--o| CHUTRO : "is landlord"
    NGUOIDUNG ||--o{ TINDANG : "creates"
    NGUOIDUNG ||--o{ LICHXEMPHONG : "books"
    NGUOIDUNG ||--o| HOSOOGHEP : "creates profile"
    NGUOIDUNG ||--o{ PHANANHCONGDONG : "posts"
    TINDANG ||--o{ HINHANHTIN : "has photos"
    TINDANG ||--o{ TINDANG_TIENICH : "has amenities"
    TIENICH ||--o{ TINDANG_TIENICH : "belongs to"
    KHUVUC ||--o{ TINDANG : "located in"
    KHUVUC ||--o{ TRUONGDAIHOC : "located in"
    TINDANG ||--o{ LICHXEMPHONG : "scheduled for"
    TINDANG ||--o{ DANHGIA : "reviewed in"
    PHIENCHATBOT ||--o{ TINNHANCHATBOT : "contains"
    CUOCTROCHUYEN ||--o{ TINNHAN : "contains"
```
