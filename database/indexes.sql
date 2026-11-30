-- =====================================================================
-- SAFESTAY SYSTEM - PERFORMANCE INDEXES DEFINITION
-- Description: Indexes for speeding up room search, geo-distance calculations,
--              booking schedules, roommate matching, and community flood points.
-- RDBMS: Microsoft SQL Server 2022
-- =====================================================================

USE [SafeStay];
GO

-- 1. Index tối ưu tìm kiếm phòng trọ theo trạng thái và bộ lọc giá/khu vực
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_TINDANG_TimKiem' AND object_id = OBJECT_ID('dbo.TINDANG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_TINDANG_TimKiem] 
    ON [dbo].[TINDANG] ([TrangThai], [PhongTrong], [GiaThue], [MaKhuVuc])
    INCLUDE ([TieuDe], [DienTich], [ViDo], [KinhDo], [LuotXem], [NgayTao]);
    PRINT N'>> Created index IX_TINDANG_TimKiem';
END
GO

-- 2. Index tối ưu định vị tọa độ phòng trọ (phục vụ tính khoảng cách theo HaUI và các trường ĐH)
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_TINDANG_ToaDo' AND object_id = OBJECT_ID('dbo.TINDANG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_TINDANG_ToaDo] 
    ON [dbo].[TINDANG] ([ViDo], [KinhDo])
    WHERE [TrangThai] = 'DA_DUYET' AND [PhongTrong] = 1;
    PRINT N'>> Created index IX_TINDANG_ToaDo';
END
GO

-- 3. Index tối ưu quản lý tin của chủ trọ
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_TINDANG_ChuTro' AND object_id = OBJECT_ID('dbo.TINDANG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_TINDANG_ChuTro] 
    ON [dbo].[TINDANG] ([MaChutro], [TrangThai], [NgayTao] DESC);
    PRINT N'>> Created index IX_TINDANG_ChuTro';
END
GO

-- 4. Index tối ưu lịch hẹn xem phòng
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_LICHXEMPHONG_NguoiDung' AND object_id = OBJECT_ID('dbo.LICHXEMPHONG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_LICHXEMPHONG_NguoiDung] 
    ON [dbo].[LICHXEMPHONG] ([MaNguoiThue], [MaChutro], [NgayXem], [TrangThai]);
    PRINT N'>> Created index IX_LICHXEMPHONG_NguoiDung';
END
GO

-- 5. Index chống đặt lịch trùng lặp cùng người, cùng phòng khi đang chờ xử lý
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_LICHXEMPHONG_TrungLap' AND object_id = OBJECT_ID('dbo.LICHXEMPHONG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_LICHXEMPHONG_TrungLap]
    ON [dbo].[LICHXEMPHONG] ([MaTin], [MaNguoiThue], [NgayXem])
    WHERE [TrangThai] IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN');
    PRINT N'>> Created index IX_LICHXEMPHONG_TrungLap';
END
GO

-- 6. Index tối ưu thuật toán tìm người ở ghép
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_HOSOOGHEP_Matching' AND object_id = OBJECT_ID('dbo.HOSOOGHEP'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_HOSOOGHEP_Matching]
    ON [dbo].[HOSOOGHEP] ([TrangThaiHoatDong], [NganSachToiDa], [HutThuoc], [NuoiThuCung])
    INCLUDE ([MaNguoiDung], [KhuVucMongMuon], [MucDoGonGang]);
    PRINT N'>> Created index IX_HOSOOGHEP_Matching';
END
GO

-- 7. Index tối ưu cảnh báo ngập lụt & phản ánh cộng đồng 48h
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_PHANANHCONGDONG_48h' AND object_id = OBJECT_ID('dbo.PHANANHCONGDONG'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_PHANANHCONGDONG_48h] 
    ON [dbo].[PHANANHCONGDONG] ([TrangThai], [HetHanLuc], [LoaiPhanAnh])
    INCLUDE ([TieuDe], [ViDo], [KinhDo], [DoTinCay], [NgayTao]);
    PRINT N'>> Created index IX_PHANANHCONGDONG_48h';
END
GO

-- 8. Index tối ưu các điểm ngập chính thức
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_KHUYENVUNGNGAP_ToaDo' AND object_id = OBJECT_ID('dbo.KHUYENVUNGNGAP'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_KHUYENVUNGNGAP_ToaDo] 
    ON [dbo].[KHUYENVUNGNGAP] ([KichHoat], [MucDoNgap])
    INCLUDE ([ViDo], [KinhDo], [TenDiemNgap], [DoanDuong]);
    PRINT N'>> Created index IX_KHUYENVUNGNGAP_ToaDo';
END
GO

-- 9. Index tối ưu tra cứu tin nhắn & phiên chat AI
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_TINNHANCHATBOT_Phien' AND object_id = OBJECT_ID('dbo.TINNHANCHATBOT'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_TINNHANCHATBOT_Phien] 
    ON [dbo].[TINNHANCHATBOT] ([MaPhien], [NgayTao] ASC);
    PRINT N'>> Created index IX_TINNHANCHATBOT_Phien';
END
GO
