# Công thức tính chi phí, khoảng cách và độ phù hợp ở ghép

## 1. Tính dự toán chi phí thuê trọ hàng tháng (`costCalculator.js`)

Toàn bộ phép tính tiền tệ thực hiện bằng số nguyên VNĐ trên máy chủ để khớp nhau giữa trang chi tiết phòng, bảng so sánh, mã giảm giá và Chatbot:

- **Tiền điện**: `soKwh * giaDien` (nếu tính theo kWh công tơ riêng).
- **Tiền nước**: Hỗ trợ cả hai hình thức thu thực tế tại nhà trọ là tính theo khối (`soM3 * soNguoi * giaNuoc`) hoặc khoán theo đầu người (`soNguoi * giaNuoc`).
- **Phí dịch vụ và gửi xe**: Cộng theo mức niêm yết của từng nhà trọ (theo phòng hoặc theo người, theo số lượng xe thực tế).
- **Giảm giá tháng đầu**: Nếu áp dụng mã ưu đãi theo phần trăm (`PHAN_TRAM`), mức giảm bằng `min(round(giaThue * phanTram / 100), giamToiDa)` và không vượt quá tiền thuê gốc tháng đầu.

## 2. Tính khoảng cách tới cổng trường đại học (`geoUtils.js`)

Khoảng cách đường thẳng giữa tọa độ phòng trọ `(lat1, lon1)` và trường đại học `(lat2, lon2)` được tính bằng công thức Haversine trên mặt cầu Trái Đất (`R = 6371 km`). Hệ thống đồng thời đối chiếu hành lang di chuyển với bảng `KHUYENVUNGNGAP` để hiển thị lưu ý nếu gần điểm thường ngập khi mưa lớn.

## 3. Tính điểm phù hợp khi tìm bạn ở ghép (`matchingService.js`)

Điểm tương thích giữa hai hồ sơ sinh viên nằm trong thang `0 – 100`, tổng hợp theo các tỷ trọng cấu hình trong bảng `CAUHINHHETHONG`:

1. **Mức ngân sách dự kiến** (25%)
2. **Khu vực mong muốn thuê** (20%)
3. **Khung giờ sinh hoạt và đi ngủ** (20%)
4. **Mức độ gọn gàng** (15%)
5. **Thói quen hút thuốc** (10%)
6. **Các tiêu chí sinh hoạt khác (nấu ăn, nuôi thú cưng, tiếp bạn)** (10%)

Hai người dùng chỉ hiển thị số điện thoại và email liên hệ cho nhau sau khi lời mời kết nối được đối phương đồng ý.

---

**Tác giả: NDK**
