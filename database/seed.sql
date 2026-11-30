-- =====================================================================
-- SAFESTAY SYSTEM - SEED DATA SCRIPT
-- Description: Realistic initial data around Hanoi University of Industry (HaUI)
-- RDBMS: Microsoft SQL Server 2022
-- Default test account password: SafeStay@2026
-- Bcrypt Hash: $2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq
-- =====================================================================

USE [SafeStay];
GO

-- 1. CẤU HÌNH HỆ THỐNG
MERGE INTO [dbo].[CAUHINHHETHONG] AS Target
USING (VALUES 
    ('AI_DAILY_LIMIT_KHACH', '10', N'Giới hạn câu hỏi AI mỗi ngày cho khách vãng lai'),
    ('AI_DAILY_LIMIT_SINHVIEN', '50', N'Giới hạn câu hỏi AI mỗi ngày cho sinh viên đã đăng nhập'),
    ('WEIGHT_ROOMMATE_BUDGET', '25', N'Trọng số ngân sách khi ghép người ở (%)'),
    ('WEIGHT_ROOMMATE_LOCATION', '20', N'Trọng số khu vực khi ghép người ở (%)'),
    ('WEIGHT_ROOMMATE_SCHEDULE', '20', N'Trọng số thói quen sinh hoạt & giờ ngủ (%)'),
    ('WEIGHT_ROOMMATE_CLEANLINESS', '15', N'Trọng số mức độ gọn gàng sạch sẽ (%)'),
    ('WEIGHT_ROOMMATE_SMOKING', '10', N'Trọng số hút thuốc lá (%)'),
    ('WEIGHT_ROOMMATE_OTHERS', '10', N'Trọng số thú cưng, nấu ăn, tiếp khách (%)'),
    ('TINDANG_EXPIRATION_DAYS', '30', N'Thời hạn hiển thị mặc định của tin đăng (ngày)'),
    ('ANONYMOUS_REPORT_HOURS', '48', N'Thời hạn hiển thị của phản ánh cộng đồng ẩn danh (giờ)'),
    ('INVITATION_EXPIRATION_DAYS', '7', N'Thời hạn phản hồi lời mời kết nối ở ghép (ngày)')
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

-- 3. DANH MỤC TRƯỜNG ĐẠI HỌC (Tọa độ thực tế phục vụ tính khoảng cách)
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
    (3, N'Căn hộ Studio / 1PN', N'Không gian hiện đại, bếp mở, ban công, phù hợp sinh viên có điều kiện hoặc ở nhóm'),
    (4, N'Phòng trọ chung chủ', N'Phòng trong nhà dân, an ninh tốt, giờ giấc có quy định rõ ràng'),
    (5, N'Ký túc xá tư nhân / Sleepbox', N'Mô hình giường tầng cao cấp, chi phí trọn gói bao điện nước, máy giặt chung'),
    (6, N'Nhà nguyên căn chia phòng', N'Nhà riêng thuê nguyên căn rồi ở ghép các phòng độc lập')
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

-- 6. TÀI KHOẢN NGƯỜI DÙNG MẪU (Mật khẩu chung: SafeStay@2026)
-- Bcrypt Hash: $2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq
SET IDENTITY_INSERT [dbo].[NGUOIDUNG] ON;
MERGE INTO [dbo].[NGUOIDUNG] AS Target
USING (VALUES 
    -- 1: Quản trị viên
    (1, N'Hà Quản Trị SafeStay', 'admin@safestay.vn', '0912345678', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'QUANTRIVIEN', 'KHAC', 'HOAT_DONG', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', 1, 1),
    -- 2, 3: Chủ trọ
    (2, N'Bác Nguyễn Văn An', 'landlord.an@safestay.vn', '0988776655', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'CHUTRO', 'NGUOI_DI_LAM', 'HOAT_DONG', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', 1, 1),
    (3, N'Cô Trần Thị Bình', 'landlord.binh@safestay.vn', '0977665544', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'CHUTRO', 'NGUOI_DI_LAM', 'HOAT_DONG', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150', 1, 1),
    -- 4, 5, 6: Sinh viên tìm phòng & ở ghép
    (4, N'Hoàng Đức Minh', 'sinhvien.minh@safestay.vn', '0966554433', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'SINHVIEN', 'SINHVIEN', 'HOAT_DONG', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150', 1, 1),
    (5, N'Nguyễn Thu Trang', 'sinhvien.trang@safestay.vn', '0955443322', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'SINHVIEN', 'SINHVIEN', 'HOAT_DONG', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', 1, 1),
    (6, N'Lê Tuấn Anh', 'sinhvien.anh@safestay.vn', '0944332211', '$2a$10$CSnI/FQ8jzqJnPdcBKQTVOy8F5a6llx8km9p0BclfkLffHaSc/LNq', 'SINHVIEN', 'SINHVIEN', 'HOAT_DONG', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', 1, 1)
) AS Source ([MaNguoiDung], [HoTen], [Email], [SoDienThoai], [MatKhauHash], [VaiTro], [LoaiHoSo], [TrangThai], [AnhDaiDien], [EmailXacMinh], [HoanThienHoSo])
ON Target.[MaNguoiDung] = Source.[MaNguoiDung]
WHEN NOT MATCHED THEN
    INSERT ([MaNguoiDung], [HoTen], [Email], [SoDienThoai], [MatKhauHash], [VaiTro], [LoaiHoSo], [TrangThai], [AnhDaiDien], [EmailXacMinh], [HoanThienHoSo])
    VALUES (Source.[MaNguoiDung], Source.[HoTen], Source.[Email], Source.[SoDienThoai], Source.[MatKhauHash], Source.[VaiTro], Source.[LoaiHoSo], Source.[TrangThai], Source.[AnhDaiDien], Source.[EmailXacMinh], Source.[HoanThienHoSo]);
SET IDENTITY_INSERT [dbo].[NGUOIDUNG] OFF;
GO

-- 7. CHI TIẾT BẢNG SINH VIÊN, CHỦ TRỌ, ADMIN
MERGE INTO [dbo].[QUANTRIVIEN] AS Target
USING (VALUES (1, N'Trưởng ban Kiểm duyệt', N'Vận hành & Hỗ trợ sinh viên HaUI')) AS Source ([MaNguoiDung], [CapBac], [BoPhan])
ON Target.[MaNguoiDung] = Source.[MaNguoiDung]
WHEN NOT MATCHED THEN
    INSERT ([MaNguoiDung], [CapBac], [BoPhan]) VALUES (Source.[MaNguoiDung], Source.[CapBac], Source.[BoPhan]);

MERGE INTO [dbo].[CHUTRO] AS Target
USING (VALUES 
    (2, '001085012345', '2021-05-15', N'Cục Cảnh sát QLHC về TTXH', NULL, NULL, 1, '2024-01-10', 4.9, 18),
    (3, '001088056789', '2020-08-20', N'Cục Cảnh sát QLHC về TTXH', NULL, NULL, 1, '2024-02-15', 4.7, 12)
) AS Source ([MaNguoiDung], [SoCCCD], [NgayCap], [NoiCap], [AnhCCCDTruoc], [AnhCCCDSau], [DaXacMinh], [NgayXacMinh], [DanhGiaTrungBinh], [TongSoDanhGia])
ON Target.[MaNguoiDung] = Source.[MaNguoiDung]
WHEN NOT MATCHED THEN
    INSERT ([MaNguoiDung], [SoCCCD], [NgayCap], [NoiCap], [AnhCCCDTruoc], [AnhCCCDSau], [DaXacMinh], [NgayXacMinh], [DanhGiaTrungBinh], [TongSoDanhGia])
    VALUES (Source.[MaNguoiDung], Source.[SoCCCD], Source.[NgayCap], Source.[NoiCap], Source.[AnhCCCDTruoc], Source.[AnhCCCDSau], Source.[DaXacMinh], Source.[NgayXacMinh], Source.[DanhGiaTrungBinh], Source.[TongSoDanhGia]);

MERGE INTO [dbo].[SINHVIEN] AS Target
USING (VALUES 
    (4, '2021600123', N'Đại học Công nghiệp Hà Nội (HaUI)', N'Công nghệ thông tin', 3, NULL, 1, '2024-03-01'),
    (5, '2022600456', N'Đại học Công nghiệp Hà Nội (HaUI)', N'Kế toán - Kiểm toán', 2, NULL, 1, '2024-03-05'),
    (6, '2021500789', N'Đại học Thương mại (TMU)', N'Quản trị kinh doanh', 3, NULL, 1, '2024-03-10')
) AS Source ([MaNguoiDung], [MaSinhVien], [TruongHoc], [NganhHoc], [NamHoc], [TheSinhVienAnh], [DaXacMinh], [NgayXacMinh])
ON Target.[MaNguoiDung] = Source.[MaNguoiDung]
WHEN NOT MATCHED THEN
    INSERT ([MaNguoiDung], [MaSinhVien], [TruongHoc], [NganhHoc], [NamHoc], [TheSinhVienAnh], [DaXacMinh], [NgayXacMinh])
    VALUES (Source.[MaNguoiDung], Source.[MaSinhVien], Source.[TruongHoc], Source.[NganhHoc], Source.[NamHoc], Source.[TheSinhVienAnh], Source.[DaXacMinh], Source.[NgayXacMinh]);
GO

-- 8. CÁC ĐIỂM CẢNH BÁO NGẬP LỤT QUANH KHU VỰC HAUI & BẮC TỪ LIÊM
SET IDENTITY_INSERT [dbo].[KHUYENVUNGNGAP] ON;
MERGE INTO [dbo].[KHUYENVUNGNGAP] AS Target
USING (VALUES 
    (1, N'Ngã tư Nhổn (Cổng ga Metro Nhổn - trước HaUI)', 21.05420, 105.73350, N'Giao lộ Cầu Diễn - Phố Nhổn - Tây Tựu', 'TRUNG_BINH', N'Mưa lớn trên 40mm thường ngập 15-25cm sát mép vỉa hè hướng về ga Nhổn. Xe máy nên đi sát làn giữa đường.', N'Phản ánh sinh viên HaUI & Kiểm tra thực tế SafeStay', 1, 1),
    (2, N'Đường Văn Tiến Dũng giao Quốc lộ 32', 21.04780, 105.74820, N'Đoạn gần cầu vượt Cầu Diễn', 'NGHIEM_TRONG', N'Vùng trũng nước thoát chậm, khi mưa rào kéo dài > 45 phút có thể ngập sâu 30-40cm làm chết máy xe ga.', N'Bản đồ thoát nước TP. Hà Nội & Báo chí', 1, 1),
    (3, N'Phố Kiều Mai (đoạn chợ Kiều Mai)', 21.04450, 105.75380, N'Phố Kiều Mai, Phúc Diễn, Bắc Từ Liêm', 'TRUNG_BINH', N'Đoạn dốc xuống chợ Kiều Mai bị đọng nước cục bộ 20cm vào ngày mưa lớn.', N'Cộng đồng cư dân Phúc Diễn', 1, 1),
    (4, N'Ngã ba Đình Quán (Phúc Diễn)', 21.04890, 105.74210, N'Đường Cầu Diễn rẽ vào Đình Quán', 'NHE', N'Đọng nước nhẹ ven đường khoảng 10-15cm, xe máy vẫn di chuyển bình thường.', N'Tổ dân phố Đình Quán', 0, 1)
) AS Source ([MaDiemNgap], [TenDiemNgap], [ViDo], [KinhDo], [DoanDuong], [MucDoNgap], [MoTa], [NguonDuLieu], [XacMinhChinhThuc], [KichHoat])
ON Target.[MaDiemNgap] = Source.[MaDiemNgap]
WHEN NOT MATCHED THEN
    INSERT ([MaDiemNgap], [TenDiemNgap], [ViDo], [KinhDo], [DoanDuong], [MucDoNgap], [MoTa], [NguonDuLieu], [XacMinhChinhThuc], [KichHoat])
    VALUES (Source.[MaDiemNgap], Source.[TenDiemNgap], Source.[ViDo], Source.[KinhDo], Source.[DoanDuong], Source.[MucDoNgap], Source.[MoTa], Source.[NguonDuLieu], Source.[XacMinhChinhThuc], Source.[KichHoat]);
SET IDENTITY_INSERT [dbo].[KHUYENVUNGNGAP] OFF;
GO

-- 9. TIN ĐĂNG PHÒNG TRỌ THẬT QUANH HAUI
SET IDENTITY_INSERT [dbo].[TINDANG] ON;
MERGE INTO [dbo].[TINDANG] AS Target
USING (VALUES 
    -- Tin 1: Phòng khép kín ngõ 48 Phố Nhổn, cách HaUI 350m
    (1, N'Phòng khép kín sạch đẹp full đồ ngõ 48 Phố Nhổn - Đi bộ 3 phút tới HaUI Cơ sở 1', 
     N'Phòng trọ mới sơn sửa sạch sẽ, khép kín, có gác xép kiên cố. Đã trang bị sẵn điều hòa Inverter tiết kiệm điện, bình nóng lạnh, kệ bếp nấu ăn có hút mùi. Cửa khóa vân tay, có camera an ninh 24/7. Ngõ rộng, thoáng mát, không chung chủ, giờ giấc tự do 100%. Phù hợp cho 1-2 bạn sinh viên HaUI thích ở gần trường.',
     2, 1, 1, N'Số 18 ngõ 48 Phố Nhổn, phường Minh Khai, Bắc Từ Liêm, Hà Nội',
     21.05520, 105.73280, 22.0, 2500000, 2500000, 3800, 28000, 100000, 0, N'Wifi 100k/phòng, rác 30k/người', 2, 1, 0, 0, 1, 'DA_DUYET', NULL, 342, 45, 12, '2024-03-01', '2026-12-31', '2024-03-01', NULL),

    -- Tin 2: CCMN ngõ 136 Cầu Diễn (gần ga Phú Diễn), cách HaUI 1.2km
    (2, N'Chung cư mini cao cấp có thang máy, ban công riêng ngõ 136 Cầu Diễn', 
     N'Căn hộ mini 28m2 thiết kế hiện đại, đầy đủ nội thất: giường nệm cao cấp, tủ quần áo lớn, điều hòa, tủ lạnh, bàn học, máy giặt riêng ngoài ban công. Tòa nhà trang bị thang máy thẻ từ, bảo vệ ban đêm, camera tầng. Không bao giờ ngập nước do đường cao ráo. Cách HaUI 1.2km, ngay gần trạm xe buýt 29, 32.',
     2, 2, 3, N'Tòa nhà SafeHome, số 25 ngõ 136 đường Cầu Diễn, Bắc Từ Liêm, Hà Nội',
     21.04910, 105.74650, 28.0, 3600000, 3600000, 4000, 30000, 150000, 80000, N'Dịch vụ thang máy và vệ sinh chung 150k/người', 2, 1, 1, 0, 1, 'DA_DUYET', NULL, 518, 72, 19, '2024-03-05', '2026-12-31', '2024-03-05', NULL),

    -- Tin 3: Phòng giá rẻ Nguyên Xá, cách HaUI 600m
    (3, N'Phòng trọ sinh viên giá rẻ, an ninh ngõ 132 đường Cầu Diễn (Làng Nguyên Xá)', 
     N'Phòng trọ tầng 2 thoáng mát, cửa sổ đón gió tự nhiên. Có sẵn nóng lạnh, quạt trần, kệ bếp. Để xe tầng 1 miễn phí, có khóa vân tay ra vào. Xung quanh nhiều quán cơm sinh viên 25k-30k, siêu thị WinMart, chợ Nguyên Xá. Giá thuê cực kỳ hợp lý cho sinh viên tiết kiệm ngân sách.',
     3, 1, 1, N'Số 9 ngách 132/45 đường Cầu Diễn (Nguyên Xá), Bắc Từ Liêm, Hà Nội',
     21.05180, 105.73850, 18.0, 1900000, 1900000, 3500, 25000, 50000, 0, N'Tiền vệ sinh 30k/tháng, nước tính theo đồng hồ', 2, 1, 0, 0, 1, 'DA_DUYET', NULL, 620, 88, 25, '2024-03-08', '2026-12-31', '2024-03-08', NULL),

    -- Tin 4: Studio cao cấp Tây Tựu, cách HaUI Cơ sở 2 chỉ 400m
    (4, N'Studio full nội thất siêu xinh ngõ 89 Tây Tựu - Gần HaUI Cơ sở 2', 
     N'Studio mới xây 100%, phong cách Scandinavian trẻ trung. Đầy đủ điều hòa Inverter, bình nóng lạnh, bếp từ đôi, tủ lạnh 2 cánh, sofa tiếp khách nhỏ, máy giặt sấy chung trên sân thượng. Không gian yên tĩnh, an ninh đảm bảo, chỗ để xe rộng rãi có sạc xe điện.',
     3, 3, 2, N'Số 42 ngõ 89 đường Tây Tựu, Bắc Từ Liêm, Hà Nội',
     21.05920, 105.71980, 30.0, 3200000, 3200000, 3800, 28000, 120000, 50000, N'Xe điện sạc 50k/tháng', 2, 1, 1, 0, 1, 'DA_DUYET', NULL, 285, 39, 8, '2024-03-10', '2026-12-31', '2024-03-10', NULL),

    -- Tin 5: Ký túc xá Sleepbox cao cấp Hồ Tùng Mậu (gần TMU và xe bus tới HaUI)
    (5, N'Sleepbox cao cấp trọn gói điện nước máy lạnh 24/7 mặt ngõ Hồ Tùng Mậu', 
     N'Mô hình hộp ngủ riêng tư cao cấp (Sleepbox). Mỗi buồng ngủ có rèm chắn riêng tư, đệm cao su non, đèn đọc sách, bàn gấp, ổ cắm sạc, tủ để đồ có khóa riêng. Giá thuê ĐÃ BAO GỒM TRỌN GÓI: tiền điện, nước, điều hòa bật 24/24, máy giặt, máy sấy quần áo, wifi tốc độ cao. Dọn dẹp phòng sinh hoạt chung 3 lần/tuần.',
     2, 5, 7, N'Số 8 ngõ 20 đường Hồ Tùng Mậu, Mai Dịch, Cầu Giấy, Hà Nội',
     21.03850, 105.77620, 15.0, 1600000, 1000000, 0, 0, 0, 0, N'Đã bao gồm trọn gói mọi chi phí điện nước internet', 1, 1, 0, 0, 1, 'DA_DUYET', NULL, 890, 115, 34, '2024-03-12', '2026-12-31', '2024-03-12', NULL)
) AS Source ([MaTin], [TieuDe], [MoTa], [MaChutro], [MaLoaiPhong], [MaKhuVuc], [DiaChiChiTiet], [ViDo], [KinhDo], [DienTich], [GiaThue], [TienCoc], [GiaDien], [GiaNuoc], [PhiDichVu], [PhiGuiXe], [ChiPhiKhac], [SoNguoiToiDa], [GioGiacTuDo], [ChoNuoiThuCung], [ChungChu], [PhongTrong], [TrangThai], [LyDoTuChoi], [LuotXem], [LuotLuu], [LuotLienHe], [NgayDuyet], [NgayHetHan], [NgayTao], [NgayCapNhat])
ON Target.[MaTin] = Source.[MaTin]
WHEN NOT MATCHED THEN
    INSERT ([MaTin], [TieuDe], [MoTa], [MaChutro], [MaLoaiPhong], [MaKhuVuc], [DiaChiChiTiet], [ViDo], [KinhDo], [DienTich], [GiaThue], [TienCoc], [GiaDien], [GiaNuoc], [PhiDichVu], [PhiGuiXe], [ChiPhiKhac], [SoNguoiToiDa], [GioGiacTuDo], [ChoNuoiThuCung], [ChungChu], [PhongTrong], [TrangThai], [LyDoTuChoi], [LuotXem], [LuotLuu], [LuotLienHe], [NgayDuyet], [NgayHetHan], [NgayTao], [NgayCapNhat])
    VALUES (Source.[MaTin], Source.[TieuDe], Source.[MoTa], Source.[MaChutro], Source.[MaLoaiPhong], Source.[MaKhuVuc], Source.[DiaChiChiTiet], Source.[ViDo], Source.[KinhDo], Source.[DienTich], Source.[GiaThue], Source.[TienCoc], Source.[GiaDien], Source.[GiaNuoc], Source.[PhiDichVu], Source.[PhiGuiXe], Source.[ChiPhiKhac], Source.[SoNguoiToiDa], Source.[GioGiacTuDo], Source.[ChoNuoiThuCung], Source.[ChungChu], Source.[PhongTrong], Source.[TrangThai], Source.[LyDoTuChoi], Source.[LuotXem], Source.[LuotLuu], Source.[LuotLienHe], Source.[NgayDuyet], Source.[NgayHetHan], Source.[NgayTao], Source.[NgayCapNhat]);
SET IDENTITY_INSERT [dbo].[TINDANG] OFF;
GO

-- 10. GÁN TIỆN ÍCH CHO PHÒNG TRỌ
MERGE INTO [dbo].[TINDANG_TIENICH] AS Target
USING (VALUES 
    -- Tin 1: Điều hòa, Nóng lạnh, Kệ bếp, Chỗ để xe, Giờ tự do, Khóa vân tay, Wifi
    (1, 1), (1, 2), (1, 5), (1, 6), (1, 7), (1, 8), (1, 11),
    -- Tin 2: Điều hòa, Nóng lạnh, Máy giặt, Tủ lạnh, Kệ bếp, Để xe, Giờ tự do, Khóa vân tay, Ban công, Wifi, Thang máy
    (2, 1), (2, 2), (2, 3), (2, 4), (2, 5), (2, 6), (2, 7), (2, 8), (2, 10), (2, 11), (2, 12),
    -- Tin 3: Nóng lạnh, Kệ bếp, Để xe, Giờ tự do, Khóa vân tay, Wifi
    (3, 2), (3, 5), (3, 6), (3, 7), (3, 8), (3, 11),
    -- Tin 4: Điều hòa, Nóng lạnh, Tủ lạnh, Kệ bếp, Để xe, Giờ tự do, Ban công, Wifi
    (4, 1), (4, 2), (4, 4), (4, 5), (4, 6), (4, 7), (4, 10), (4, 11),
    -- Tin 5: Điều hòa, Nóng lạnh, Máy giặt, Giờ tự do, Khóa vân tay, Wifi
    (5, 1), (5, 2), (5, 3), (5, 7), (5, 8), (5, 11)
) AS Source ([MaTin], [MaTienIch])
ON Target.[MaTin] = Source.[MaTin] AND Target.[MaTienIch] = Source.[MaTienIch]
WHEN NOT MATCHED THEN
    INSERT ([MaTin], [MaTienIch]) VALUES (Source.[MaTin], Source.[MaTienIch]);
GO

-- 11. HÌNH ẢNH MẪU CHO PHÒNG TRỌ (Hình ảnh thật, rõ nét từ Unsplash)
SET IDENTITY_INSERT [dbo].[HINHANHTIN] ON;
MERGE INTO [dbo].[HINHANHTIN] AS Target
USING (VALUES 
    -- Tin 1
    (1, 1, 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800', 1, 1),
    (2, 1, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800', 0, 2),
    (3, 1, 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800', 0, 3),
    -- Tin 2
    (4, 2, 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800', 1, 1),
    (5, 2, 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800', 0, 2),
    (6, 2, 'https://images.unsplash.com/photo-1540518614846-7ede433c4550?w=800', 0, 3),
    -- Tin 3
    (7, 3, 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800', 1, 1),
    (8, 3, 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?w=800', 0, 2),
    -- Tin 4
    (9, 4, 'https://images.unsplash.com/photo-1554995207-c18c203602cb?w=800', 1, 1),
    (10, 4, 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800', 0, 2),
    -- Tin 5
    (11, 5, 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800', 1, 1),
    (12, 5, 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=800', 0, 2)
) AS Source ([MaHinhAnh], [MaTin], [DuongDan], [LaAnhChinh], [ThuTu])
ON Target.[MaHinhAnh] = Source.[MaHinhAnh]
WHEN NOT MATCHED THEN
    INSERT ([MaHinhAnh], [MaTin], [DuongDan], [LaAnhChinh], [ThuTu])
    VALUES (Source.[MaHinhAnh], Source.[MaTin], Source.[DuongDan], Source.[LaAnhChinh], Source.[ThuTu]);
SET IDENTITY_INSERT [dbo].[HINHANHTIN] OFF;
GO

-- 12. HỒ SƠ Ở GHÉP MẪU CỦA SINH VIÊN HAUI
SET IDENTITY_INSERT [dbo].[HOSOOGHEP] ON;
MERGE INTO [dbo].[HOSOOGHEP] AS Target
USING (VALUES 
    -- Minh: Sinh viên CNTT HaUI, sạch sẽ, tìm bạn ở gần Nhổn / Kiều Mai
    (1, 4, N'Phường Minh Khai (Nhổn) hoặc Phúc Diễn', 2000000, '2024-04-01', 
     N'Chào mọi người! Mình là Minh, sinh viên K17 khoa CNTT HaUI. Tính tình hòa đồng, gọn gàng, ít khi nấu ăn nhiều dầu mỡ. Thường thức khuya code nhưng đeo tai nghe giữ trật tự. Muốn tìm 1 bạn nam ở ghép chia sẻ tiền phòng, tôn trọng không gian riêng tư.',
     '00:30 - 07:30', 'THINH_THOANG', 5, 0, 0, 0, 1, 1, '2024-03-01', NULL),

    -- Trang: Sinh viên Kế toán HaUI, thích nấu ăn, tìm bạn nữ
    (2, 5, N'Quanh cổng trường HaUI Cơ sở 1', 1800000, '2024-04-15', 
     N'Mình là Trang, sinh viên năm 2 HaUI. Mình thích tự nấu ăn cho tiết kiệm và đảm bảo vệ sinh. Thói quen ngủ sớm dậy sớm, phòng ốc luôn quét dọn ngăn nắp. Cần tìm bạn nữ cùng trường thuê phòng 2 người, không dẫn bạn khác giới về phòng.',
     '23:00 - 06:30', 'THUONG_XUYEN', 5, 0, 0, 0, 1, 1, '2024-03-05', NULL),

    -- Tuấn Anh: Sinh viên TMU, tính vui vẻ, linh hoạt
    (3, 6, N'Mai Dịch, Cầu Diễn hoặc Hồ Tùng Mậu', 2500000, '2024-04-10', 
     N'Tuấn Anh sinh viên năm 3 ĐH Thương mại. Thích thể thao, đá bóng cuối tuần. Không hút thuốc lá, có xe máy đi lại. Tìm bạn nam tính tình sòng phẳng tiền nong, ngủ nghỉ đúng giờ.',
     '23:30 - 07:00', 'THINH_THOANG', 4, 0, 0, 1, 1, 1, '2024-03-08', NULL)
) AS Source ([MaHoSo], [MaNguoiDung], [KhuVucMongMuon], [NganSachToiDa], [NgayChuyenDen], [GioiThieu], [GioNgu], [ThoiQuenNauAn], [MucDoGonGang], [HutThuoc], [NuoiThuCung], [TiepKhach], [ChiaSeThongTin], [TrangThaiHoatDong], [NgayTao], [NgayCapNhat])
ON Target.[MaHoSo] = Source.[MaHoSo]
WHEN NOT MATCHED THEN
    INSERT ([MaHoSo], [MaNguoiDung], [KhuVucMongMuon], [NganSachToiDa], [NgayChuyenDen], [GioiThieu], [GioNgu], [ThoiQuenNauAn], [MucDoGonGang], [HutThuoc], [NuoiThuCung], [TiepKhach], [ChiaSeThongTin], [TrangThaiHoatDong], [NgayTao], [NgayCapNhat])
    VALUES (Source.[MaHoSo], Source.[MaNguoiDung], Source.[KhuVucMongMuon], Source.[NganSachToiDa], Source.[NgayChuyenDen], Source.[GioiThieu], Source.[GioNgu], Source.[ThoiQuenNauAn], Source.[MucDoGonGang], Source.[HutThuoc], Source.[NuoiThuCung], Source.[TiepKhach], Source.[ChiaSeThongTin], Source.[TrangThaiHoatDong], Source.[NgayTao], Source.[NgayCapNhat]);
SET IDENTITY_INSERT [dbo].[HOSOOGHEP] OFF;
GO

-- 13. KHO TRI THỨC AI (Hỗ trợ chatbot Gemini trả lời chính xác, tránh bịa đặt)
SET IDENTITY_INSERT [dbo].[KHOTRITHUC] ON;
MERGE INTO [dbo].[KHOTRITHUC] AS Target
USING (VALUES 
    (1, N'Cảnh báo lừa đảo đặt cọc', N'Các dấu hiệu nhận biết lừa đảo cọc phòng trọ sinh viên', 
     N'1. Yêu cầu chuyển khoản giữ phòng ngay lập tức khi chưa cho xem phòng trực tiếp hoặc chỉ cho xem video clip.\n2. Giá phòng rẻ bất thường (ví dụ: Studio đầy đủ tiện nghi tại Cầu Diễn chỉ 1 triệu đồng).\n3. Lấy lý do đang ở xa, có nhiều người muốn cọc nên giục chuyển tiền gấp.\n4. SafeStay khuyến cáo: Tuyệt đối không cọc tiền trước khi xem phòng tận mắt và đối chiếu giấy tờ pháp lý của chủ trọ.', 
     N'lừa đảo, đặt cọc, cọc tiền, cảnh giác, an toàn', 1, GETDATE()),
    (2, N'Kinh nghiệm thuê phòng quanh HaUI', N'Cách tính chi phí sinh hoạt hàng tháng thực tế', 
     N'Tổng chi phí thuê phòng thực tế = Giá thuê phòng + (Số số điện x Giá điện) + (Số m3 nước x Giá nước) + Phí dịch vụ (vệ sinh, thang máy, wifi) + Phí gửi xe.\n- Mức tiêu thụ điện trung bình cho 2 sinh viên (có điều hòa, tủ lạnh, nóng lạnh): khoảng 120 - 180 kWh/tháng (~450.000đ - 700.000đ).\n- Nước sinh hoạt: khoảng 2 - 3 m3/người/tháng (~60.000đ - 90.000đ/người).', 
     N'chi phí, tiền điện, tiền nước, giá phòng, ngân sách, sinh hoạt phí', 1, GETDATE()),
    (3, N'Cảnh báo tuyến đường ngập lụt', N'Tuyến đường đi học an toàn mùa mưa bão khu vực HaUI', 
     N'- Đoạn nút giao Nhổn (trước cổng trường HaUI) thường ứ đọng nước mép phải đường khi mưa to trên 30 phút.\n- Đường Văn Tiến Dũng giao QL32 là điểm ngập sâu nhất khu vực, nên tránh rẽ vào khi trời mưa to.\n- Tuyến đường thay thế từ phía Phú Diễn: Đi theo trục đường Cầu Diễn làn trên cao hoặc các ngõ liên thông trong làng ít bị ngập hơn.', 
     N'ngập, đường ngập, mưa bão, tuyến đường, đi lại, an toàn', 1, GETDATE())
) AS Source ([MaTriThuc], [ChuDe], [TieuDe], [NoiDung], [TuKhoa], [KichHoat], [NgayTao])
ON Target.[MaTriThuc] = Source.[MaTriThuc]
WHEN NOT MATCHED THEN
    INSERT ([MaTriThuc], [ChuDe], [TieuDe], [NoiDung], [TuKhoa], [KichHoat], [NgayTao])
    VALUES (Source.[MaTriThuc], Source.[ChuDe], Source.[TieuDe], Source.[NoiDung], Source.[TuKhoa], Source.[KichHoat], Source.[NgayTao]);
SET IDENTITY_INSERT [dbo].[KHOTRITHUC] OFF;
GO

-- 14. PHẢN ÁNH CỘNG ĐỒNG MẪU (Bao gồm phản ánh thông thường và phản ánh ẩn danh)
SET IDENTITY_INSERT [dbo].[PHANANHCONGDONG] ON;
MERGE INTO [dbo].[PHANANHCONGDONG] AS Target
USING (VALUES 
    (1, N'Cảnh báo điểm ngập đoạn ngã tư Nhổn sau cơn mưa chiều nay', 
     N'Mưa to lúc 16h chiều nay khiến đoạn ga Metro Nhổn trước cổng HaUI ngập khoảng 20cm, một số xe máy đi sát vỉa hè bị chết máy. Mọi người đi học về nên đi vào giữa làn xe bus nhé.', 
     'DUONG_NGAP', 4, N'Hoàng Đức Minh (HaUI)', 21.05420, 105.73350, N'Ga Nhổn, Cầu Diễn', 0, NULL, 'DA_DUYET', 'CAO', 15, GETDATE()),

    (2, N'Chủ trọ tại ngách 132 Cầu Diễn rất nhiệt tình hỗ trợ sinh viên', 
     N'Mình thuê trọ của bác An ở đây hơn 1 năm rồi, bác rất hiền và tạo điều kiện cho sinh viên, bóng đèn hỏng báo là bác thay ngay trong ngày. Chia sẻ cho các bạn tân sinh viên an tâm.', 
     'KINH_NGHIEM', 5, N'Nguyễn Thu Trang', 21.05180, 105.73850, N'Nguyên Xá, Minh Khai', 0, NULL, 'DA_DUYET', 'CAO', 8, GETDATE()),

    (3, N'Báo cáo ẩn danh: Có đối tượng khả nghi nhận cọc phòng ảo ngõ 32 Phúc Diễn', 
     N'Có người đăng tin cho thuê căn hộ 1 triệu ngõ 32 Phúc Diễn trên nhóm Facebook nhưng bắt chuyển cọc trước 500k qua số tài khoản lạ, mình đến tận nơi thì địa chỉ đó là nhà dân không cho thuê. Cảnh báo các bạn cẩn thận!', 
     'LUA_DAO_COC', NULL, N'Thành viên ẩn danh', 21.04750, 105.74900, N'Ngõ 32 Phúc Diễn', 1, DATEADD(hour, 48, GETDATE()), 'DA_DUYET', 'TRUNG_BINH', 24, GETDATE())
) AS Source ([MaPhanAnh], [TieuDe], [NoiDung], [LoaiPhanAnh], [MaNguoiDung], [TenNguoiGui], [ViDo], [KinhDo], [DiaChi], [LaAnDanh], [HetHanLuc], [TrangThai], [DoTinCay], [SoXacNhan], [NgayTao])
ON Target.[MaPhanAnh] = Source.[MaPhanAnh]
WHEN NOT MATCHED THEN
    INSERT ([MaPhanAnh], [TieuDe], [NoiDung], [LoaiPhanAnh], [MaNguoiDung], [TenNguoiGui], [ViDo], [KinhDo], [DiaChi], [LaAnDanh], [HetHanLuc], [TrangThai], [DoTinCay], [SoXacNhan], [NgayTao])
    VALUES (Source.[MaPhanAnh], Source.[TieuDe], Source.[NoiDung], Source.[LoaiPhanAnh], Source.[MaNguoiDung], Source.[TenNguoiGui], Source.[ViDo], Source.[KinhDo], Source.[DiaChi], Source.[LaAnDanh], Source.[HetHanLuc], Source.[TrangThai], Source.[DoTinCay], Source.[SoXacNhan], Source.[NgayTao]);
SET IDENTITY_INSERT [dbo].[PHANANHCONGDONG] OFF;
GO
