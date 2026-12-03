-- =====================================================================
-- SAFESTAY MIGRATION 002: V2 PRODUCTION & FIRST-MONTH VOUCHER UPGRADE
-- Idempotent, non-destructive forward migration for Microsoft SQL Server
-- Preserves all existing IDs, accounts, password hashes, listings & logs
-- =====================================================================

USE [SafeStay];
GO

-- ---------------------------------------------------------------------
-- 1. NGUOIDUNG: Brute-force lockout (NFR07) & role/permission version
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.NGUOIDUNG', 'SoLanDangNhapSai') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [SoLanDangNhapSai] INT NOT NULL CONSTRAINT [DF_NGUOIDUNG_LoginFail] DEFAULT 0;
    PRINT N'>> Added NGUOIDUNG.SoLanDangNhapSai';
END
GO

IF COL_LENGTH('dbo.NGUOIDUNG', 'KhoaDangNhapDen') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [KhoaDangNhapDen] DATETIME2 NULL;
    PRINT N'>> Added NGUOIDUNG.KhoaDangNhapDen';
END
GO

IF COL_LENGTH('dbo.NGUOIDUNG', 'PhienBanQuyen') IS NULL
BEGIN
    ALTER TABLE [dbo].[NGUOIDUNG] ADD [PhienBanQuyen] INT NOT NULL CONSTRAINT [DF_NGUOIDUNG_RoleVer] DEFAULT 1;
    PRINT N'>> Added NGUOIDUNG.PhienBanQuyen';
END
GO

-- ---------------------------------------------------------------------
-- 2. MAOTP: Hashed OTP storage, lockout & resend cooldown
-- ---------------------------------------------------------------------
IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID('dbo.MAOTP') AND name = 'MaOTP' AND max_length < 128
)
BEGIN
    ALTER TABLE [dbo].[MAOTP] ALTER COLUMN [MaOTP] VARCHAR(128) NOT NULL;
    PRINT N'>> Widened MAOTP.MaOTP to VARCHAR(128) for hashed OTP';
END
GO

IF COL_LENGTH('dbo.MAOTP', 'MaNguoiDung') IS NULL
BEGIN
    ALTER TABLE [dbo].[MAOTP] ADD [MaNguoiDung] INT NULL;
    PRINT N'>> Added MAOTP.MaNguoiDung';
END
GO

IF COL_LENGTH('dbo.MAOTP', 'KhoaDenLuc') IS NULL
BEGIN
    ALTER TABLE [dbo].[MAOTP] ADD [KhoaDenLuc] DATETIME2 NULL;
    PRINT N'>> Added MAOTP.KhoaDenLuc';
END
GO

IF COL_LENGTH('dbo.MAOTP', 'GuiLaiLuc') IS NULL
BEGIN
    ALTER TABLE [dbo].[MAOTP] ADD [GuiLaiLuc] DATETIME2 NULL;
    PRINT N'>> Added MAOTP.GuiLaiLuc';
END
GO

-- ---------------------------------------------------------------------
-- 3. YEUCAUXACMINH: Support "Dang phong cho thue" landlord upgrade flow
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.YEUCAUXACMINH', 'GhiChu') IS NULL
BEGIN
    ALTER TABLE [dbo].[YEUCAUXACMINH] ADD [GhiChu] NVARCHAR(500) NULL;
    PRINT N'>> Added YEUCAUXACMINH.GhiChu';
END
GO

IF COL_LENGTH('dbo.YEUCAUXACMINH', 'SoCCCD') IS NULL
BEGIN
    ALTER TABLE [dbo].[YEUCAUXACMINH] ADD [SoCCCD] VARCHAR(20) NULL;
    PRINT N'>> Added YEUCAUXACMINH.SoCCCD';
END
GO

IF COL_LENGTH('dbo.YEUCAUXACMINH', 'DiaChiNhaTro') IS NULL
BEGIN
    ALTER TABLE [dbo].[YEUCAUXACMINH] ADD [DiaChiNhaTro] NVARCHAR(300) NULL;
    PRINT N'>> Added YEUCAUXACMINH.DiaChiNhaTro';
END
GO

IF COL_LENGTH('dbo.YEUCAUXACMINH', 'SoDienThoaiLienHe') IS NULL
BEGIN
    ALTER TABLE [dbo].[YEUCAUXACMINH] ADD [SoDienThoaiLienHe] VARCHAR(20) NULL;
    PRINT N'>> Added YEUCAUXACMINH.SoDienThoaiLienHe';
END
GO

-- ---------------------------------------------------------------------
-- 4. TINDANG: Explicit fee units, nullable utility prices, PCCC notes
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.TINDANG', 'DonViDien') IS NULL
BEGIN
    ALTER TABLE [dbo].[TINDANG] ADD [DonViDien] VARCHAR(20) NULL;
    PRINT N'>> Added TINDANG.DonViDien';
END
GO

IF COL_LENGTH('dbo.TINDANG', 'DonViNuoc') IS NULL
BEGIN
    ALTER TABLE [dbo].[TINDANG] ADD [DonViNuoc] VARCHAR(20) NULL;
    PRINT N'>> Added TINDANG.DonViNuoc';
END
GO

IF COL_LENGTH('dbo.TINDANG', 'DonViPhiDichVu') IS NULL
BEGIN
    ALTER TABLE [dbo].[TINDANG] ADD [DonViPhiDichVu] VARCHAR(20) NULL;
    PRINT N'>> Added TINDANG.DonViPhiDichVu';
END
GO

IF COL_LENGTH('dbo.TINDANG', 'DonViGuiXe') IS NULL
BEGIN
    ALTER TABLE [dbo].[TINDANG] ADD [DonViGuiXe] VARCHAR(20) NULL;
    PRINT N'>> Added TINDANG.DonViGuiXe';
END
GO

IF COL_LENGTH('dbo.TINDANG', 'ThongTinPCCC') IS NULL
BEGIN
    ALTER TABLE [dbo].[TINDANG] ADD [ThongTinPCCC] NVARCHAR(300) NULL;
    PRINT N'>> Added TINDANG.ThongTinPCCC';
END
GO

-- Allow VI_PHAM in TINDANG.TrangThai alongside existing BI_TU_CHOI
DECLARE @ckTin NVARCHAR(200);
SELECT @ckTin = cc.name
FROM sys.check_constraints cc
JOIN sys.columns c ON cc.parent_object_id = c.object_id AND cc.parent_column_id = c.column_id
WHERE cc.parent_object_id = OBJECT_ID('dbo.TINDANG') AND c.name = 'TrangThai';

IF @ckTin IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE object_id = OBJECT_ID('dbo.' + @ckTin) AND definition LIKE '%VI_PHAM%'
)
BEGIN
    EXEC(N'ALTER TABLE [dbo].[TINDANG] DROP CONSTRAINT [' + @ckTin + N']');
    ALTER TABLE [dbo].[TINDANG]
        ADD CONSTRAINT [CK_TINDANG_TrangThai_V2]
        CHECK ([TrangThai] IN ('NHAP', 'CHO_DUYET', 'DA_DUYET', 'BI_TU_CHOI', 'TAM_AN', 'HET_HAN', 'DA_CHO_THUE', 'VI_PHAM'));
    PRINT N'>> Updated TINDANG.TrangThai constraint to include VI_PHAM';
END
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'ViDo' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [ViDo] FLOAT NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'KinhDo' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [KinhDo] FLOAT NULL;
GO

IF COL_LENGTH('dbo.CUOCTROCHUYEN', 'MaTinLienQuan') IS NULL
BEGIN
    ALTER TABLE [dbo].[CUOCTROCHUYEN] ADD [MaTinLienQuan] INT NULL;
    PRINT N'>> Added CUOCTROCHUYEN.MaTinLienQuan';
END
GO

IF COL_LENGTH('dbo.DANHGIA', 'DaXacThucThue') IS NULL
BEGIN
    ALTER TABLE [dbo].[DANHGIA] ADD [DaXacThucThue] BIT NOT NULL CONSTRAINT [DF_DANHGIA_DaXacThucThue] DEFAULT 0;
    PRINT N'>> Added DANHGIA.DaXacThucThue';
END
GO

-- Make GiaDien, GiaNuoc, PhiDichVu, PhiGuiXe nullable so missing fees are never silently 0
DECLARE @sqlDrop NVARCHAR(MAX) = N'';
SELECT @sqlDrop = @sqlDrop + N'ALTER TABLE [dbo].[TINDANG] DROP CONSTRAINT [' + dc.name + N']; '
FROM sys.default_constraints dc
JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
WHERE dc.parent_object_id = OBJECT_ID('dbo.TINDANG')
  AND c.name IN ('GiaDien', 'GiaNuoc', 'PhiDichVu', 'PhiGuiXe');
IF LEN(@sqlDrop) > 0 EXEC sp_executesql @sqlDrop;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'GiaDien' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [GiaDien] DECIMAL(12,2) NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'GiaNuoc' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [GiaNuoc] DECIMAL(12,2) NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'PhiDichVu' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [PhiDichVu] DECIMAL(12,2) NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.TINDANG') AND name = 'PhiGuiXe' AND is_nullable = 0)
    ALTER TABLE [dbo].[TINDANG] ALTER COLUMN [PhiGuiXe] DECIMAL(12,2) NULL;
GO

-- Backfill fee units for known seeded rooms (IDs 1..5); mark any other legacy rows CHUA_RO
UPDATE [dbo].[TINDANG]
SET
    [DonViDien] = CASE WHEN [MaTin] = 5 THEN 'MIEN_PHI' ELSE 'THEO_KWH' END,
    [DonViNuoc] = CASE WHEN [MaTin] = 5 THEN 'MIEN_PHI' ELSE 'THEO_M3' END,
    [DonViPhiDichVu] = CASE
        WHEN [MaTin] = 5 THEN 'MIEN_PHI'
        WHEN [MaTin] = 2 THEN 'THEO_NGUOI'
        ELSE 'THEO_PHONG'
    END,
    [DonViGuiXe] = CASE
        WHEN [MaTin] IN (1, 3, 5) OR [PhiGuiXe] = 0 THEN 'MIEN_PHI'
        ELSE 'THEO_XE'
    END
WHERE [MaTin] IN (1, 2, 3, 4, 5) AND [DonViDien] IS NULL;

UPDATE [dbo].[TINDANG]
SET
    [DonViDien] = COALESCE([DonViDien], 'CHUA_RO'),
    [DonViNuoc] = COALESCE([DonViNuoc], 'CHUA_RO'),
    [DonViPhiDichVu] = COALESCE([DonViPhiDichVu], 'CHUA_RO'),
    [DonViGuiXe] = COALESCE([DonViGuiXe], 'CHUA_RO')
WHERE [DonViDien] IS NULL OR [DonViNuoc] IS NULL OR [DonViPhiDichVu] IS NULL OR [DonViGuiXe] IS NULL;
GO

-- ---------------------------------------------------------------------
-- 5. LICHXEMPHONG: UTC timestamp, propose-new-time & clear transitions
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.LICHXEMPHONG', 'ThoiGianXemUTC') IS NULL
BEGIN
    ALTER TABLE [dbo].[LICHXEMPHONG] ADD [ThoiGianXemUTC] DATETIME2 NULL;
    PRINT N'>> Added LICHXEMPHONG.ThoiGianXemUTC';
END
GO

IF COL_LENGTH('dbo.LICHXEMPHONG', 'NgayDeXuatMoi') IS NULL
BEGIN
    ALTER TABLE [dbo].[LICHXEMPHONG] ADD [NgayDeXuatMoi] DATE NULL;
    PRINT N'>> Added LICHXEMPHONG.NgayDeXuatMoi';
END
GO

IF COL_LENGTH('dbo.LICHXEMPHONG', 'GioDeXuatMoi') IS NULL
BEGIN
    ALTER TABLE [dbo].[LICHXEMPHONG] ADD [GioDeXuatMoi] TIME NULL;
    PRINT N'>> Added LICHXEMPHONG.GioDeXuatMoi';
END
GO

IF COL_LENGTH('dbo.LICHXEMPHONG', 'NguoiDeXuat') IS NULL
BEGIN
    ALTER TABLE [dbo].[LICHXEMPHONG] ADD [NguoiDeXuat] VARCHAR(20) NULL;
    PRINT N'>> Added LICHXEMPHONG.NguoiDeXuat';
END
GO

-- Ensure LICHXEMPHONG.TrangThai allows DE_XUAT_GIO_KHAC
DECLARE @ckLich NVARCHAR(200);
SELECT @ckLich = cc.name
FROM sys.check_constraints cc
JOIN sys.columns c ON cc.parent_object_id = c.object_id AND cc.parent_column_id = c.column_id
WHERE cc.parent_object_id = OBJECT_ID('dbo.LICHXEMPHONG') AND c.name = 'TrangThai';

IF @ckLich IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE object_id = OBJECT_ID('dbo.' + @ckLich) AND definition LIKE '%DE_XUAT_GIO_KHAC%'
)
BEGIN
    EXEC(N'ALTER TABLE [dbo].[LICHXEMPHONG] DROP CONSTRAINT [' + @ckLich + N']');
    ALTER TABLE [dbo].[LICHXEMPHONG]
        ADD CONSTRAINT [CK_LICHXEMPHONG_TrangThai_V2]
        CHECK ([TrangThai] IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'TU_CHOI', 'DE_XUAT_GIO_KHAC', 'DA_HUY', 'DA_HOAN_THANH'));
    PRINT N'>> Updated LICHXEMPHONG.TrangThai check constraint';
END
GO

-- ---------------------------------------------------------------------
-- 6. DANHGIA: Proof type ("DA_XEM_PHONG" vs "DA_THUE")
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.DANHGIA', 'LoaiBangChung') IS NULL
BEGIN
    ALTER TABLE [dbo].[DANHGIA] ADD [LoaiBangChung] VARCHAR(20) NULL;
    PRINT N'>> Added DANHGIA.LoaiBangChung';
END
GO

IF COL_LENGTH('dbo.DANHGIA', 'MaLich') IS NULL
BEGIN
    ALTER TABLE [dbo].[DANHGIA] ADD [MaLich] INT NULL;
    PRINT N'>> Added DANHGIA.MaLich';
END
GO

IF COL_LENGTH('dbo.DANHGIA', 'MaYeuCauUuDai') IS NULL
BEGIN
    ALTER TABLE [dbo].[DANHGIA] ADD [MaYeuCauUuDai] INT NULL;
    PRINT N'>> Added DANHGIA.MaYeuCauUuDai';
END
GO

-- ---------------------------------------------------------------------
-- 7. CHATBOT SESSION OWNERSHIP, DAILY QUOTA & IDEMPOTENCY
-- ---------------------------------------------------------------------
IF COL_LENGTH('dbo.PHIENCHATBOT', 'MaKhach') IS NULL
BEGIN
    ALTER TABLE [dbo].[PHIENCHATBOT] ADD [MaKhach] VARCHAR(128) NULL;
    PRINT N'>> Added PHIENCHATBOT.MaKhach';
END
GO

IF COL_LENGTH('dbo.PHIENCHATBOT', 'DaXoa') IS NULL
BEGIN
    ALTER TABLE [dbo].[PHIENCHATBOT] ADD [DaXoa] BIT NOT NULL CONSTRAINT [DF_PHIENCHATBOT_DaXoa] DEFAULT 0;
    PRINT N'>> Added PHIENCHATBOT.DaXoa';
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'HANMUCCHAT')
BEGIN
    CREATE TABLE [dbo].[HANMUCCHAT] (
        [KhoaChuSoHuu] VARCHAR(128) NOT NULL,
        [NgayVN] DATE NOT NULL,
        [SoLuot] INT NOT NULL DEFAULT 0,
        [CapNhatLuc] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_HANMUCCHAT] PRIMARY KEY ([KhoaChuSoHuu], [NgayVN])
    );
    PRINT N'>> Created table HANMUCCHAT';
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'CHATBOT_IDEMPOTENCY')
BEGIN
    CREATE TABLE [dbo].[CHATBOT_IDEMPOTENCY] (
        [KhoaChuSoHuu] VARCHAR(128) NOT NULL,
        [RequestId] VARCHAR(100) NOT NULL,
        [ResponseJSON] NVARCHAR(MAX) NULL,
        [NgayTao] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_CHATBOT_IDEMPOTENCY] PRIMARY KEY ([KhoaChuSoHuu], [RequestId])
    );
    PRINT N'>> Created table CHATBOT_IDEMPOTENCY';
END
GO

-- ---------------------------------------------------------------------
-- 8. FIRST-MONTH RENT VOUCHER TABLES (SECTION 5)
-- ---------------------------------------------------------------------
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'CHUONGTRINHUUDAI')
BEGIN
    CREATE TABLE [dbo].[CHUONGTRINHUUDAI] (
        [MaUuDai] INT IDENTITY(1,1) PRIMARY KEY,
        [MaCode] VARCHAR(40) NOT NULL UNIQUE,
        [TenUuDai] NVARCHAR(200) NOT NULL,
        [MoTaDieuKien] NVARCHAR(1000) NULL,
        [BenTaiTro] VARCHAR(20) NOT NULL DEFAULT 'CHUTRO'
            CONSTRAINT [CK_CTUD_BenTaiTro] CHECK ([BenTaiTro] IN ('CHUTRO', 'NEN_TANG')),
        [NguoiTao] INT NOT NULL
            CONSTRAINT [FK_CTUD_NguoiTao] FOREIGN KEY REFERENCES [dbo].[NGUOIDUNG]([MaNguoiDung]),
        [LoaiGiam] VARCHAR(20) NOT NULL
            CONSTRAINT [CK_CTUD_LoaiGiam] CHECK ([LoaiGiam] IN ('SO_TIEN', 'PHAN_TRAM')),
        [GiaTriGiam] INT NOT NULL
            CONSTRAINT [CK_CTUD_GiaTriGiam] CHECK ([GiaTriGiam] > 0),
        [GiamToiDa] INT NULL
            CONSTRAINT [CK_CTUD_GiamToiDa] CHECK ([GiamToiDa] IS NULL OR [GiamToiDa] > 0),
        [KyApDung] NVARCHAR(150) NOT NULL DEFAULT N'Tháng thuê đầy đủ đầu tiên',
        [ThoiGianGiuGio] INT NOT NULL DEFAULT 24
            CONSTRAINT [CK_CTUD_ThoiGianGiu] CHECK ([ThoiGianGiuGio] BETWEEN 1 AND 168),
        [TongSoSuat] INT NOT NULL
            CONSTRAINT [CK_CTUD_TongSoSuat] CHECK ([TongSoSuat] > 0),
        [SoSuatDaGiu] INT NOT NULL DEFAULT 0
            CONSTRAINT [CK_CTUD_SoSuatDaGiu] CHECK ([SoSuatDaGiu] >= 0),
        [SoSuatDaDung] INT NOT NULL DEFAULT 0
            CONSTRAINT [CK_CTUD_SoSuatDaDung] CHECK ([SoSuatDaDung] >= 0),
        [BatDauLuc] DATETIME2 NOT NULL,
        [KetThucLuc] DATETIME2 NOT NULL,
        [TrangThai] VARCHAR(20) NOT NULL DEFAULT 'CHO_DUYET'
            CONSTRAINT [CK_CTUD_TrangThai] CHECK ([TrangThai] IN ('CHO_DUYET', 'DANG_HOAT_DONG', 'TAM_DUNG', 'TU_CHOI', 'KET_THUC')),
        [LyDoQuanTri] NVARCHAR(500) NULL,
        [PhienBanDieuKhoan] INT NOT NULL DEFAULT 1,
        [NgayTao] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        [NgayCapNhat] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [CK_CTUD_SlotBounds] CHECK ([SoSuatDaGiu] <= [TongSoSuat] AND [SoSuatDaDung] <= [TongSoSuat]),
        CONSTRAINT [CK_CTUD_DateRange] CHECK ([KetThucLuc] > [BatDauLuc])
    );
    PRINT N'>> Created table CHUONGTRINHUUDAI';
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UUDAITINDANG')
BEGIN
    CREATE TABLE [dbo].[UUDAITINDANG] (
        [Id] INT IDENTITY(1,1) PRIMARY KEY,
        [MaUuDai] INT NOT NULL
            CONSTRAINT [FK_UDTD_UuDai] FOREIGN KEY REFERENCES [dbo].[CHUONGTRINHUUDAI]([MaUuDai]) ON DELETE CASCADE,
        [MaTin] INT NOT NULL
            CONSTRAINT [FK_UDTD_TinDang] FOREIGN KEY REFERENCES [dbo].[TINDANG]([MaTin]) ON DELETE CASCADE,
        [ChuTroDongY] BIT NOT NULL DEFAULT 0,
        [NgayChuTroDongY] DATETIME2 NULL,
        [TrangThai] VARCHAR(20) NOT NULL DEFAULT 'CHO_CHU_DONG_Y'
            CONSTRAINT [CK_UDTD_TrangThai] CHECK ([TrangThai] IN ('CHO_CHU_DONG_Y', 'AP_DUNG', 'TU_CHOI', 'DA_GO')),
        [NgayTao] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [UQ_UDTD_UuDai_Tin] UNIQUE ([MaUuDai], [MaTin])
    );
    PRINT N'>> Created table UUDAITINDANG';
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'YEUCAUUUDAI')
BEGIN
    CREATE TABLE [dbo].[YEUCAUUUDAI] (
        [MaYeuCau] INT IDENTITY(1,1) PRIMARY KEY,
        [MaThamChieu] VARCHAR(32) NOT NULL UNIQUE,
        [MaUuDai] INT NOT NULL
            CONSTRAINT [FK_YCUD_UuDai] FOREIGN KEY REFERENCES [dbo].[CHUONGTRINHUUDAI]([MaUuDai]),
        [MaTin] INT NOT NULL
            CONSTRAINT [FK_YCUD_TinDang] FOREIGN KEY REFERENCES [dbo].[TINDANG]([MaTin]),
        [MaNguoiThue] INT NOT NULL
            CONSTRAINT [FK_YCUD_NguoiThue] FOREIGN KEY REFERENCES [dbo].[NGUOIDUNG]([MaNguoiDung]),
        [MaChutro] INT NOT NULL
            CONSTRAINT [FK_YCUD_ChuTro] FOREIGN KEY REFERENCES [dbo].[NGUOIDUNG]([MaNguoiDung]),
        [IdempotencyKey] VARCHAR(100) NULL,
        [TrangThai] VARCHAR(30) NOT NULL DEFAULT 'DANG_GIU'
            CONSTRAINT [CK_YCUD_TrangThai] CHECK ([TrangThai] IN ('DANG_GIU', 'CHO_DOI_SOAT', 'DA_DUNG', 'DA_HUY', 'HET_HAN', 'TRANH_CHAP')),
        [PhienBanSoTien] INT NOT NULL DEFAULT 1,
        [PhienBanDieuKhoan] INT NOT NULL DEFAULT 1,
        [GiaThueGoc] INT NOT NULL,
        [SoTienGiam] INT NOT NULL,
        [GiaThueThangDau] INT NOT NULL,
        [PhiCoDinhThang] INT NULL,
        [TienCocGoc] INT NULL,
        [KyApDung] NVARCHAR(150) NOT NULL,
        [DieuKienSnapshot] NVARCHAR(1000) NULL,
        [BenTaiTro] VARCHAR(20) NOT NULL,
        [HetHanGiuLuc] DATETIME2 NOT NULL,
        [HanDoiSoatLuc] DATETIME2 NULL,
        [ChuTroXacNhanLuc] DATETIME2 NULL,
        [ChuTroSoTienGiamXacNhan] INT NULL,
        [NguoiThueXacNhanLuc] DATETIME2 NULL,
        [NguoiThueSoTienGiamXacNhan] INT NULL,
        [LyDoHuy] NVARCHAR(500) NULL,
        [LyDoTranhChap] NVARCHAR(500) NULL,
        [NguoiMoTranhChap] INT NULL,
        [KetQuaXuLyQuanTri] NVARCHAR(500) NULL,
        [NguoiXuLyQuanTri] INT NULL,
        [NgayXuLyQuanTri] DATETIME2 NULL,
        [DaHoanSuat] BIT NOT NULL DEFAULT 0,
        [NgayTao] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        [NgayCapNhat] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    PRINT N'>> Created table YEUCAUUUDAI';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_YEUCAUUUDAI_ACTIVE_USER_CAMPAIGN' AND object_id = OBJECT_ID('dbo.YEUCAUUUDAI'))
BEGIN
    CREATE UNIQUE INDEX [UX_YEUCAUUUDAI_ACTIVE_USER_CAMPAIGN]
        ON [dbo].[YEUCAUUUDAI]([MaUuDai], [MaNguoiThue])
        WHERE [TrangThai] IN ('DANG_GIU', 'CHO_DOI_SOAT', 'DA_DUNG', 'TRANH_CHAP');
    PRINT N'>> Created filtered unique index UX_YEUCAUUUDAI_ACTIVE_USER_CAMPAIGN';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_YEUCAUUUDAI_IDEMPOTENCY' AND object_id = OBJECT_ID('dbo.YEUCAUUUDAI'))
BEGIN
    CREATE UNIQUE INDEX [UX_YEUCAUUUDAI_IDEMPOTENCY]
        ON [dbo].[YEUCAUUUDAI]([MaNguoiThue], [IdempotencyKey])
        WHERE [IdempotencyKey] IS NOT NULL;
    PRINT N'>> Created filtered unique index UX_YEUCAUUUDAI_IDEMPOTENCY';
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'LICHSUUUDAI')
BEGIN
    CREATE TABLE [dbo].[LICHSUUUDAI] (
        [Id] INT IDENTITY(1,1) PRIMARY KEY,
        [LoaiDoiTuong] VARCHAR(20) NOT NULL
            CONSTRAINT [CK_LSUD_Loai] CHECK ([LoaiDoiTuong] IN ('CHIEN_DICH', 'YEU_CAU', 'TIN_THAM_GIA')),
        [MaDoiTuong] INT NOT NULL,
        [TrangThaiCu] VARCHAR(30) NULL,
        [TrangThaiMoi] VARCHAR(30) NOT NULL,
        [NguoiThucHien] INT NULL,
        [LyDo] NVARCHAR(500) NULL,
        [ChiTietJSON] NVARCHAR(MAX) NULL,
        [NgayTao] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    PRINT N'>> Created table LICHSUUUDAI';
END
GO

-- ---------------------------------------------------------------------
-- 9. SYSTEM CONFIG KEYS (Pricing / Voucher / Chatbot defaults)
-- ---------------------------------------------------------------------
MERGE INTO [dbo].[CAUHINHHETHONG] AS Target
USING (VALUES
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

-- ---------------------------------------------------------------------
-- 10. INITIAL LANDLORD-SPONSORED VOUCHER CAMPAIGN (Only if empty & seeded rooms exist)
-- Enables immediate end-to-end voucher testing without mutating existing rows
-- ---------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM [dbo].[CHUONGTRINHUUDAI])
   AND EXISTS (SELECT 1 FROM [dbo].[NGUOIDUNG] WHERE [MaNguoiDung] = 2 AND [VaiTro] = 'CHUTRO')
   AND EXISTS (SELECT 1 FROM [dbo].[TINDANG] WHERE [MaTin] IN (1, 2) AND [MaChutro] = 2)
BEGIN
    DECLARE @c1 INT, @c2 INT;

    INSERT INTO [dbo].[CHUONGTRINHUUDAI] (
        [MaCode], [TenUuDai], [MoTaDieuKien], [BenTaiTro], [NguoiTao],
        [LoaiGiam], [GiaTriGiam], [GiamToiDa], [KyApDung], [ThoiGianGiuGio],
        [TongSoSuat], [SoSuatDaGiu], [SoSuatDaDung],
        [BatDauLuc], [KetThucLuc], [TrangThai], [LyDoQuanTri]
    )
    VALUES (
        'THANGDAU300',
        N'Giảm 15% tối đa 300.000 đ tiền thuê tháng đầu',
        N'Chủ trọ trừ trực tiếp vào tiền thuê tháng đầy đủ đầu tiên khi ký hợp đồng trực tiếp. Không áp dụng cho tiền điện, nước, phí dịch vụ và tiền cọc. Hạn giữ suất 24 giờ.',
        'CHUTRO', 2, 'PHAN_TRAM', 15, 300000,
        N'Tháng thuê đầy đủ đầu tiên', 24,
        15, 0, 0,
        DATEADD(day, -1, SYSUTCDATETIME()), DATEADD(day, 180, SYSUTCDATETIME()),
        'DANG_HOAT_DONG', N'Đã duyệt chương trình do chủ trọ tự nguyện tài trợ'
    );
    SET @c1 = SCOPE_IDENTITY();

    INSERT INTO [dbo].[UUDAITINDANG] ([MaUuDai], [MaTin], [ChuTroDongY], [NgayChuTroDongY], [TrangThai])
    VALUES (@c1, 1, 1, SYSUTCDATETIME(), 'AP_DUNG'),
           (@c1, 2, 1, SYSUTCDATETIME(), 'AP_DUNG');

    INSERT INTO [dbo].[LICHSUUUDAI] ([LoaiDoiTuong], [MaDoiTuong], [TrangThaiCu], [TrangThaiMoi], [NguoiThucHien], [LyDo])
    VALUES ('CHIEN_DICH', @c1, 'CHO_DUYET', 'DANG_HOAT_DONG', 1, N'Khởi tạo chương trình ưu đãi tháng đầu mặc định cho tin của chủ trọ #2');

    IF EXISTS (SELECT 1 FROM [dbo].[NGUOIDUNG] WHERE [MaNguoiDung] = 3 AND [VaiTro] = 'CHUTRO')
       AND EXISTS (SELECT 1 FROM [dbo].[TINDANG] WHERE [MaTin] = 4 AND [MaChutro] = 3)
    BEGIN
        INSERT INTO [dbo].[CHUONGTRINHUUDAI] (
            [MaCode], [TenUuDai], [MoTaDieuKien], [BenTaiTro], [NguoiTao],
            [LoaiGiam], [GiaTriGiam], [GiamToiDa], [KyApDung], [ThoiGianGiuGio],
            [TongSoSuat], [SoSuatDaGiu], [SoSuatDaDung],
            [BatDauLuc], [KetThucLuc], [TrangThai], [LyDoQuanTri]
        )
        VALUES (
            'TAYTUU200',
            N'Giảm 200.000 đ tiền thuê tháng đầu khu Tây Tựu',
            N'Chủ trọ giảm trực tiếp 200.000 đ vào tiền thuê tháng đầy đủ đầu tiên cho sinh viên ký thuê tối thiểu 6 tháng. Không trừ vào điện, nước, dịch vụ hay tiền cọc.',
            'CHUTRO', 3, 'SO_TIEN', 200000, NULL,
            N'Tháng thuê đầy đủ đầu tiên', 24,
            10, 0, 0,
            DATEADD(day, -1, SYSUTCDATETIME()), DATEADD(day, 180, SYSUTCDATETIME()),
            'DANG_HOAT_DONG', N'Đã duyệt chương trình do chủ trọ #3 tự nguyện tài trợ'
        );
        SET @c2 = SCOPE_IDENTITY();

        INSERT INTO [dbo].[UUDAITINDANG] ([MaUuDai], [MaTin], [ChuTroDongY], [NgayChuTroDongY], [TrangThai])
        VALUES (@c2, 4, 1, SYSUTCDATETIME(), 'AP_DUNG');

        INSERT INTO [dbo].[LICHSUUUDAI] ([LoaiDoiTuong], [MaDoiTuong], [TrangThaiCu], [TrangThaiMoi], [NguoiThucHien], [LyDo])
        VALUES ('CHIEN_DICH', @c2, 'CHO_DUYET', 'DANG_HOAT_DONG', 1, N'Khởi tạo chương trình ưu đãi tháng đầu cho tin #4');
    END

    PRINT N'>> Seeded default landlord-sponsored first-month voucher campaigns';
END
GO

-- Ensure existing seeded rooms have unexpired NgayHetHan for active testing if expired earlier
UPDATE [dbo].[TINDANG]
SET [NgayHetHan] = DATEADD(day, 180, GETDATE())
WHERE [TrangThai] = 'DA_DUYET' AND [MaTin] IN (1, 2, 3, 4, 5) AND ([NgayHetHan] IS NULL OR [NgayHetHan] < GETDATE());
GO

PRINT N'>>> SafeStay Migration 002 completed successfully!';
GO
