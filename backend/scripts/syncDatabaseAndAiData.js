/**
 * SCRIPT ĐỒNG BỘ DỮ LIỆU ĐẠI HỌC 3 MIỀN, PHÒNG TRỌ MỞ RỘNG & KHO HUẤN LUYỆN AI
 * Chạy bằng: node scripts/syncDatabaseAndAiData.js
 * - Tự chạy Migration 004 an toàn (idempotent, không xóa dữ liệu cũ, giữ nguyên MaTruong 1..6 & MaTin 1..5).
 * - Đồng bộ danh mục trường đại học 3 miền Bắc - Trung - Nam & cờ nội trú Quân đội/Công an.
 * - Đồng bộ khu vực, phòng trọ thực tế khắp 3 miền và kho tri thức tư vấn (KHOTRITHUC).
 */

const fs = require('fs');
const path = require('path');
const { getPool, sql } = require('../src/config/db');
const { VIETNAM_UNIVERSITIES } = require('../src/ai/vietnamUniversitiesData');
const {
  KNOWLEDGE_BASE_SEED,
  NATIONWIDE_AREAS_SEED,
  NATIONWIDE_ROOMS_SEED,
  pickPhotos,
} = require('../src/ai/safestayAiTrainingData');

async function runMigration004(pool) {
  const migPath = path.resolve(__dirname, '../../database/migrations/004_nationwide_universities_and_admin_ops.sql');
  if (!fs.existsSync(migPath)) return;
  const rawSql = fs.readFileSync(migPath, 'utf8');
  const batches = rawSql
    .split(/^\s*GO\s*$/gim)
    .map((b) => b.trim())
    .filter((b) => b && !/^USE\s+\[/i.test(b));

  for (const batch of batches) {
    await pool.request().query(batch);
  }
}

async function syncDatabaseAndAiData() {
  const pool = await getPool();
  await runMigration004(pool);

  // 1. Cập nhật Mien cho các khu vực Hà Nội cũ
  await pool.request().query(`
    UPDATE KHUVUC SET Mien = 'BAC' WHERE TinhThanh = N'Hà Nội' AND (Mien IS NULL OR Mien = '');
  `);

  // 2. Đồng bộ Khu vực 3 miền mới
  let addedAreas = 0;
  for (const a of NATIONWIDE_AREAS_SEED) {
    const exists = await pool
      .request()
      .input('name', sql.NVarChar, a.TenKhuVuc)
      .input('prov', sql.NVarChar, a.TinhThanh)
      .query('SELECT MaKhuVuc FROM KHUVUC WHERE TenKhuVuc = @name AND TinhThanh = @prov');

    if (exists.recordset.length === 0) {
      await pool
        .request()
        .input('name', sql.NVarChar, a.TenKhuVuc)
        .input('dist', sql.NVarChar, a.QuanHuyen)
        .input('prov', sql.NVarChar, a.TinhThanh)
        .input('mien', sql.VarChar, a.Mien)
        .query(`
          INSERT INTO KHUVUC (TenKhuVuc, QuanHuyen, TinhThanh, Mien)
          VALUES (@name, @dist, @prov, @mien)
        `);
      addedAreas++;
    } else {
      await pool
        .request()
        .input('id', sql.Int, exists.recordset[0].MaKhuVuc)
        .input('mien', sql.VarChar, a.Mien)
        .query('UPDATE KHUVUC SET Mien = @mien WHERE MaKhuVuc = @id');
    }
  }

  // 3. Đồng bộ Trường Đại học 3 miền Bắc - Trung - Nam (giữ nguyên ID của các trường đã có)
  let addedUnis = 0;
  let updatedUnis = 0;
  for (const u of VIETNAM_UNIVERSITIES) {
    const existing = await pool
      .request()
      .input('code', sql.VarChar, u.code)
      .query('SELECT MaTruong FROM TRUONGDAIHOC WHERE MaVietTat = @code');

    if (existing.recordset.length > 0) {
      await pool
        .request()
        .input('id', sql.Int, existing.recordset[0].MaTruong)
        .input('name', sql.NVarChar, u.name)
        .input('campus', sql.NVarChar, u.campus)
        .input('addr', sql.NVarChar, u.address)
        .input('lat', sql.Float, u.lat)
        .input('lng', sql.Float, u.lng)
        .input('mien', sql.VarChar, u.region)
        .input('prov', sql.NVarChar, u.province)
        .input('type', sql.VarChar, u.type || 'DAN_SU')
        .input('boarding', sql.Bit, u.boardingOnly ? 1 : 0)
        .input('note', sql.NVarChar, u.boardingNote || null)
        .query(`
          UPDATE TRUONGDAIHOC
          SET TenTruong = @name,
              CoSo = @campus,
              DiaChi = @addr,
              ViDo = @lat,
              KinhDo = @lng,
              Mien = @mien,
              TinhThanh = @prov,
              LoaiTruong = @type,
              NoiTruBatBuoc = @boarding,
              GhiChuNoiTru = @note,
              TrangThaiHienThi = 1
          WHERE MaTruong = @id
        `);
      updatedUnis++;
    } else {
      await pool
        .request()
        .input('code', sql.VarChar, u.code)
        .input('name', sql.NVarChar, u.name)
        .input('campus', sql.NVarChar, u.campus)
        .input('addr', sql.NVarChar, u.address)
        .input('lat', sql.Float, u.lat)
        .input('lng', sql.Float, u.lng)
        .input('mien', sql.VarChar, u.region)
        .input('prov', sql.NVarChar, u.province)
        .input('type', sql.VarChar, u.type || 'DAN_SU')
        .input('boarding', sql.Bit, u.boardingOnly ? 1 : 0)
        .input('note', sql.NVarChar, u.boardingNote || null)
        .query(`
          INSERT INTO TRUONGDAIHOC
            (MaVietTat, TenTruong, CoSo, DiaChi, ViDo, KinhDo, Mien, TinhThanh, LoaiTruong, NoiTruBatBuoc, GhiChuNoiTru, TrangThaiHienThi)
          VALUES
            (@code, @name, @campus, @addr, @lat, @lng, @mien, @prov, @type, @boarding, @note, 1)
        `);
      addedUnis++;
    }
  }

  // 4. Bổ sung thông tin thực tế (Kỳ thanh toán, Nội thất bàn giao, Giờ mở cổng) cho 5 phòng gốc (MaTin 1..5)
  await pool.request().query(`
    UPDATE TINDANG
    SET KyThanhToan = COALESCE(KyThanhToan, N'Đóng 1 tháng, cọc 1 tháng'),
        NoiThatBanGiao = COALESCE(NoiThatBanGiao, N'Điều hòa, nóng lạnh, giường tủ cơ bản, kệ bếp riêng'),
        GioMoCong = COALESCE(GioMoCong, CASE WHEN GioGiacTuDo = 1 THEN N'Tự do 24/7, khóa vân tay riêng' ELSE N'Đóng cổng 23:00, báo trước nếu về trễ' END)
    WHERE MaTin IN (1, 2, 3, 4, 5);
  `);

  // 5. Đồng bộ danh sách phòng trọ 3 miền mới
  const landlordRes = await pool
    .request()
    .query("SELECT MaNguoiDung FROM NGUOIDUNG WHERE VaiTro = 'CHUTRO' AND TrangThai = 'HOAT_DONG' ORDER BY MaNguoiDung");
  const landlordIds = landlordRes.recordset.map((r) => r.MaNguoiDung);
  const defaultLandlordA = landlordIds[0] || 2;
  const defaultLandlordB = landlordIds[1] || defaultLandlordA;

  const areasRes = await pool.request().query('SELECT MaKhuVuc, TenKhuVuc FROM KHUVUC');
  const areaByName = {};
  areasRes.recordset.forEach((a) => {
    areaByName[a.TenKhuVuc] = a.MaKhuVuc;
  });

  let addedRooms = 0;
  for (let idx = 0; idx < NATIONWIDE_ROOMS_SEED.length; idx++) {
    const r = NATIONWIDE_ROOMS_SEED[idx];
    const maKhuVuc = areaByName[r.AreaName] || areasRes.recordset[0]?.MaKhuVuc || 1;
    const ownerId = idx % 2 === 0 ? defaultLandlordA : defaultLandlordB;

    const existingRoom = await pool
      .request()
      .input('title', sql.NVarChar, r.TieuDe)
      .query('SELECT MaTin FROM TINDANG WHERE TieuDe = @title');

    if (existingRoom.recordset.length === 0) {
      const expiresAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
      const ins = await pool
        .request()
        .input('tieuDe', sql.NVarChar, r.TieuDe)
        .input('moTa', sql.NVarChar, r.MoTa)
        .input('maChuTro', sql.Int, ownerId)
        .input('maLoaiPhong', sql.Int, r.MaLoaiPhong)
        .input('maKhuVuc', sql.Int, maKhuVuc)
        .input('diaChi', sql.NVarChar, r.DiaChiChiTiet)
        .input('viDo', sql.Float, r.ViDo)
        .input('kinhDo', sql.Float, r.KinhDo)
        .input('dienTich', sql.Float, r.DienTich)
        .input('giaThue', sql.Decimal(12, 2), r.GiaThue)
        .input('tienCoc', sql.Decimal(12, 2), r.TienCoc)
        .input('giaDien', sql.Decimal(12, 2), r.GiaDien)
        .input('donViDien', sql.VarChar, r.DonViDien)
        .input('giaNuoc', sql.Decimal(12, 2), r.GiaNuoc)
        .input('donViNuoc', sql.VarChar, r.DonViNuoc)
        .input('phiDichVu', sql.Decimal(12, 2), r.PhiDichVu)
        .input('donViDichVu', sql.VarChar, r.DonViPhiDichVu)
        .input('phiGuiXe', sql.Decimal(12, 2), r.PhiGuiXe)
        .input('donViGuiXe', sql.VarChar, r.DonViGuiXe)
        .input('soNguoi', sql.Int, r.SoNguoiToiDa)
        .input('gioTuDo', sql.Bit, r.GioGiacTuDo ? 1 : 0)
        .input('thuCung', sql.Bit, r.ChoNuoiThuCung ? 1 : 0)
        .input('chungChu', sql.Bit, r.ChungChu ? 1 : 0)
        .input('kyTT', sql.NVarChar, r.KyThanhToan)
        .input('noiThat', sql.NVarChar, r.NoiThatBanGiao)
        .input('gioCong', sql.NVarChar, r.GioMoCong)
        .input('exp', sql.DateTime, expiresAt)
        .query(`
          INSERT INTO TINDANG (
            TieuDe, MoTa, MaChutro, MaLoaiPhong, MaKhuVuc, DiaChiChiTiet, ViDo, KinhDo,
            DienTich, GiaThue, TienCoc, GiaDien, DonViDien, GiaNuoc, DonViNuoc,
            PhiDichVu, DonViPhiDichVu, PhiGuiXe, DonViGuiXe,
            SoNguoiToiDa, GioGiacTuDo, ChoNuoiThuCung, ChungChu, PhongTrong,
            TrangThai, NgayDuyet, NgayHetHan, KyThanhToan, NoiThatBanGiao, GioMoCong
          )
          OUTPUT inserted.MaTin
          VALUES (
            @tieuDe, @moTa, @maChuTro, @maLoaiPhong, @maKhuVuc, @diaChi, @viDo, @kinhDo,
            @dienTich, @giaThue, @tienCoc, @giaDien, @donViDien, @giaNuoc, @donViNuoc,
            @phiDichVu, @donViDichVu, @phiGuiXe, @donViGuiXe,
            @soNguoi, @gioTuDo, @thuCung, @chungChu, 1,
            'DA_DUYET', GETDATE(), @exp, @kyTT, @noiThat, @gioCong
          )
        `);

      const newMaTin = ins.recordset[0].MaTin;
      const photos = pickPhotos(r.PhotoSeed ?? idx);
      for (let pIdx = 0; pIdx < photos.length; pIdx++) {
        await pool
          .request()
          .input('maTin', sql.Int, newMaTin)
          .input('url', sql.NVarChar, photos[pIdx])
          .input('main', sql.Bit, pIdx === 0 ? 1 : 0)
          .input('ord', sql.Int, pIdx + 1)
          .query('INSERT INTO HINHANHTIN (MaTin, DuongDan, LaAnhChinh, ThuTu) VALUES (@maTin, @url, @main, @ord)');
      }

      for (const amId of r.AmenityIds || []) {
        await pool
          .request()
          .input('maTin', sql.Int, newMaTin)
          .input('amId', sql.Int, amId)
          .query(`
            IF NOT EXISTS (SELECT 1 FROM TINDANG_TIENICH WHERE MaTin = @maTin AND MaTienIch = @amId)
              INSERT INTO TINDANG_TIENICH (MaTin, MaTienIch) VALUES (@maTin, @amId)
          `);
      }
      addedRooms++;
    }
  }

  // 6. Đồng bộ Kho tri thức huấn luyện AI (KHOTRITHUC)
  let addedKb = 0;
  for (const doc of KNOWLEDGE_BASE_SEED) {
    const chk = await pool
      .request()
      .input('title', sql.NVarChar, doc.TieuDe)
      .query('SELECT * FROM KHOTRITHUC WHERE TieuDe = @title');

    if (chk.recordset.length === 0) {
      await pool
        .request()
        .input('chuDe', sql.VarChar, doc.ChuDe)
        .input('tieuDe', sql.NVarChar, doc.TieuDe)
        .input('noiDung', sql.NVarChar, doc.NoiDung)
        .input('tuKhoa', sql.NVarChar, doc.TuKhoa)
        .query(`
          INSERT INTO KHOTRITHUC (ChuDe, TieuDe, NoiDung, TuKhoa, KichHoat)
          VALUES (@chuDe, @tieuDe, @noiDung, @tuKhoa, 1)
        `);
      addedKb++;
    }
  }

  // 7. Đồng bộ thêm Mã giảm giá mẫu cho Miền Trung & Miền Nam (nếu chưa có)
  const adminUserRes = await pool.request().query("SELECT TOP 1 MaNguoiDung FROM NGUOIDUNG WHERE VaiTro = 'QUANTRIVIEN'");
  const adminUid = adminUserRes.recordset[0]?.MaNguoiDung || 1;
  const seedVouchers = [
    {
      maCode: 'MIENTRUNG200',
      tenUuDai: 'Giảm 200.000 đ tiền thuê tháng đầu khu Đà Nẵng, Huế & Pleiku',
      moTaDieuKien: 'Áp dụng trừ trực tiếp 200.000 đ vào tiền thuê tháng đầu tiên khi ký thuê các phòng khu vực Miền Trung.',
      loaiGiam: 'SO_TIEN',
      giaTriGiam: 200000,
      giamToiDa: null,
      tongSoSuat: 20,
      region: 'TRUNG',
    },
    {
      maCode: 'TANSVNAM12',
      tenUuDai: 'Giảm 12% tối đa 350.000 đ tiền thuê tháng đầu khu TP.HCM & Cần Thơ',
      moTaDieuKien: 'Hỗ trợ sinh viên & người mới đi làm thuê phòng tháng đầu tiên tại TP.HCM, Bình Dương và Cần Thơ.',
      loaiGiam: 'PHAN_TRAM',
      giaTriGiam: 12,
      giamToiDa: 350000,
      tongSoSuat: 25,
      region: 'NAM',
    },
  ];

  for (const sv of seedVouchers) {
    const vcChk = await pool.request().input('c', sql.VarChar, sv.maCode).query('SELECT MaUuDai FROM CHUONGTRINHUUDAI WHERE MaCode = @c');
    if (vcChk.recordset.length === 0) {
      const targetRooms = await pool
        .request()
        .input('reg', sql.VarChar, sv.region)
        .query(`
          SELECT TOP 5 t.MaTin
          FROM TINDANG t
          JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
          WHERE t.TrangThai = 'DA_DUYET' AND t.PhongTrong = 1 AND kv.Mien = @reg
          ORDER BY t.MaTin ASC
        `);
      if (targetRooms.recordset.length > 0) {
        const insVc = await pool
          .request()
          .input('code', sql.VarChar, sv.maCode)
          .input('ten', sql.NVarChar, sv.tenUuDai)
          .input('dk', sql.NVarChar, sv.moTaDieuKien)
          .input('uid', sql.Int, adminUid)
          .input('loai', sql.VarChar, sv.loaiGiam)
          .input('gt', sql.Int, sv.giaTriGiam)
          .input('max', sql.Int, sv.giamToiDa)
          .input('suat', sql.Int, sv.tongSoSuat)
          .query(`
            INSERT INTO CHUONGTRINHUUDAI (
              MaCode, TenUuDai, MoTaDieuKien, BenTaiTro, NguoiTao,
              LoaiGiam, GiaTriGiam, GiamToiDa, KyApDung, ThoiGianGiuGio,
              TongSoSuat, BatDauLuc, KetThucLuc, TrangThai
            )
            OUTPUT INSERTED.MaUuDai
            VALUES (
              @code, @ten, @dk, 'NEN_TANG', @uid,
              @loai, @gt, @max, N'Tháng thuê đầy đủ đầu tiên', 24,
              @suat, DATEADD(day, -2, SYSUTCDATETIME()), DATEADD(day, 90, SYSUTCDATETIME()), 'DANG_HOAT_DONG'
            )
          `);
        const newCid = insVc.recordset[0].MaUuDai;
        for (const rm of targetRooms.recordset) {
          await pool
            .request()
            .input('cid', sql.Int, newCid)
            .input('rid', sql.Int, rm.MaTin)
            .query(`
              INSERT INTO UUDAITINDANG (MaUuDai, MaTin, ChuTroDongY, NgayChuTroDongY, TrangThai)
              VALUES (@cid, @rid, 1, SYSUTCDATETIME(), 'AP_DUNG')
            `);
        }
      }
    }
  }

  const totals = await pool.request().query(`
    SELECT
      (SELECT COUNT(*) FROM TRUONGDAIHOC WHERE TrangThaiHienThi = 1) AS totalUnis,
      (SELECT COUNT(*) FROM TRUONGDAIHOC WHERE NoiTruBatBuoc = 1) AS boardingUnis,
      (SELECT COUNT(*) FROM KHUVUC) AS totalAreas,
      (SELECT COUNT(*) FROM TINDANG WHERE TrangThai = 'DA_DUYET' AND PhongTrong = 1) AS activeRooms,
      (SELECT COUNT(*) FROM KHOTRITHUC WHERE KichHoat = 1) AS activeKb
  `);

  return {
    addedAreas,
    addedUnis,
    updatedUnis,
    addedRooms,
    addedKb,
    totals: totals.recordset[0],
  };
}

if (require.main === module) {
  syncDatabaseAndAiData()
    .then((summary) => {
      console.log('[SafeStay Sync Completed]', JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[SafeStay Sync Error]', err);
      process.exit(1);
    });
}

module.exports = { syncDatabaseAndAiData };
