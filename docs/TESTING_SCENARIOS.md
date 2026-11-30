# KỊCH BẢN KIỂM THỬ THỰC TẾ 10 TÌNH HUỐNG (TEST SCENARIOS)

Hệ thống SafeStay đã triển khai và vượt qua kiểm thử đối với 10 tình huống thực tế được quy định trong đề tài:

---

### Tình huống 1: Sinh viên tìm phòng dưới 3 triệu gần HaUI
- **Dữ liệu đầu vào:** Trường = `HaUI Cơ sở 1`, Mức giá tối đa = `3.000.000 đ`, Bán kính = `2 km`.
- **Xử lý:** Backend lọc phòng có `TrangThai = 'DA_DUYET' AND PhongTrong = 1 AND GiaThue <= 3000000`, tính khoảng cách theo Haversine.
- **Kết quả:** Hiển thị danh sách các phòng trọ thực tế: Phòng ngõ 48 Phố Nhổn (2.5tr, cách 0.35km), Phòng ngách 132 Cầu Diễn (1.9tr, cách 0.6km).

### Tình huống 2: Chủ trọ đăng phòng mới, Admin duyệt, phòng xuất hiện trên tìm kiếm
- **Dữ liệu đầu vào:** Chủ trọ thực hiện biểu mẫu 5 bước (Thông tin, Vị trí, Chi phí, Tiện ích, Ảnh).
- **Xử lý:** Tin được lưu với trạng thái ban đầu là `CHO_DUYET`. Quản trị viên vào dashboard Admin bấm "Duyệt tin". CSDL cập nhật `TrangThai = 'DA_DUYET'`.
- **Kết quả:** Phòng mới lập tức xuất hiện trên trang tìm kiếm công khai và chatbot AI có thể tra cứu được.

### Tình huống 3: Sinh viên đặt lịch xem phòng, Chủ trọ xác nhận
- **Dữ liệu đầu vào:** Sinh viên chọn ngày mai lúc 09:30 sáng, SĐT: 0966554433.
- **Xử lý:** Hệ thống kiểm tra điều kiện (cách hiện tại > 2h, từ 07h-21h, không trùng lịch). Tạo bản ghi tại `LICHXEMPHONG`.
- **Kết quả:** Chủ trọ nhận được thông báo tại dashboard và có thể bấm "Xác nhận lịch".

### Tình huống 4: Sinh viên tạo hồ sơ ở ghép, thuật toán MatchingService ghép người phù hợp
- **Dữ liệu đầu vào:** Sinh viên Hoàng Đức Minh (CNTT HaUI, ngân sách 2tr, không hút thuốc, gọn gàng 5/5).
- **Xử lý:** MatchingService tính trọng số so với các hồ sơ khác trong CSDL.
- **Kết quả:** Hồ sơ Trang đạt 88% tương thích, hiển thị chi tiết lý do phù hợp và cho phép bấm "Gửi lời mời kết nối".

### Tình huống 5: Người dùng yêu cầu SafeStay AI so sánh các phòng
- **Dữ liệu đầu vào:** Câu hỏi: *"So sánh phòng số 1 và số 2"*.
- **Xử lý:** Chatbot trích xuất mã phòng `[1, 2]`, truy vấn CSDL SQL Server thật, tính toán chi phí và khoảng cách.
- **Kết quả:** Trả về bảng đối chiếu chi tiết: Phòng #1 rẻ hơn (2.5tr vs 3.6tr, cách trường 0.35km vs 1.29km), Phòng #2 rộng hơn (28m2 vs 22m2) có thang máy.

### Tình huống 6: Phản ánh đường ngập hiển thị trên bản đồ
- **Dữ liệu đầu vào:** Điểm ngập Ngã tư Nhổn (ga Metro) và Văn Tiến Dũng.
- **Xử lý:** Dữ liệu từ bảng `KHUYENVUNGNGAP` được vẽ thành các marker cảnh báo màu đỏ/cam trên bản đồ.
- **Kết quả:** Khi sinh viên xem phòng, hệ thống tự động cảnh báo nếu tuyến đường đi học giao cắt với các điểm ngập này.

### Tình huống 7: Khách đăng phản ánh ẩn danh và tự hết hạn sau 48 giờ
- **Dữ liệu đầu vào:** Phản ánh ẩn danh: "Có đối tượng nghi vấn cọc ảo ngõ 32 Phúc Diễn", tích chọn "Đăng ẩn danh".
- **Xử lý:** CSDL lưu `LaAnDanh = 1` và `HetHanLuc = DATEADD(hour, 48, GETDATE())`. Câu lệnh truy vấn công khai luôn kiểm tra `HetHanLuc > GETDATE()`.
- **Kết quả:** Bài đăng hiển thị nhãn "Hết hạn sau 48h" và tự động ẩn khi quá hạn.

### Tình huống 8: Đăng nhập lần đầu, bắt buộc hoàn thiện hồ sơ trước khi giao dịch
- **Dữ liệu đầu vào:** Người dùng mới đăng ký chưa có số điện thoại hoặc mã sinh viên.
- **Xử lý:** Khi bấm "Đặt cọc" hoặc "Đăng tin", hệ thống kiểm tra trường `HoanThienHoSo = 1`. Nếu chưa, chuyển hướng yêu cầu điền thông tin liên hệ cần thiết.
- **Kết quả:** Ngăn chặn các giao dịch nặc danh hoặc lừa đảo.

### Tình huống 9: AI gặp lỗi hoặc không tìm thấy phòng – Không tạo dữ liệu giả
- **Dữ liệu đầu vào:** Người dùng hỏi: *"Tìm phòng 500k tại Cầu Diễn"*.
- **Xử lý:** CSDL không có phòng nào thỏa mãn mức giá này.
- **Kết quả:** SafeStay AI trả lời trung thực: "Hiện tại hệ thống chưa tìm thấy phòng nào dưới 500.000đ tại Cầu Diễn", đồng thời gợi ý nới lỏng ngân sách. Tuyệt đối không bịa ra mã phòng ảo.

### Tình huống 10: Người dùng đặt cọc thử nghiệm (Sandbox QR)
- **Dữ liệu đầu vào:** Sinh viên chọn cọc giữ phòng 2.500.000 đ.
- **Xử lý:** Hệ thống sinh mã cọc `DEP_xxx` kèm mã VietQR chuẩn và nhãn rõ ràng: "CHẾ ĐỘ THỬ NGHIỆM SANDBOX".
- **Kết quả:** Sinh viên có thể bấm "Mô phỏng thanh toán thành công" để kiểm thử luồng cập nhật trạng thái `DA_THANH_TOAN` trên CSDL.
