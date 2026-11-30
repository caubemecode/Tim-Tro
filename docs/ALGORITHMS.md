# TÀI LIỆU CÁC THUẬT TOÁN CỐT LÕI CỦA SAFESTAY

---

## 1. THUẬT TOÁN GHÉP NGƯỜI Ở (MATCHING SERVICE)

Thuật toán tính điểm độ tương thích giữa hai hồ sơ sinh viên `profileA` và `profileB` trên thang điểm 0 – 100, dựa trên các trọng số quy định tại `CAUHINHHETHONG`:

$$Score = \sum_{i=1}^{n} (W_i \times C_i)$$

Trong đó:
1. **Ngân sách ($W_{budget} = 25\%$):**
   $$Ratio_{budget} = \max\left(0, 1 - \frac{|Budget_A - Budget_B|}{\frac{Budget_A + Budget_B}{2}}\right)$$
   $$Points_{budget} = Ratio_{budget} \times 25$$

2. **Khu vực mong muốn ($W_{location} = 20\%$):**
   - Trùng khớp từ khóa khu vực (Nhổn, Minh Khai, Cầu Diễn, Tây Tựu quanh HaUI): Đạt tối đa $20$ điểm.
   - Khác khu vực: Đạt $8$ điểm cơ bản.

3. **Giờ giấc sinh hoạt ($W_{schedule} = 20\%$):**
   - Trùng khung giờ ngủ nghỉ: Đạt $20$ điểm.
   - Lệch nhẹ (ngủ sớm/muộn 1-2 tiếng): Đạt $14$ điểm.

4. **Mức độ gọn gàng ($W_{cleanliness} = 15\%$):**
   $$Points_{clean} = \left(1 - \frac{|Clean_A - Clean_B|}{4}\right) \times 15$$

5. **Thói quen hút thuốc ($W_{smoking} = 10\%$):**
   - Cùng không hút hoặc cùng hút: $10$ điểm.
   - Xung đột (một người hút, một người dị ứng khói): $0$ điểm.

6. **Lối sống phụ (Nấu ăn, Thú cưng, Bạn bè) ($W_{lifestyle} = 10\%$):**
   - Tỷ lệ trùng khớp các tiêu chí phụ $\times 10$.

**Quy tắc nghiệp vụ:** Hồ sơ có tổng điểm $\ge 50$ được đánh giá là đủ điều kiện tương thích để gửi lời mời kết nối. Lời mời tự động hết hạn sau 7 ngày nếu không được chấp nhận.

---

## 2. THUẬT TOÁN TÍNH KHOẢNG CÁCH ĐỊA LÝ & THỜI GIAN DI CHUYỂN

Sử dụng **Công thức Haversine** để tính khoảng cách cung tròn chính xác trên mặt đất giữa tọa độ phòng trọ $(lat_1, lon_1)$ và cổng trường đại học $(lat_2, lon_2)$:

$$a = \sin^2\left(\frac{\Delta lat}{2}\right) + \cos(lat_1) \cdot \cos(lat_2) \cdot \sin^2\left(\frac{\Delta lon}{2}\right)$$
$$c = 2 \cdot \text{atan2}(\sqrt{a}, \sqrt{1-a})$$
$$d = R \cdot c \quad (\text{với } R = 6371 \text{ km})$$

**Thời gian di chuyển ước tính:**
- Xe máy (tốc độ đô thị Hà Nội giờ cao điểm $\sim 20$ km/h):
  $$\text{MotorbikeMinutes} = \max\left(2, \text{round}\left(\frac{d}{20} \times 60\right)\right)$$
- Đi bộ ($\sim 4.5$ km/h):
  $$\text{WalkingMinutes} = \text{round}\left(\frac{d}{4.5} \times 60\right)$$

---

## 3. CÔNG THỨC TÍNH DỰ TOÁN TỔNG CHI PHÍ SINH HOẠT HÀNG THÁNG

Tổng chi phí được tính toán trực tiếp từ dữ liệu CSDL máy chủ, không nhờ AI bịa số:

$$\text{Tổng hàng tháng} = \text{GiaThue} + (kwh \times \text{GiaDien}) + (m^3 \times n \times \text{GiaNuoc}) + (n \times \text{PhiDichVu}) + (n \times \text{PhiGuiXe})$$

Trong đó:
- $n$: Số sinh viên cùng ở.
- $kwh$: Điện năng tiêu thụ ước tính (mặc định 120 kWh cho phòng có điều hòa, tủ lạnh).
- $m^3$: Nước sinh hoạt ước tính (mặc định 2.5 $m^3$/người).
- **Chi phí mỗi người:** $\text{PerPerson} = \frac{\text{Tổng hàng tháng}}{n}$.
- **Số tiền cần chuẩn bị ban đầu:** $\text{InitialPayment} = \text{GiaThue} + \text{TienCoc}$ (Tiền cọc không cộng dồn vào tiền sinh hoạt hàng tháng).

---

## 4. THUẬT TOÁN PHÁT HIỆN RỦI RO NGẬP LỤT TRÊN TUYẾN ĐƯỜNG

Kiểm tra hành lang tuyến đường giữa phòng trọ và trường học đối chiếu với tập hợp các điểm ngập đã xác minh `KHUYENVUNGNGAP`:
- Nếu khoảng cách từ điểm ngập tới phòng hoặc trường $\le 0.35$ km, hoặc nằm trên đoạn thẳng nối:
  - Nếu có điểm ngập mức `NGHIEM_TRONG`: Đánh giá rủi ro `NGUY_CO_CAO`.
  - Nếu chỉ có đọng nước `TRUNG_BINH` hoặc `NHE`: Đánh giá `CHU_Y`.
  - Nếu không có điểm nào: Đánh giá `AN_TOAN`.
