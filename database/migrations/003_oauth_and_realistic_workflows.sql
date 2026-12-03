-- =====================================================================
-- SafeStay Migration 003: Multi-Method Auth (Account/Phone/Google/Facebook)
-- & Realistic Production Copy Cleanup (Idempotent, Non-Destructive)
-- =====================================================================

-- 1. NGUOIDUNG: Add TenDangNhap, GoogleId, FacebookId, PhuongThucDangNhap
IF COL_LENGTH('dbo.NGUOIDUNG', 'TenDangNhap') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [TenDangNhap] VARCHAR(60) NULL;
    PRINT N'>> Added NGUOIDUNG.TenDangNhap';
END
GO

IF COL_LENGTH('dbo.NGUOIDUNG', 'GoogleId') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [GoogleId] VARCHAR(128) NULL;
    PRINT N'>> Added NGUOIDUNG.GoogleId';
END
GO

IF COL_LENGTH('dbo.NGUOIDUNG', 'FacebookId') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [FacebookId] VARCHAR(128) NULL;
    PRINT N'>> Added NGUOIDUNG.FacebookId';
END
GO

IF COL_LENGTH('dbo.NGUOIDUNG', 'PhuongThucDangNhap') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [PhuongThucDangNhap] VARCHAR(30) NOT NULL
        CONSTRAINT [DF_NGUOIDUNG_PhuongThuc] DEFAULT 'TAI_KHOAN';
    PRINT N'>> Added NGUOIDUNG.PhuongThucDangNhap';
END
GO

-- Filtered unique indexes so non-null TenDangNhap, GoogleId, FacebookId are strictly unique
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_NGUOIDUNG_TenDangNhap' AND object_id = OBJECT_ID('dbo.NGUOIDUNG'))
BEGIN
    CREATE UNIQUE INDEX [UX_NGUOIDUNG_TenDangNhap]
        ON [dbo].[NGUOIDUNG]([TenDangNhap])
        WHERE [TenDangNhap] IS NOT NULL;
    PRINT N'>> Created UX_NGUOIDUNG_TenDangNhap';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_NGUOIDUNG_GoogleId' AND object_id = OBJECT_ID('dbo.NGUOIDUNG'))
BEGIN
    CREATE UNIQUE INDEX [UX_NGUOIDUNG_GoogleId]
        ON [dbo].[NGUOIDUNG]([GoogleId])
        WHERE [GoogleId] IS NOT NULL;
    PRINT N'>> Created UX_NGUOIDUNG_GoogleId';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_NGUOIDUNG_FacebookId' AND object_id = OBJECT_ID('dbo.NGUOIDUNG'))
BEGIN
    CREATE UNIQUE INDEX [UX_NGUOIDUNG_FacebookId]
        ON [dbo].[NGUOIDUNG]([FacebookId])
        WHERE [FacebookId] IS NOT NULL;
    PRINT N'>> Created UX_NGUOIDUNG_FacebookId';
END
GO

-- 2. Backfill natural TenDangNhap & clean natural Vietnamese names on core accounts (non-destructive)
UPDATE [dbo].[NGUOIDUNG]
SET [HoTen] = N'Nguyễn Minh Hà'
WHERE [Email] = 'admin@safestay.vn' AND [HoTen] LIKE N'%Quản Trị%';

UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'admin' WHERE [Email] = 'admin@safestay.vn' AND [TenDangNhap] IS NULL;
UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'nguyenvanan' WHERE [Email] = 'landlord.an@safestay.vn' AND [TenDangNhap] IS NULL;
UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'tranthibinh' WHERE [Email] = 'landlord.binh@safestay.vn' AND [TenDangNhap] IS NULL;
UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'hoangducminh' WHERE [Email] = 'sinhvien.minh@safestay.vn' AND [TenDangNhap] IS NULL;
UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'nguyenthutrang' WHERE [Email] = 'sinhvien.trang@safestay.vn' AND [TenDangNhap] IS NULL;
UPDATE [dbo].[NGUOIDUNG] SET [TenDangNhap] = 'letuananh' WHERE [Email] = 'sinhvien.anh@safestay.vn' AND [TenDangNhap] IS NULL;
GO

-- 3. Clean unnatural wording in CHUONGTRINHUUDAI & KHUYENVUNGNGAP if present
UPDATE [dbo].[CHUONGTRINHUUDAI]
SET [KyApDung] = N'Tiền thuê tháng đầu tiên'
WHERE [KyApDung] = N'Tháng thuê đầy đủ đầu tiên';

UPDATE [dbo].[KHUYENVUNGNGAP]
SET [NguonDuLieu] = N'Phản ánh cư dân & khảo sát thực tế quanh Nhổn'
WHERE [NguonDuLieu] LIKE N'%SafeStay%';
GO
