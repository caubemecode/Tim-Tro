-- =====================================================================
-- SAFESTAY SYSTEM - REFERENCE DATA SEED (NO SHARED DEMO ACCOUNTS)
-- Safe for production initialization: config, areas, universities,
-- room types, amenities, verified flood points, and knowledge base.
-- =====================================================================

USE [SafeStay];
GO

-- 1. CẤU HÌNH HỆ THỐNG
MERGE INTO [dbo].[CAUHINHHETHONG] AS Target
USING (VALUES
    ('AI_DAILY_LIMIT_KHACH', '10', N'Giới hạn câu hỏi mỗi ngày cho khách vãng lai'),
    ('AI_DAILY_LIMIT_SINHVIEN', '50', N'Giới hạn câu hỏi mỗi ngày cho tài khoản đã đăng nhập'),
    ('WEIGHT_ROOMMATE_BUDGET', '25', N'Trọng số ngân sách khi ghép người ở (%)'),
    ('WEIGHT_ROOMMATE_LOCATION', '20', N'Trọng số khu vực khi ghép người ở (%)'),
    ('WEIGHT_ROOMMATE_SCHEDULE', '20', N'Trọng số thói quen sinh hoạt & giờ ngủ (%)'),
    ('WEIGHT_ROOMMATE_CLEANLINESS', '15', N'Trọng số mức độ gọn gàng sạch sẽ (%)'),
    ('WEIGHT_ROOMMATE_SMOKING', '10', N'Trọng số hút thuốc lá (%)'),
    ('WEIGHT_ROOMMATE_OTHERS', '10', N'Trọng số thú cưng, nấu ăn, tiếp khách (%)'),
    ('TINDANG_EXPIRATION_DAYS', '30', N'Thời hạn hiển thị mặc định của tin đăng (ngày)'),
    ('ANONYMOUS_REPORT_HOURS', '48', N'Thời hạn hiển thị của phản ánh cộng đồng ẩn danh (giờ)'),
    ('INVITATION_EXPIRATION_DAYS', '7', N'Thời hạn phản hồi lời mời kết nối ở ghép (ngày)'),
    ('VOUCHER_HOLD_HOURS', '24', N'Thời gian giữ suất ưu đãi tháng đầu mặc định (giờ)'),
    ('VOUCHER_RECONCILE_HOURS', '72', N'Thời hạn đối soát sau khi một bên đã xác nhận (giờ)'),
    ('PRICE_REF_ELECTRIC', '3800', N'Đơn giá điện tham khảo khu vực HaUI (đ/kWh)'),
    ('PRICE_REF_WATER_M3', '28000', N'Đơn giá nước máy tham khảo (đ/m3)')
) AS Source ([MaCauHinh], [GiaTri], [MoTa])
ON Target.[MaCauHinh] = Source.[MaCauHinh]
WHEN NOT MATCHED THEN
    INSERT ([MaCauHinh], [GiaTri], [MoTa])
    VALUES (Source.[MaCauHinh], Source.[GiaTri], Source.[MoTa]);
GO

-- 2. DANH MỤC KHU VỰC QUANH HAUI
SET IDENTITY_INSERT [dbo].[KHUVUC] ON;
MERGE INTO [dbo].[KHUVUC] AS Target
USING (VALUES
    (1, N'Phường Minh Khai (Nhổn)', N'Bắc Từ Liêm', N'Hà Nội'),
    (2, N'Phường Tây Tựu', N'Bắc Từ Liêm', N'Hà Nội'),
    (3, N'Phường Phúc Diễn (Kiều Mai)', N'Bắc Từ Liêm', N'Hà Nội'),
    (4, N'Phường Phú Diễn (Ga Phú Diễn)', N'Bắc Từ Liêm', N'Hà Nội'),
    (5, N'Phường Cổ Nhuế 1', N'Bắc Từ Liêm', N'Hà Nội'),
    (6, N'Phường Cầu Diễn', N'Nam Từ Liêm', N'Hà Nội'),
    (7, N'Phường Mai Dịch (Hồ Tùng Mậu)', N'Cầu Giấy', N'Hà Nội'),
    (8, N'Xã Kim Chung (Hoài Đức)', N'Hoài Đức', N'Hà Nội')
) AS Source ([MaKhuVuc], [TenKhuVuc], [QuanHuyen], [TinhThanh])
ON Target.[MaKhuVuc] = Source.[MaKhuVuc]
WHEN NOT MATCHED THEN
    INSERT ([MaKhuVuc], [TenKhuVuc], [QuanHuyen], [TinhThanh])
    VALUES (Source.[MaKhuVuc], Source.[TenKhuVuc], Source.[QuanHuyen], Source.[TinhThanh]);
SET IDENTITY_INSERT [dbo].[KHUVUC] OFF;
GO

-- 3. DANH MỤC TRƯỜNG ĐẠI HỌC
SET IDENTITY_INSERT [dbo].[TRUONGDAIHOC] ON;
MERGE INTO [dbo].[TRUONGDAIHOC] AS Target
USING (VALUES
    (1, 'HaUI_CS1', N'Trường Đại học Công nghiệp Hà Nội', N'Cơ sở 1 (Trụ sở chính)', N'Số 298 đường Cầu Diễn, phường Minh Khai, Bắc Từ Liêm, Hà Nội', 21.05374, 105.73511, 1, 1),
    (2, 'HaUI_CS2', N'Trường Đại học Công nghiệp Hà Nội', N'Cơ sở 2 (Tây Tựu)', N'Phường Tây Tựu, quận Bắc Từ Liêm, Hà Nội', 21.06015, 105.71764, 2, 1),
    (3, 'TMU', N'Trường Đại học Thương mại', N'Trụ sở chính', N'Số 79 đường Hồ Tùng Mậu, phường Mai Dịch, Cầu Giấy, Hà Nội', 21.03668, 105.77443, 7, 1),
    (4, 'VNU_UET', N'Trường Đại học Công nghệ - ĐHQGHN', N'Xuân Thủy', N'Số 144 đường Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.03716, 105.78315, 7, 1),
    (5, 'HVCS', N'Học viện Cảnh sát Nhân dân', N'Cổ Nhuế', N'Phường Cổ Nhuế 2, Bắc Từ Liêm, Hà Nội', 21.07185, 105.76823, 5, 1),
    (6, 'HUMG', N'Trường Đại học Mỏ - Địa chất', N'Đức Thắng', N'Số 18 Phố Viên, Đức Thắng, Bắc Từ Liêm, Hà Nội', 21.07452, 105.77361, 5, 1)
) AS Source ([MaTruong], [MaVietTat], [TenTruong], [CoSo], [DiaChi], [ViDo], [KinhDo], [MaKhuVuc], [TrangThaiHienThi])
ON Target.[MaTruong] = Source.[MaTruong]
WHEN NOT MATCHED THEN
    INSERT ([MaTruong], [MaVietTat], [TenTruong], [CoSo], [DiaChi], [ViDo], [KinhDo], [MaKhuVuc], [TrangThaiHienThi])
    VALUES (Source.[MaTruong], Source.[MaVietTat], Source.[TenTruong], Source.[CoSo], Source.[DiaChi], Source.[ViDo], Source.[KinhDo], Source.[MaKhuVuc], Source.[TrangThaiHienThi]);
SET IDENTITY_INSERT [dbo].[TRUONGDAIHOC] OFF;
GO

-- 4. DANH MỤC LOẠI PHÒNG
SET IDENTITY_INSERT [dbo].[LOAIPHONG] ON;
MERGE INTO [dbo].[LOAIPHONG] AS Target
USING (VALUES
    (1, N'Phòng trọ khép kín', N'Phòng có nhà vệ sinh riêng bên trong, có kệ bếp hoặc khu nấu ăn'),
    (2, N'Chung cư mini (CCMN)', N'Tòa nhà cao tầng, thang máy, bảo vệ hoặc khóa vân tay, đầy đủ nội thất'),
    (3, N'Căn hộ Studio / 1PN', N'Không gian hiện đại, bếp mở, ban công'),
    (4, N'Phòng trọ chung chủ', N'Phòng trong nhà dân, có quy định giờ giấc rõ ràng'),
    (5, N'Ký túc xá tư nhân / Sleepbox', N'Mô hình giường tầng, chi phí trọn gói'),
    (6, N'Nhà nguyên căn chia phòng', N'Nhà riêng chia các phòng độc lập')
) AS Source ([MaLoaiPhong], [TenLoaiPhong], [MoTa])
ON Target.[MaLoaiPhong] = Source.[MaLoaiPhong]
WHEN NOT MATCHED THEN
    INSERT ([MaLoaiPhong], [TenLoaiPhong], [MoTa])
    VALUES (Source.[MaLoaiPhong], Source.[TenLoaiPhong], Source.[MoTa]);
SET IDENTITY_INSERT [dbo].[LOAIPHONG] OFF;
GO

-- 5. DANH MỤC TIỆN ÍCH
SET IDENTITY_INSERT [dbo].[TIENICH] ON;
MERGE INTO [dbo].[TIENICH] AS Target
USING (VALUES
    (1, N'Điều hòa', 'air_conditioner'),
    (2, N'Nóng lạnh', 'water_heater'),
    (3, N'Máy giặt', 'washing_machine'),
    (4, N'Tủ lạnh', 'refrigerator'),
    (5, N'Kệ bếp / Bếp riêng', 'kitchen'),
    (6, N'Chỗ để xe miễn phí', 'parking'),
    (7, N'Giờ giấc tự do', 'free_time'),
    (8, N'Khóa vân tay / Camera', 'security'),
    (9, N'Cho nuôi thú cưng', 'pet_friendly'),
    (10, N'Ban công thoáng mát', 'balcony'),
    (11, N'Wifi Internet tốc độ cao', 'wifi'),
    (12, N'Thang máy', 'elevator')
) AS Source ([MaTienIch], [TenTienIch], [BieuTuong])
ON Target.[MaTienIch] = Source.[MaTienIch]
WHEN NOT MATCHED THEN
    INSERT ([MaTienIch], [TenTienIch], [BieuTuong])
    VALUES (Source.[MaTienIch], Source.[TenTienIch], Source.[BieuTuong]);
SET IDENTITY_INSERT [dbo].[TIENICH] OFF;
GO

-- 6. ĐIỂM GHI NHẬN NGẬP KHU VỰC
SET IDENTITY_INSERT [dbo].[KHUYENVUNGNGAP] ON;
MERGE INTO [dbo].[KHUYENVUNGNGAP] AS Target
USING (VALUES
    (1, N'Ngã tư Nhổn (Cổng ga Metro Nhổn - trước HaUI)', 21.05420, 105.73350, N'Giao lộ Cầu Diễn - Phố Nhổn - Tây Tựu', 'TRUNG_BINH', N'Mưa lớn trên 40mm thường đọng nước 15-25cm sát mép vỉa hè hướng về ga Nhổn.', N'Phản ánh sinh viên HaUI & ghi nhận thực địa', 1, 1),
    (2, N'Đường Văn Tiến Dũng giao Quốc lộ 32', 21.04780, 105.74820, N'Đoạn gần cầu vượt Cầu Diễn', 'NGHIEM_TRONG', N'Vùng trũng thoát nước chậm, mưa lớn kéo dài trên 45 phút có thể ngập 30-40cm.', N'Bản đồ thoát nước TP. Hà Nội & báo chí', 1, 1),
    (3, N'Phố Kiều Mai (đoạn chợ Kiều Mai)', 21.04450, 105.75380, N'Phố Kiều Mai, Phúc Diễn, Bắc Từ Liêm', 'TRUNG_BINH', N'Đoạn dốc xuống chợ Kiều Mai từng ghi nhận đọng nước cục bộ khoảng 20cm khi mưa lớn.', N'Cộng đồng cư dân Phúc Diễn', 1, 1),
    (4, N'Ngã ba Đình Quán (Phúc Diễn)', 21.04890, 105.74210, N'Đường Cầu Diễn rẽ vào Đình Quán', 'NHE', N'Đọng nước nhẹ ven đường khoảng 10-15cm khi mưa to.', N'Tổ dân phố Đình Quán', 0, 1)
) AS Source ([MaDiemNgap], [TenDiemNgap], [ViDo], [KinhDo], [DoanDuong], [MucDoNgap], [MoTa], [NguonDuLieu], [XacMinhChinhThuc], [KichHoat])
ON Target.[MaDiemNgap] = Source.[MaDiemNgap]
WHEN NOT MATCHED THEN
    INSERT ([MaDiemNgap], [TenDiemNgap], [ViDo], [KinhDo], [DoanDuong], [MucDoNgap], [MoTa], [NguonDuLieu], [XacMinhChinhThuc], [KichHoat])
    VALUES (Source.[MaDiemNgap], Source.[TenDiemNgap], Source.[ViDo], Source.[KinhDo], Source.[DoanDuong], Source.[MucDoNgap], Source.[MoTa], Source.[NguonDuLieu], Source.[XacMinhChinhThuc], Source.[KichHoat]);
SET IDENTITY_INSERT [dbo].[KHUYENVUNGNGAP] OFF;
GO

-- 7. KHO TRI THỨC CƠ BẢN
SET IDENTITY_INSERT [dbo].[KHOTRITHUC] ON;
MERGE INTO [dbo].[KHOTRITHUC] AS Target
USING (VALUES
    (1, N'Cảnh báo lừa đảo đặt cọc', N'Các dấu hiệu nhận biết rủi ro cọc phòng trọ',
     N'1. Yêu cầu chuyển tiền giữ phòng trước khi xem trực tiếp hoặc chỉ cho xem video.\n2. Giá phòng thấp bất thường so với mặt bằng khu vực.\n3. Giục chuyển tiền gấp với lý do nhiều người đang hỏi.\n4. SafeStay khuyến nghị luôn xem phòng trực tiếp, kiểm tra giấy tờ chủ nhà và chỉ ký hợp đồng có biên nhận rõ ràng.',
     N'lừa đảo, đặt cọc, cọc tiền, cảnh giác, an toàn', 1, GETDATE()),
    (2, N'Chi phí thuê phòng', N'Cách ước tính chi phí sinh hoạt hàng tháng',
     N'Tổng chi phí dự kiến mỗi tháng = Tiền thuê phòng + Điện (theo kWh nếu không miễn phí) + Nước (theo m3, theo người hoặc theo phòng) + Phí dịch vụ + Phí gửi xe (theo số xe thực tế). Khoản cọc hoàn lại luôn tách riêng. Ưu đãi tháng đầu chỉ trừ vào tiền thuê tháng đầu tiên.',
     N'chi phí, tiền điện, tiền nước, giá phòng, ngân sách, ưu đãi', 1, GETDATE()),
    (3, N'Thông tin điểm ngập khu vực', N'Điểm từng ghi nhận ngập quanh khu vực HaUI',
     N'Dữ liệu hiện có ghi nhận một số điểm từng đọng nước khi mưa lớn gồm Ngã tư Nhổn, Đường Văn Tiến Dũng giao QL32, Phố Kiều Mai và Ngã ba Đình Quán. Tình trạng thực tế phụ thuộc lượng mưa từng thời điểm.',
     N'ngập, đường ngập, mưa bão, tuyến đường, đi lại', 1, GETDATE())
) AS Source ([MaTriThuc], [ChuDe], [TieuDe], [NoiDung], [TuKhoa], [KichHoat], [NgayTao])
ON Target.[MaTriThuc] = Source.[MaTriThuc]
WHEN NOT MATCHED THEN
    INSERT ([MaTriThuc], [ChuDe], [TieuDe], [NoiDung], [TuKhoa], [KichHoat], [NgayTao])
    VALUES (Source.[MaTriThuc], Source.[ChuDe], Source.[TieuDe], Source.[NoiDung], Source.[TuKhoa], Source.[KichHoat], Source.[NgayTao]);
SET IDENTITY_INSERT [dbo].[KHOTRITHUC] OFF;
GO
