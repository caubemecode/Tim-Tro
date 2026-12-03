const crypto = require('crypto');
const { getPool, sql } = require('../config/db');
const { calculateMonthlyCost, calculateVoucherDiscount } = require('../utils/costCalculator');
const { isListingPubliclyAvailable } = require('../utils/listingVisibility');

function generateReferenceCode() {
  const token = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SS-${token}`;
}

async function appendVoucherAudit(txOrPool, { loaiDoiTuong, maDoiTuong, trangThaiCu, trangThaiMoi, nguoiThucHien, lyDo, chiTiet }) {
  const req = txOrPool instanceof sql.Transaction ? new sql.Request(txOrPool) : txOrPool.request();
  await req
    .input('loai', sql.VarChar, loaiDoiTuong)
    .input('ma', sql.Int, maDoiTuong)
    .input('cu', sql.VarChar, trangThaiCu || null)
    .input('moi', sql.VarChar, trangThaiMoi)
    .input('uid', sql.Int, nguoiThucHien || null)
    .input('lyDo', sql.NVarChar, lyDo || null)
    .input('json', sql.NVarChar, chiTiet ? JSON.stringify(chiTiet) : null)
    .query(`
      INSERT INTO LICHSUUUDAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo, ChiTietJSON)
      VALUES (@loai, @ma, @cu, @moi, @uid, @lyDo, @json)
    `);
}

/**
 * Idempotent expiry sweep for overdue voucher holds.
 * - Unconfirmed DANG_GIU past HetHanGiuLuc -> HET_HAN & releases EXACTLY 1 slot (guarded by DaHoanSuat = 0).
 * - One-side-confirmed DANG_GIU past HetHanGiuLuc -> CHO_DOI_SOAT with 72h reconcile window (does NOT release slot).
 * - Never auto-releases TRANH_CHAP.
 */
async function expireOverdueVoucherHolds(existingTx = null, campaignIdFilter = null, nowDate = new Date()) {
  const pool = existingTx ? null : await getPool();
  const tx = existingTx || new sql.Transaction(pool);
  const ownsTx = !existingTx;
  let expiredCount = 0;
  let movedToReconcileCount = 0;

  try {
    if (ownsTx) await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);

    const findReq = new sql.Request(tx).input('now', sql.DateTime2, nowDate);
    let filterSql = '';
    if (campaignIdFilter) {
      findReq.input('cid', sql.Int, campaignIdFilter);
      filterSql = ' AND MaUuDai = @cid';
    }

    const overdueRes = await findReq.query(`
      SELECT MaYeuCau, MaUuDai, TrangThai, ChuTroXacNhanLuc, NguoiThueXacNhanLuc, DaHoanSuat
      FROM YEUCAUUUDAI WITH (UPDLOCK, HOLDLOCK)
      WHERE TrangThai = 'DANG_GIU' AND HetHanGiuLuc <= @now ${filterSql}
    `);

    for (const row of overdueRes.recordset) {
      const hasAnyConfirmation = Boolean(row.ChuTroXacNhanLuc || row.NguoiThueXacNhanLuc);
      if (hasAnyConfirmation) {
        const reconcileDeadline = new Date(nowDate.getTime() + 72 * 60 * 60 * 1000);
        await new sql.Request(tx)
          .input('id', sql.Int, row.MaYeuCau)
          .input('deadline', sql.DateTime2, reconcileDeadline)
          .query(`
            UPDATE YEUCAUUUDAI
            SET TrangThai = 'CHO_DOI_SOAT', HanDoiSoatLuc = COALESCE(HanDoiSoatLuc, @deadline), NgayCapNhat = SYSUTCDATETIME()
            WHERE MaYeuCau = @id AND TrangThai = 'DANG_GIU'
          `);

        await appendVoucherAudit(tx, {
          loaiDoiTuong: 'YEU_CAU',
          maDoiTuong: row.MaYeuCau,
          trangThaiCu: 'DANG_GIU',
          trangThaiMoi: 'CHO_DOI_SOAT',
          lyDo: 'Quá hạn giữ suất nhưng đã có một bên xác nhận; chuyển sang hàng chờ đối soát 72 giờ.',
        });
        movedToReconcileCount++;
      } else if (!row.DaHoanSuat) {
        const upd = await new sql.Request(tx)
          .input('id', sql.Int, row.MaYeuCau)
          .query(`
            UPDATE YEUCAUUUDAI
            SET TrangThai = 'HET_HAN', DaHoanSuat = 1, NgayCapNhat = SYSUTCDATETIME()
            WHERE MaYeuCau = @id AND TrangThai = 'DANG_GIU' AND DaHoanSuat = 0
          `);

        if (upd.rowsAffected[0] === 1) {
          await new sql.Request(tx)
            .input('cid', sql.Int, row.MaUuDai)
            .query(`
              UPDATE CHUONGTRINHUUDAI
              SET SoSuatDaGiu = CASE WHEN SoSuatDaGiu > 0 THEN SoSuatDaGiu - 1 ELSE 0 END,
                  NgayCapNhat = SYSUTCDATETIME()
              WHERE MaUuDai = @cid
            `);

          await appendVoucherAudit(tx, {
            loaiDoiTuong: 'YEU_CAU',
            maDoiTuong: row.MaYeuCau,
            trangThaiCu: 'DANG_GIU',
            trangThaiMoi: 'HET_HAN',
            lyDo: 'Hết thời hạn giữ suất khi chưa có bên nào xác nhận; hoàn đúng 1 suất.',
          });
          expiredCount++;
        }
      }
    }

    if (ownsTx) await tx.commit();
    return { expiredCount, movedToReconcileCount };
  } catch (err) {
    if (ownsTx) {
      try {
        await tx.rollback();
      } catch {
        // ignore
      }
    }
    throw err;
  }
}

/**
 * Returns active, approved, landlord-opted-in vouchers for a list of room IDs.
 * Never returns unapproved, paused, expired, out-of-slots, or non-opted-in campaigns.
 */
async function getActiveVouchersByRoomIds(pool, roomMap, nowDate = new Date()) {
  const roomIds = Object.keys(roomMap).map((k) => parseInt(k, 10)).filter((n) => Number.isInteger(n));
  if (roomIds.length === 0) return {};

  // Ensure expired unconfirmed holds release their slots before computing availability
  try {
    await expireOverdueVoucherHolds(null, null, nowDate);
  } catch (e) {
    console.warn('[Voucher Expiry Sweep Warning]', e.message);
  }

  const req = pool.request().input('now', sql.DateTime2, nowDate);
  const placeholders = roomIds.map((id, idx) => {
    req.input(`r${idx}`, sql.Int, id);
    return `@r${idx}`;
  });

  const res = await req.query(`
    SELECT c.MaUuDai, c.MaCode, c.TenUuDai, c.MoTaDieuKien, c.BenTaiTro, c.LoaiGiam,
           c.GiaTriGiam, c.GiamToiDa, c.KyApDung, c.ThoiGianGiuGio,
           c.TongSoSuat, c.SoSuatDaGiu, c.SoSuatDaDung,
           c.BatDauLuc, c.KetThucLuc, c.PhienBanDieuKhoan,
           ut.MaTin
    FROM CHUONGTRINHUUDAI c
    JOIN UUDAITINDANG ut ON c.MaUuDai = ut.MaUuDai
    WHERE ut.MaTin IN (${placeholders.join(',')})
      AND ut.ChuTroDongY = 1
      AND ut.TrangThai = 'AP_DUNG'
      AND c.TrangThai = 'DANG_HOAT_DONG'
      AND c.BatDauLuc <= @now
      AND c.KetThucLuc > @now
      AND c.SoSuatDaGiu < c.TongSoSuat
  `);

  const byRoom = {};
  for (const row of res.recordset) {
    const room = roomMap[row.MaTin];
    if (!room || !room.GiaThue) continue;
    let calc;
    try {
      calc = calculateVoucherDiscount(room.GiaThue, row);
    } catch {
      continue;
    }
    const remainingSlots = Math.max(0, row.TongSoSuat - row.SoSuatDaGiu);
    if (remainingSlots <= 0) continue;

    const item = {
      maUuDai: row.MaUuDai,
      maCode: row.MaCode,
      tenUuDai: row.TenUuDai,
      moTaDieuKien: row.MoTaDieuKien,
      benTaiTro: row.BenTaiTro,
      benTaiTroLabel: row.BenTaiTro === 'CHUTRO' ? 'Chủ trọ tài trợ (trừ trực tiếp khi ký thuê)' : 'Nền tảng tài trợ',
      loaiGiam: row.LoaiGiam,
      giaTriGiam: row.GiaTriGiam,
      giamToiDa: row.GiamToiDa,
      kyApDung: row.KyApDung,
      thoiGianGiuGio: row.ThoiGianGiuGio,
      remainingSlots,
      tongSoSuat: row.TongSoSuat,
      batDauLuc: row.BatDauLuc,
      ketThucLuc: row.KetThucLuc,
      discountAmount: calc.discountAmount,
      firstMonthRentAfterDiscount: calc.firstMonthRentAfterDiscount,
      badgeText: `Tháng đầu còn ${calc.firstMonthRentAfterDiscount.toLocaleString('vi-VN')} đ tiền thuê`,
      shortHeadline: `Giảm ${calc.discountAmount.toLocaleString('vi-VN')} đ tiền thuê tháng đầu`,
    };

    if (!byRoom[row.MaTin]) byRoom[row.MaTin] = [];
    byRoom[row.MaTin].push(item);
  }

  // Sort each room's vouchers by highest actual VND discount first
  for (const rid of Object.keys(byRoom)) {
    byRoom[rid].sort((a, b) => b.discountAmount - a.discountAmount);
  }

  return byRoom;
}

async function claimVoucher({ userId, userRole, maTin, maUuDai, maCode, idempotencyKey, nowDate = new Date() }) {
  if (userRole === 'QUANTRIVIEN') {
    const err = new Error('Tài khoản quản trị viên không thể nhận ưu đãi thay người thuê.');
    err.status = 403;
    throw err;
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  const cleanIdem = idempotencyKey ? String(idempotencyKey).trim().slice(0, 100) : null;

  try {
    // concurrent claims per campaign cleanly without SQL Server SERIALIZABLE range-lock deadlocks.
    await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);

    const campReq = new sql.Request(tx);
    let campQuery;
    if (maUuDai) {
      campReq.input('cid', sql.Int, parseInt(maUuDai, 10));
      campQuery = 'SELECT * FROM CHUONGTRINHUUDAI WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE MaUuDai = @cid';
    } else if (maCode) {
      campReq.input('code', sql.VarChar, String(maCode).trim().toUpperCase());
      campQuery = 'SELECT * FROM CHUONGTRINHUUDAI WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE UPPER(MaCode) = @code';
    } else {
      await tx.rollback();
      const err = new Error('Vui lòng chọn chương trình ưu đãi hoặc nhập mã ưu đãi.');
      err.status = 400;
      throw err;
    }

    const campRes = await campReq.query(campQuery);
    if (campRes.recordset.length === 0) {
      await tx.rollback();
      const err = new Error('Không tìm thấy chương trình ưu đãi này.');
      err.status = 404;
      throw err;
    }
    let campaign = campRes.recordset[0];

    if (cleanIdem) {
      const idemRes = await new sql.Request(tx)
        .input('uid', sql.Int, userId)
        .input('idem', sql.VarChar, cleanIdem)
        .query(`
          SELECT y.*, c.MaCode, c.TenUuDai, t.TieuDe AS TenPhong
          FROM YEUCAUUUDAI y
          JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
          JOIN TINDANG t ON y.MaTin = t.MaTin
          WHERE y.MaNguoiThue = @uid AND y.IdempotencyKey = @idem
        `);
      if (idemRes.recordset.length > 0) {
        await tx.commit();
        return { claim: idemRes.recordset[0], idempotentReplay: true };
      }
    }

    // Expire any overdue holds for this campaign inside the same lock
    await expireOverdueVoucherHolds(tx, campaign.MaUuDai, nowDate);

    // Reload campaign counts after expiry sweep
    const refreshedCamp = await new sql.Request(tx)
      .input('cid', sql.Int, campaign.MaUuDai)
      .query('SELECT * FROM CHUONGTRINHUUDAI WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE MaUuDai = @cid');
    campaign = refreshedCamp.recordset[0];

    if (campaign.TrangThai === 'TAM_DUNG') {
      await tx.rollback();
      const err = new Error('Chương trình ưu đãi này đang tạm dừng nhận lượt mới. Bạn vẫn có thể liên hệ chủ trọ theo giá thông thường.');
      err.status = 409;
      err.code = 'VOUCHER_PAUSED';
      throw err;
    }
    if (campaign.TrangThai !== 'DANG_HOAT_DONG') {
      await tx.rollback();
      const err = new Error('Chương trình ưu đãi chưa được công bố hoặc đã kết thúc.');
      err.status = 409;
      err.code = 'VOUCHER_INACTIVE';
      throw err;
    }
    if (new Date(campaign.BatDauLuc) > nowDate) {
      await tx.rollback();
      const err = new Error('Chương trình ưu đãi chưa đến thời gian áp dụng.');
      err.status = 409;
      err.code = 'VOUCHER_NOT_STARTED';
      throw err;
    }
    if (new Date(campaign.KetThucLuc) <= nowDate) {
      await tx.rollback();
      const err = new Error('Chương trình ưu đãi đã hết hạn. Bạn vẫn có thể xem phòng và liên hệ chủ trọ theo giá niêm yết.');
      err.status = 409;
      err.code = 'VOUCHER_EXPIRED';
      throw err;
    }

    const roomRes = await new sql.Request(tx)
      .input('maTin', sql.Int, parseInt(maTin, 10))
      .query('SELECT * FROM TINDANG WITH (UPDLOCK, HOLDLOCK) WHERE MaTin = @maTin');

    if (roomRes.recordset.length === 0) {
      await tx.rollback();
      const err = new Error('Tin không còn hiển thị.');
      err.status = 404;
      throw err;
    }

    const room = roomRes.recordset[0];
    if (!isListingPubliclyAvailable(room, nowDate)) {
      await tx.rollback();
      const err = new Error('Phòng này hiện không còn trống hoặc đã ngừng hiển thị nên không thể giữ ưu đãi.');
      err.status = 409;
      err.code = 'ROOM_UNAVAILABLE';
      throw err;
    }

    if (room.MaChutro === userId) {
      await tx.rollback();
      const err = new Error('Chủ trọ không thể tự nhận mã ưu đãi của chính tin mình đăng.');
      err.status = 403;
      throw err;
    }

    const linkRes = await new sql.Request(tx)
      .input('cid', sql.Int, campaign.MaUuDai)
      .input('maTin', sql.Int, room.MaTin)
      .query(`
        SELECT Id, ChuTroDongY, TrangThai
        FROM UUDAITINDANG
        WHERE MaUuDai = @cid AND MaTin = @maTin
      `);

    if (
      linkRes.recordset.length === 0 ||
      !linkRes.recordset[0].ChuTroDongY ||
      linkRes.recordset[0].TrangThai !== 'AP_DUNG'
    ) {
      await tx.rollback();
      const err = new Error('Mã ưu đãi này không áp dụng cho phòng bạn đang xem.');
      err.status = 400;
      err.code = 'VOUCHER_WRONG_ROOM';
      throw err;
    }

    const existingClaimRes = await new sql.Request(tx)
      .input('cid', sql.Int, campaign.MaUuDai)
      .input('uid', sql.Int, userId)
      .input('maTin', sql.Int, room.MaTin)
      .query(`
        SELECT MaYeuCau, MaUuDai, MaTin, TrangThai
        FROM YEUCAUUUDAI
        WHERE MaNguoiThue = @uid
          AND TrangThai IN ('DANG_GIU', 'CHO_DOI_SOAT', 'DA_DUNG', 'TRANH_CHAP')
          AND (MaUuDai = @cid OR MaTin = @maTin)
      `);

    if (existingClaimRes.recordset.length > 0) {
      const ex = existingClaimRes.recordset[0];
      await tx.rollback();
      const msg =
        ex.MaUuDai === campaign.MaUuDai
          ? 'Mỗi tài khoản chỉ được sử dụng một lần cho chương trình ưu đãi này.'
          : 'Bạn đang có một mã ưu đãi khác đang giữ hoặc đối chiếu cho phòng này (mỗi giao dịch chỉ áp dụng tối đa một mã).';
      const err = new Error(msg);
      err.status = 409;
      err.code = 'VOUCHER_ALREADY_CLAIMED';
      throw err;
    }

    if (campaign.SoSuatDaGiu >= campaign.TongSoSuat) {
      await tx.rollback();
      const err = new Error('Ưu đãi tháng đầu cho chương trình này đã hết suất. Bạn vẫn có thể liên hệ chủ trọ theo giá thông thường.');
      err.status = 409;
      err.code = 'VOUCHER_OUT_OF_SLOTS';
      throw err;
    }

    const costSnapshot = calculateMonthlyCost(room, { occupantCount: 1, vehicleCount: 1, voucher: campaign });
    const baseRent = costSnapshot.totals.baseRent;
    const discountAmount = costSnapshot.totals.firstMonth.discount;
    const firstMonthRent = costSnapshot.totals.firstMonth.rentAfterDiscount;
    const fixedFees = costSnapshot.totals.fixedMonthlyFees;
    const deposit = costSnapshot.totals.deposit;

    // Hold duration (default 24h) capped at campaign KetThucLuc
    const holdMillis = (campaign.ThoiGianGiuGio || 24) * 60 * 60 * 1000;
    const holdUntilRaw = new Date(nowDate.getTime() + holdMillis);
    const campaignEnd = new Date(campaign.KetThucLuc);
    const holdUntil = holdUntilRaw < campaignEnd ? holdUntilRaw : campaignEnd;

    const updSlot = await new sql.Request(tx)
      .input('cid', sql.Int, campaign.MaUuDai)
      .query(`
        UPDATE CHUONGTRINHUUDAI
        SET SoSuatDaGiu = SoSuatDaGiu + 1, NgayCapNhat = SYSUTCDATETIME()
        WHERE MaUuDai = @cid AND SoSuatDaGiu < TongSoSuat
      `);

    if (updSlot.rowsAffected[0] !== 1) {
      await tx.rollback();
      const err = new Error('Suất ưu đãi cuối cùng vừa có người giữ. Bạn vẫn có thể liên hệ chủ trọ theo giá thông thường.');
      err.status = 409;
      err.code = 'VOUCHER_OUT_OF_SLOTS';
      throw err;
    }

    const refCode = generateReferenceCode();
    const insClaim = await new sql.Request(tx)
      .input('ref', sql.VarChar, refCode)
      .input('cid', sql.Int, campaign.MaUuDai)
      .input('maTin', sql.Int, room.MaTin)
      .input('uid', sql.Int, userId)
      .input('landlordId', sql.Int, room.MaChutro)
      .input('idem', sql.VarChar, cleanIdem)
      .input('termVer', sql.Int, campaign.PhienBanDieuKhoan || 1)
      .input('giaGoc', sql.Int, baseRent)
      .input('giam', sql.Int, discountAmount)
      .input('thangDau', sql.Int, firstMonthRent)
      .input('phiCoDinh', sql.Int, fixedFees)
      .input('tienCoc', sql.Int, deposit)
      .input('kyApDung', sql.NVarChar, campaign.KyApDung || 'Tháng thuê đầy đủ đầu tiên')
      .input('dieuKien', sql.NVarChar, campaign.MoTaDieuKien || null)
      .input('benTaiTro', sql.VarChar, campaign.BenTaiTro)
      .input('hetHan', sql.DateTime2, holdUntil)
      .query(`
        INSERT INTO YEUCAUUUDAI (
          MaThamChieu, MaUuDai, MaTin, MaNguoiThue, MaChutro, IdempotencyKey,
          TrangThai, PhienBanSoTien, PhienBanDieuKhoan,
          GiaThueGoc, SoTienGiam, GiaThueThangDau, PhiCoDinhThang, TienCocGoc,
          KyApDung, DieuKienSnapshot, BenTaiTro, HetHanGiuLuc
        )
        OUTPUT INSERTED.*
        VALUES (
          @ref, @cid, @maTin, @uid, @landlordId, @idem,
          'DANG_GIU', 1, @termVer,
          @giaGoc, @giam, @thangDau, @phiCoDinh, @tienCoc,
          @kyApDung, @dieuKien, @benTaiTro, @hetHan
        )
      `);

    const createdClaim = insClaim.recordset[0];

    await appendVoucherAudit(tx, {
      loaiDoiTuong: 'YEU_CAU',
      maDoiTuong: createdClaim.MaYeuCau,
      trangThaiCu: null,
      trangThaiMoi: 'DANG_GIU',
      nguoiThucHien: userId,
      lyDo: 'Người thuê chủ động giữ suất ưu đãi tháng đầu.',
      chiTiet: {
        maThamChieu: refCode,
        giaThueGoc: baseRent,
        soTienGiam: discountAmount,
        giaThueThangDau: firstMonthRent,
        hetHanGiuLuc: holdUntil,
      },
    });

    // Notify landlord immediately
    await new sql.Request(tx)
      .input('uid', sql.Int, room.MaChutro)
      .input('tieuDe', sql.NVarChar, 'Có yêu cầu áp dụng ưu đãi tháng đầu')
      .input(
        'noiDung',
        sql.NVarChar,
        `Mã đối chiếu ${refCode} cho phòng "${room.TieuDe}": giảm ${discountAmount.toLocaleString('vi-VN')} đ tiền thuê tháng đầu (còn ${firstMonthRent.toLocaleString('vi-VN')} đ).`
      )
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'UU_DAI', @tieuDe, @noiDung, '/landlord')
      `);

    await tx.commit();

    return {
      claim: {
        ...createdClaim,
        MaCode: campaign.MaCode,
        TenUuDai: campaign.TenUuDai,
        TenPhong: room.TieuDe,
      },
      idempotentReplay: false,
    };
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore if already rolled back
    }

    // Handle SQL unique constraint race for idempotency or duplicate user claim gracefully
    if (err.number === 2601 || err.number === 2627) {
      if (cleanIdem) {
        const retryRes = await pool
          .request()
          .input('uid', sql.Int, userId)
          .input('idem', sql.VarChar, cleanIdem)
          .query(`
            SELECT y.*, c.MaCode, c.TenUuDai, t.TieuDe AS TenPhong
            FROM YEUCAUUUDAI y
            JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
            JOIN TINDANG t ON y.MaTin = t.MaTin
            WHERE y.MaNguoiThue = @uid AND y.IdempotencyKey = @idem
          `);
        if (retryRes.recordset.length > 0) {
          return { claim: retryRes.recordset[0], idempotentReplay: true };
        }
      }
      const dupErr = new Error('Bạn đã giữ hoặc sử dụng ưu đãi này rồi.');
      dupErr.status = 409;
      dupErr.code = 'VOUCHER_ALREADY_CLAIMED';
      throw dupErr;
    }

    throw err;
  }
}

async function handleListingViolationForVouchers(pool, maTin, adminUserId, reason) {
  const tx = new sql.Transaction(pool);
  try {
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .query(`UPDATE UUDAITINDANG SET TrangThai = 'DA_GO' WHERE MaTin = @maTin AND TrangThai = 'AP_DUNG'`);

    const openClaims = await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .query(`
        SELECT MaYeuCau, TrangThai, MaNguoiThue, MaThamChieu
        FROM YEUCAUUUDAI WITH (UPDLOCK, HOLDLOCK)
        WHERE MaTin = @maTin AND TrangThai IN ('DANG_GIU', 'CHO_DOI_SOAT')
      `);

    const disputeMsg = `Tin đăng ngừng hiển thị do vi phạm (${reason || 'theo kiểm duyệt'}). Yêu cầu được chuyển quản trị viên xử lý.`;

    for (const c of openClaims.recordset) {
      await new sql.Request(tx)
        .input('id', sql.Int, c.MaYeuCau)
        .input('msg', sql.NVarChar, disputeMsg)
        .input('adminId', sql.Int, adminUserId)
        .query(`
          UPDATE YEUCAUUUDAI
          SET TrangThai = 'TRANH_CHAP', LyDoTranhChap = @msg, NguoiMoTranhChap = @adminId, NgayCapNhat = SYSUTCDATETIME()
          WHERE MaYeuCau = @id
        `);

      await appendVoucherAudit(tx, {
        loaiDoiTuong: 'YEU_CAU',
        maDoiTuong: c.MaYeuCau,
        trangThaiCu: c.TrangThai,
        trangThaiMoi: 'TRANH_CHAP',
        nguoiThucHien: adminUserId,
        lyDo: disputeMsg,
      });

      await new sql.Request(tx)
        .input('uid', sql.Int, c.MaNguoiThue)
        .input('tieuDe', sql.NVarChar, `Ưu đãi ${c.MaThamChieu} cần đối soát`)
        .input('noiDung', sql.NVarChar, disputeMsg)
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
          VALUES (@uid, 'UU_DAI', @tieuDe, @noiDung, '/profile')
        `);
    }

    await tx.commit();
    return { movedClaimsCount: openClaims.recordset.length };
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore
    }
    throw err;
  }
}

module.exports = {
  appendVoucherAudit,
  expireOverdueVoucherHolds,
  getActiveVouchersByRoomIds,
  claimVoucher,
  handleListingViolationForVouchers,
};
