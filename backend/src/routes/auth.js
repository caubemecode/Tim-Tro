const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getPool, sql } = require('../config/db');
const { authenticateToken, signUserToken } = require('../middleware/auth');
const { sendOtpEmail, hashOtp, verifyOtpHash, getLastTestOtp } = require('../utils/mailer');

const router = express.Router();

const OTP_EXPIRY_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OAUTH_STATE_SECRET = process.env.JWT_SECRET || 'SafeStay_SuperSecretKey_2026_HaUI_FullStack_System';

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[\s.-]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+84')) return `0${digits.slice(3)}`;
  if (digits.startsWith('84') && digits.length === 11) return `0${digits.slice(2)}`;
  return digits;
}

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

function sanitizeSafeUser(user) {
  if (!user) return null;
  const {
    MatKhauHash,
    SoLanDangNhapSai,
    KhoaDangNhapDen,
    GoogleId,
    FacebookId,
    ...rest
  } = user;
  return {
    ...rest,
    hasPassword: Boolean(MatKhauHash),
    googleLinked: Boolean(GoogleId),
    facebookLinked: Boolean(FacebookId),
  };
}

function getFrontendOrigin() {
  return (process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

function getBackendBaseUrl(req) {
  if (process.env.BACKEND_PUBLIC_URL) {
    return process.env.BACKEND_PUBLIC_URL.replace(/\/+$/, '');
  }
  if (process.env.CLIENT_URL || process.env.FRONTEND_URL) {
    return getFrontendOrigin();
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5000';
  return `${proto}://${host}`;
}

function isRealGoogleConfigured() {
  const id = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const secret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  return Boolean(id && secret && !id.startsWith('REPLACE_'));
}

function isRealFacebookConfigured() {
  const id = String(process.env.FACEBOOK_APP_ID || '').trim();
  const secret = String(process.env.FACEBOOK_APP_SECRET || '').trim();
  return Boolean(id && secret && !id.startsWith('REPLACE_'));
}

function signOAuthState(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 10 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyOAuthState(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOAuthResultHtml({ success, token, message, next = '' }) {
  const frontendOrigin = getFrontendOrigin();
  const payloadJson = JSON.stringify({
    type: 'SAFESTAY_OAUTH_RESULT',
    success: Boolean(success),
    token: token || null,
    message: message || '',
    next: next || '',
  }).replace(/</g, '\\u003c');

  const fallbackParams = new URLSearchParams();
  if (success && token) {
    fallbackParams.set('oauth_token', token);
    if (next) fallbackParams.set('next', next);
  } else if (message) {
    fallbackParams.set('oauth_error', message);
    if (next) fallbackParams.set('next', next);
  }
  const fallbackUrl = `${frontendOrigin}/login?${fallbackParams.toString()}`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Đăng nhập SafeStay</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; max-width: 380px; width: 100%; text-align: center; box-shadow: 0 4px 16px rgba(15,23,42,0.06); }
    a { color: #006ce4; text-decoration: none; font-weight: 600; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <p style="font-weight:600;margin:0 0 8px;">${escapeHtml(success ? 'Đăng nhập thành công, đang chuyển hướng...' : message || 'Chưa hoàn tất đăng nhập')}</p>
    <a href="${escapeHtml(fallbackUrl)}">Nhấn vào đây nếu trình duyệt không tự chuyển</a>
  </div>
  <script>
    (function() {
      var data = ${payloadJson};
      var targetOrigin = ${JSON.stringify(frontendOrigin)};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, targetOrigin);
          window.close();
          return;
        }
      } catch (e) {}
      window.location.replace(${JSON.stringify(fallbackUrl)});
    })();
  </script>
</body>
</html>`;
}

async function upsertOAuthUser(pool, { provider, providerUserId, email, hoTen, avatarUrl }) {
  const cleanProvider = provider === 'facebook' ? 'FACEBOOK' : 'GOOGLE';
  const idColumn = provider === 'facebook' ? 'FacebookId' : 'GoogleId';
  const cleanPid = String(providerUserId || '').trim();
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(hoTen || '').trim() || 'Thành viên SafeStay';

  if (!cleanPid || !cleanEmail) {
    const err = new Error('Không lấy được địa chỉ email từ tài khoản liên kết. Vui lòng cấp quyền email hoặc đăng nhập bằng tài khoản.');
    err.status = 400;
    throw err;
  }

  const findRes = await pool
    .request()
    .input('pid', sql.VarChar, cleanPid)
    .input('email', sql.VarChar, cleanEmail)
    .query(`
      SELECT TOP 1 *
      FROM NGUOIDUNG
      WHERE ${idColumn} = @pid OR Email = @email
      ORDER BY CASE WHEN ${idColumn} = @pid THEN 0 ELSE 1 END
    `);

  let userId;
  if (findRes.recordset.length > 0) {
    const existing = findRes.recordset[0];
    if (existing.TrangThai === 'KHOA') {
      const err = new Error('Tài khoản của bạn đang bị khóa. Vui lòng liên hệ quản trị viên.');
      err.status = 403;
      throw err;
    }

    userId = existing.MaNguoiDung;
    await pool
      .request()
      .input('id', sql.Int, userId)
      .input('pid', sql.VarChar, cleanPid)
      .input('avatar', sql.NVarChar, avatarUrl || null)
      .query(`
        UPDATE NGUOIDUNG
        SET ${idColumn} = @pid,
            EmailXacMinh = 1,
            TrangThai = CASE WHEN TrangThai = 'CHO_XAC_MINH' THEN 'HOAT_DONG' ELSE TrangThai END,
            AnhDaiDien = COALESCE(AnhDaiDien, @avatar),
            SoLanDangNhapSai = 0,
            KhoaDangNhapDen = NULL,
            NgayCapNhat = GETDATE()
        WHERE MaNguoiDung = @id
      `);
  } else {
    const ins = await pool
      .request()
      .input('hoTen', sql.NVarChar, cleanName)
      .input('email', sql.VarChar, cleanEmail)
      .input('pid', sql.VarChar, cleanPid)
      .input('avatar', sql.NVarChar, avatarUrl || null)
      .input('method', sql.VarChar, cleanProvider)
      .query(`
        INSERT INTO NGUOIDUNG (
          HoTen, Email, MatKhauHash, VaiTro, LoaiHoSo, TrangThai,
          AnhDaiDien, EmailXacMinh, HoanThienHoSo, ${idColumn}, PhuongThucDangNhap
        )
        OUTPUT INSERTED.MaNguoiDung
        VALUES (
          @hoTen, @email, NULL, 'SINHVIEN', 'SINHVIEN', 'HOAT_DONG',
          @avatar, 1, 0, @pid, @method
        )
      `);
    userId = ins.recordset[0].MaNguoiDung;
    await pool
      .request()
      .input('id', sql.Int, userId)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM SINHVIEN WHERE MaNguoiDung = @id)
          INSERT INTO SINHVIEN (MaNguoiDung) VALUES (@id)
      `);
  }

  const fresh = await pool
    .request()
    .input('id', sql.Int, userId)
    .query('SELECT * FROM NGUOIDUNG WHERE MaNguoiDung = @id');

  return fresh.recordset[0];
}

async function issueHashedOtp(pool, email, loaiOTP, userId = null) {
  const latest = await pool
    .request()
    .input('email', sql.VarChar, email)
    .input('loaiOTP', sql.VarChar, loaiOTP)
    .query(`
      SELECT TOP 1 Id, GuiLaiLuc, KhoaDenLuc
      FROM MAOTP
      WHERE Email = @email AND LoaiOTP = @loaiOTP
      ORDER BY NgayTao DESC
    `);

  const now = new Date();
  if (latest.recordset.length > 0) {
    const row = latest.recordset[0];
    if (row.KhoaDenLuc && new Date(row.KhoaDenLuc) > now) {
      const waitMins = Math.ceil((new Date(row.KhoaDenLuc) - now) / 60000);
      const err = new Error(`Bạn đã nhập sai mã quá nhiều lần. Vui lòng thử lại sau ${waitMins} phút.`);
      err.status = 429;
      throw err;
    }
    if (row.GuiLaiLuc && new Date(row.GuiLaiLuc) > now) {
      const waitSecs = Math.ceil((new Date(row.GuiLaiLuc) - now) / 1000);
      const err = new Error(`Vui lòng đợi ${waitSecs} giây trước khi yêu cầu gửi lại mã mới.`);
      err.status = 429;
      err.retryAfterSeconds = waitSecs;
      throw err;
    }
  }

  await pool
    .request()
    .input('email', sql.VarChar, email)
    .input('loaiOTP', sql.VarChar, loaiOTP)
    .query(`
      UPDATE MAOTP SET DaSuDung = 1
      WHERE Email = @email AND LoaiOTP = @loaiOTP AND DaSuDung = 0
    `);

  const otpPlain = generateSixDigitOtp();
  const otpHashed = hashOtp(email, loaiOTP, otpPlain);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);
  const resendAfter = new Date(now.getTime() + OTP_RESEND_COOLDOWN_SECONDS * 1000);

  await pool
    .request()
    .input('email', sql.VarChar, email)
    .input('maOTP', sql.VarChar, otpHashed)
    .input('loaiOTP', sql.VarChar, loaiOTP)
    .input('maNguoiDung', sql.Int, userId)
    .input('hetHan', sql.DateTime2, expiresAt)
    .input('guiLai', sql.DateTime2, resendAfter)
    .query(`
      INSERT INTO MAOTP (Email, MaOTP, LoaiOTP, MaNguoiDung, HetHanLuc, GuiLaiLuc, SoLanThu, DaSuDung)
      VALUES (@email, @maOTP, @loaiOTP, @maNguoiDung, @hetHan, @guiLai, 0, 0)
    `);

  const mailResult = await sendOtpEmail(email, otpPlain, loaiOTP);
  return { expiresAt, resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS, mailResult };
}

async function validateAndConsumeOtp(pool, email, loaiOTP, otpCode) {
  const otpResult = await pool
    .request()
    .input('email', sql.VarChar, email)
    .input('loaiOTP', sql.VarChar, loaiOTP)
    .query(`
      SELECT TOP 1 *
      FROM MAOTP
      WHERE Email = @email AND LoaiOTP = @loaiOTP AND DaSuDung = 0
      ORDER BY NgayTao DESC
    `);

  if (otpResult.recordset.length === 0) {
    return { ok: false, status: 400, message: 'Không tìm thấy mã xác minh hợp lệ. Vui lòng yêu cầu gửi lại mã mới.' };
  }

  const record = otpResult.recordset[0];
  const now = new Date();

  if (record.KhoaDenLuc && new Date(record.KhoaDenLuc) > now) {
    const waitMins = Math.ceil((new Date(record.KhoaDenLuc) - now) / 60000);
    return {
      ok: false,
      status: 429,
      message: `Mã xác minh đang bị tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau ${waitMins} phút.`,
    };
  }

  if (new Date(record.HetHanLuc) < now) {
    return { ok: false, status: 400, message: 'Mã xác minh đã hết hạn (quá 5 phút). Vui lòng bấm gửi lại mã mới.' };
  }

  const matched = verifyOtpHash(email, loaiOTP, otpCode, record.MaOTP);
  if (!matched) {
    const nextAttempts = (record.SoLanThu || 0) + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      const lockUntil = new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000);
      await pool
        .request()
        .input('id', sql.Int, record.Id)
        .input('attempts', sql.Int, nextAttempts)
        .input('lockUntil', sql.DateTime2, lockUntil)
        .query('UPDATE MAOTP SET SoLanThu = @attempts, KhoaDenLuc = @lockUntil WHERE Id = @id');

      return {
        ok: false,
        status: 429,
        message: 'Bạn đã nhập sai mã xác minh 5 lần. Vui lòng đợi 15 phút trước khi thử lại.',
      };
    }

    await pool
      .request()
      .input('id', sql.Int, record.Id)
      .input('attempts', sql.Int, nextAttempts)
      .query('UPDATE MAOTP SET SoLanThu = @attempts WHERE Id = @id');

    return {
      ok: false,
      status: 400,
      message: `Mã xác minh không chính xác. Còn ${OTP_MAX_ATTEMPTS - nextAttempts} lần thử.`,
    };
  }

  await pool
    .request()
    .input('id', sql.Int, record.Id)
    .query('UPDATE MAOTP SET DaSuDung = 1 WHERE Id = @id');

  return { ok: true, record };
}

/**
 * 0. OAUTH 2.0 ENDPOINTS (Google & Facebook + Dev Consent Sandbox when keys unset)
 */
router.get('/oauth/providers', (req, res) => {
  return res.json({
    success: true,
    google: { configured: isRealGoogleConfigured() },
    facebook: { configured: isRealFacebookConfigured() },
    localSandbox: process.env.NODE_ENV !== 'production',
  });
});

router.get('/oauth/:provider', async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  if (!['google', 'facebook'].includes(provider)) {
    return res.status(404).send('Phương thức đăng nhập không hợp lệ.');
  }

  const next = typeof req.query.next === 'string' ? req.query.next : '';
  const state = signOAuthState({ provider, next, nonce: crypto.randomBytes(8).toString('hex') });
  const callbackUrl = `${getBackendBaseUrl(req)}/api/auth/oauth/${provider}/callback`;

  if (provider === 'google' && isRealGoogleConfigured()) {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      state,
    });
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }

  if (provider === 'facebook' && isRealFacebookConfigured()) {
    const params = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    return res.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`);
  }

  if (process.env.NODE_ENV === 'production') {
    return res
      .status(503)
      .send(
        renderOAuthResultHtml({
          success: false,
          message: `Đăng nhập qua ${provider === 'google' ? 'Google' : 'Facebook'} chưa được cấu hình khóa ứng dụng trên máy chủ.`,
          next,
        })
      );
  }

  // Development OAuth Consent Window so developers/testers can sign in or link real DB roles locally
  const isGoogle = provider === 'google';
  const brandTitle = isGoogle ? 'Google' : 'Facebook';
  const accentColor = isGoogle ? '#1a73e8' : '#1877f2';

  let existingAccounts = [];
  try {
    const pool = await getPool();
    const q = await pool.request().query(`
      SELECT TOP 8 HoTen, Email, VaiTro
      FROM NGUOIDUNG
      WHERE TrangThai = 'HOAT_DONG' AND Email NOT LIKE '%.test'
      ORDER BY MaNguoiDung ASC
    `);
    existingAccounts = q.recordset;
  } catch {
    existingAccounts = [];
  }

  const roleText = (r) => (r === 'QUANTRIVIEN' ? 'Quản trị viên' : r === 'CHUTRO' ? 'Chủ trọ' : 'Khách hàng');
  const quickButtonsHtml = existingAccounts
    .map(
      (acc) => `
      <button type="button" class="acct-btn" data-email="${escapeHtml(acc.Email)}" data-name="${escapeHtml(acc.HoTen)}">
        <span class="acct-name">${escapeHtml(acc.HoTen)}</span>
        <span class="acct-meta">${escapeHtml(acc.Email)} · ${escapeHtml(roleText(acc.VaiTro))}</span>
      </button>`
    )
    .join('');

  return res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Đăng nhập bằng ${brandTitle} - SafeStay</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; color: #0f172a; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; }
    .box { background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; max-width: 430px; width: 100%; padding: 24px; box-shadow: 0 10px 25px rgba(15,23,42,0.08); }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #eff6ff; color: ${accentColor}; margin-bottom: 10px; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    p.sub { font-size: 13px; color: #475569; margin: 0 0 16px; line-height: 1.45; }
    .acct-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; max-height: 200px; overflow-y: auto; }
    .acct-btn { text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 12px; cursor: pointer; transition: border-color .15s, background .15s; }
    .acct-btn:hover { border-color: ${accentColor}; background: #eff6ff; }
    .acct-name { display: block; font-size: 13px; font-weight: 600; color: #0f172a; }
    .acct-meta { display: block; font-size: 11px; color: #64748b; margin-top: 2px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 5px; }
    input { width: 100%; height: 40px; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 13px; margin-bottom: 12px; }
    input:focus { outline: 2px solid ${accentColor}33; border-color: ${accentColor}; }
    .actions { display: flex; gap: 8px; margin-top: 4px; }
    .btn { flex: 1; height: 40px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid #cbd5e1; background: #fff; color: #334155; }
    .btn-primary { background: ${accentColor}; border-color: ${accentColor}; color: #fff; }
    .note { margin-top: 14px; padding-top: 12px; border-top: 1px solid #f1f5f9; font-size: 11px; color: #64748b; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="box">
    <span class="badge">Liên kết ${brandTitle}</span>
    <h1>Chọn tài khoản ${brandTitle}</h1>
    <p class="sub">Tiếp tục đăng nhập vào <strong>SafeStay</strong>. Nếu email trùng tài khoản sẵn có, hệ thống giữ nguyên vai trò và dữ liệu của bạn.</p>

    ${existingAccounts.length > 0 ? `<div class="acct-list">${quickButtonsHtml}</div>` : ''}

    <form method="POST" action="/api/auth/oauth/${provider}/dev-complete" id="oauthForm">
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <label for="f-email">Email ${brandTitle}</label>
      <input id="f-email" name="email" type="email" required placeholder="ten@${isGoogle ? 'gmail.com' : 'email.com'}" />
      <label for="f-name">Họ và tên hiển thị</label>
      <input id="f-name" name="hoTen" type="text" required placeholder="Nhập họ và tên" />
      <div class="actions">
        <button type="button" class="btn" onclick="window.close(); history.back();">Hủy</button>
        <button type="submit" class="btn btn-primary">Tiếp tục với ${brandTitle}</button>
      </div>
    </form>
    <div class="note">
      Môi trường phát triển nội bộ: điền <code>${isGoogle ? 'GOOGLE_CLIENT_ID' : 'FACEBOOK_APP_ID'}</code> trong <code>backend/.env</code> để chuyển sang trang xác thực chính thức của ${brandTitle}.
    </div>
  </div>
  <script>
    document.querySelectorAll('.acct-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        document.getElementById('f-email').value = btn.getAttribute('data-email');
        document.getElementById('f-name').value = btn.getAttribute('data-name');
        document.getElementById('oauthForm').submit();
      });
    });
  </script>
</body>
</html>`);
});

router.post('/oauth/:provider/dev-complete', express.urlencoded({ extended: false }), async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).send('Forbidden in production');
  }
  const provider = String(req.params.provider || '').toLowerCase();
  const statePayload = verifyOAuthState(req.body.state);
  if (!statePayload || statePayload.provider !== provider) {
    return res.status(400).send(renderOAuthResultHtml({ success: false, message: 'Phiên xác thực đã hết hạn. Vui lòng thử lại.' }));
  }

  try {
    const email = normalizeEmail(req.body.email);
    const hoTen = String(req.body.hoTen || '').trim() || email.split('@')[0];
    const syntheticId = `${provider}_dev_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 24)}`;
    const pool = await getPool();
    const user = await upsertOAuthUser(pool, {
      provider,
      providerUserId: syntheticId,
      email,
      hoTen,
      avatarUrl: null,
    });
    const token = signUserToken(user);
    return res.send(renderOAuthResultHtml({ success: true, token, next: statePayload.next }));
  } catch (err) {
    return res
      .status(err.status || 400)
      .send(renderOAuthResultHtml({ success: false, message: err.message || 'Chưa đăng nhập được.', next: statePayload.next }));
  }
});

router.get('/oauth/:provider/callback', async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  const statePayload = verifyOAuthState(req.query.state);
  if (!statePayload || statePayload.provider !== provider) {
    return res.status(400).send(renderOAuthResultHtml({ success: false, message: 'Phiên xác thực không hợp lệ hoặc đã hết hạn.' }));
  }

  if (req.query.error || !req.query.code) {
    return res.send(
      renderOAuthResultHtml({
        success: false,
        message: 'Bạn đã hủy đăng nhập hoặc chưa cấp quyền truy cập.',
        next: statePayload.next,
      })
    );
  }

  const callbackUrl = `${getBackendBaseUrl(req)}/api/auth/oauth/${provider}/callback`;

  try {
    let profile;
    if (provider === 'google') {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(req.query.code),
          client_id: process.env.GOOGLE_CLIENT_ID.trim(),
          client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
          redirect_uri: callbackUrl,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenResp.json();
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error('Không đổi được mã xác thực từ Google.');
      }
      const userResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const u = await userResp.json();
      profile = {
        provider: 'google',
        providerUserId: u.sub,
        email: u.email,
        hoTen: u.name || u.given_name,
        avatarUrl: u.picture || null,
      };
    } else {
      const tokenParams = new URLSearchParams({
        client_id: process.env.FACEBOOK_APP_ID.trim(),
        client_secret: process.env.FACEBOOK_APP_SECRET.trim(),
        redirect_uri: callbackUrl,
        code: String(req.query.code),
      });
      const tokenResp = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?${tokenParams.toString()}`);
      const tokenData = await tokenResp.json();
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error('Không đổi được mã xác thực từ Facebook.');
      }
      const fbResp = await fetch(
        `https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(tokenData.access_token)}`
      );
      const fbUser = await fbResp.json();
      profile = {
        provider: 'facebook',
        providerUserId: fbUser.id,
        email: fbUser.email,
        hoTen: fbUser.name,
        avatarUrl: fbUser.picture?.data?.url || null,
      };
    }

    const pool = await getPool();
    const user = await upsertOAuthUser(pool, profile);
    const jwtToken = signUserToken(user);
    return res.send(renderOAuthResultHtml({ success: true, token: jwtToken, next: statePayload.next }));
  } catch (err) {
    console.error(`[OAuth ${provider} Callback Error]`, err.message);
    return res
      .status(err.status || 400)
      .send(renderOAuthResultHtml({ success: false, message: err.message || 'Chưa hoàn tất đăng nhập.', next: statePayload.next }));
  }
});

// Direct token verification endpoints for Google/Facebook SDK clients
router.post('/google', async (req, res) => {
  try {
    const idToken = String(req.body.idToken || req.body.credential || '').trim();
    if (!idToken) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin xác thực Google.' });
    }
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    const payload = await resp.json();
    if (!resp.ok || !payload.sub || !payload.email) {
      return res.status(401).json({ success: false, message: 'Phiên xác thực Google không hợp lệ.' });
    }
    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID.trim()) {
      return res.status(401).json({ success: false, message: 'Mã ứng dụng Google không khớp.' });
    }

    const pool = await getPool();
    const user = await upsertOAuthUser(pool, {
      provider: 'google',
      providerUserId: payload.sub,
      email: payload.email,
      hoTen: payload.name,
      avatarUrl: payload.picture || null,
    });
    const token = signUserToken(user);
    return res.json({ success: true, token, user: sanitizeSafeUser(user), message: 'Đăng nhập bằng Google thành công.' });
  } catch (err) {
    return res.status(err.status || 500).json({ success: false, message: err.message || 'Chưa đăng nhập được qua Google.' });
  }
});

router.post('/facebook', async (req, res) => {
  try {
    const accessToken = String(req.body.accessToken || '').trim();
    if (!accessToken) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin xác thực Facebook.' });
    }
    const resp = await fetch(
      `https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`
    );
    const fbUser = await resp.json();
    if (!resp.ok || !fbUser.id) {
      return res.status(401).json({ success: false, message: 'Phiên xác thực Facebook không hợp lệ.' });
    }

    const pool = await getPool();
    const user = await upsertOAuthUser(pool, {
      provider: 'facebook',
      providerUserId: fbUser.id,
      email: fbUser.email,
      hoTen: fbUser.name,
      avatarUrl: fbUser.picture?.data?.url || null,
    });
    const token = signUserToken(user);
    return res.json({ success: true, token, user: sanitizeSafeUser(user), message: 'Đăng nhập bằng Facebook thành công.' });
  } catch (err) {
    return res.status(err.status || 500).json({ success: false, message: err.message || 'Chưa đăng nhập được qua Facebook.' });
  }
});

/**
 * 1. POST /api/auth/register
 * Public registration ALWAYS creates a SINHVIEN ("Khách hàng") account.
 */
router.post('/register', async (req, res) => {
  try {
    const hoTen = String(req.body.hoTen || '').trim();
    const email = normalizeEmail(req.body.email);
    const tenDangNhap = normalizeUsername(req.body.tenDangNhap);
    const soDienThoai = normalizePhone(req.body.soDienThoai);
    const matKhau = String(req.body.matKhau || '');

    if (!hoTen || !email || !matKhau) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Địa chỉ email không đúng định dạng.',
      });
    }

    if (tenDangNhap && !/^[a-z0-9._-]{3,40}$/.test(tenDangNhap)) {
      return res.status(400).json({
        success: false,
        message: 'Tên tài khoản gồm 3–40 ký tự chữ thường, số, dấu chấm hoặc gạch dưới.',
      });
    }

    if (soDienThoai && !/^0\d{8,10}$/.test(soDienThoai)) {
      return res.status(400).json({
        success: false,
        message: 'Số điện thoại không hợp lệ (ví dụ: 0988776655).',
      });
    }

    if (matKhau.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu phải có ít nhất 6 ký tự.',
      });
    }

    const pool = await getPool();

    const existing = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT MaNguoiDung, TrangThai FROM NGUOIDUNG WHERE Email = @email');

    if (existing.recordset.length > 0) {
      const existingUser = existing.recordset[0];
      if (existingUser.TrangThai === 'CHO_XAC_MINH') {
        try {
          const otpInfo = await issueHashedOtp(pool, email, 'DANG_KY', existingUser.MaNguoiDung);
          return res.status(200).json({
            success: true,
            requiresOtp: true,
            email,
            resendCooldownSeconds: otpInfo.resendCooldownSeconds,
            message: 'Email này đã đăng ký nhưng chưa xác minh. Đã gửi lại mã xác minh mới tới email của bạn.',
          });
        } catch (cooldownErr) {
          return res.status(cooldownErr.status || 429).json({
            success: false,
            requiresOtp: true,
            email,
            message: cooldownErr.message,
          });
        }
      }

      return res.status(409).json({
        success: false,
        message: 'Email này đã được đăng ký. Bạn hãy đăng nhập hoặc chọn Quên mật khẩu.',
      });
    }

    if (tenDangNhap) {
      const dupUsername = await pool
        .request()
        .input('u', sql.VarChar, tenDangNhap)
        .query('SELECT 1 AS ok FROM NGUOIDUNG WHERE TenDangNhap = @u');
      if (dupUsername.recordset.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Tên tài khoản này đã có người sử dụng. Vui lòng chọn tên khác.',
        });
      }
    }

    if (soDienThoai) {
      const dupPhone = await pool
        .request()
        .input('p', sql.VarChar, soDienThoai)
        .query('SELECT 1 AS ok FROM NGUOIDUNG WHERE SoDienThoai = @p');
      if (dupPhone.recordset.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Số điện thoại này đã gắn với một tài khoản khác.',
        });
      }
    }

    const matKhauHash = await bcrypt.hash(matKhau, 10);
    const role = 'SINHVIEN';

    const insertResult = await pool
      .request()
      .input('hoTen', sql.NVarChar, hoTen)
      .input('email', sql.VarChar, email)
      .input('tenDangNhap', sql.VarChar, tenDangNhap || null)
      .input('soDienThoai', sql.VarChar, soDienThoai || null)
      .input('matKhauHash', sql.VarChar, matKhauHash)
      .input('vaiTro', sql.VarChar, role)
      .query(`
        INSERT INTO NGUOIDUNG (
          HoTen, Email, TenDangNhap, SoDienThoai, MatKhauHash,
          VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, HoanThienHoSo, PhuongThucDangNhap
        )
        OUTPUT INSERTED.MaNguoiDung
        VALUES (
          @hoTen, @email, @tenDangNhap, @soDienThoai, @matKhauHash,
          @vaiTro, 'SINHVIEN', 'CHO_XAC_MINH', 0, 0, 'TAI_KHOAN'
        )
      `);

    const newUserId = insertResult.recordset[0].MaNguoiDung;

    await pool
      .request()
      .input('maNguoiDung', sql.Int, newUserId)
      .query('INSERT INTO SINHVIEN (MaNguoiDung) VALUES (@maNguoiDung)');

    const otpInfo = await issueHashedOtp(pool, email, 'DANG_KY', newUserId);

    return res.status(201).json({
      success: true,
      requiresOtp: true,
      email,
      resendCooldownSeconds: otpInfo.resendCooldownSeconds,
      message: 'Đăng ký thành công. Vui lòng nhập mã xác minh 6 chữ số đã gửi tới email của bạn (có hiệu lực 5 phút).',
    });
  } catch (err) {
    console.error('[Auth Register Error]', err.message);
    return res.status(err.status || 500).json({
      success: false,
      message: err.status ? err.message : 'Chưa tạo được tài khoản lúc này. Vui lòng thử lại.',
    });
  }
});

/**
 * 2. POST /api/auth/verify-otp
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otpCode = String(req.body.otpCode || '').trim();

    if (!email || !otpCode) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email và mã xác minh.' });
    }

    const pool = await getPool();
    const check = await validateAndConsumeOtp(pool, email, 'DANG_KY', otpCode);
    if (!check.ok) {
      return res.status(check.status).json({ success: false, message: check.message });
    }

    await pool
      .request()
      .input('email', sql.VarChar, email)
      .query(`
        UPDATE NGUOIDUNG
        SET TrangThai = 'HOAT_DONG', EmailXacMinh = 1, NgayCapNhat = GETDATE()
        WHERE Email = @email AND TrangThai = 'CHO_XAC_MINH'
      `);

    const userRes = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT * FROM NGUOIDUNG WHERE Email = @email');

    const user = userRes.recordset[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }
    if (user.TrangThai === 'KHOA') {
      return res.status(403).json({ success: false, message: 'Tài khoản này đang bị khóa.' });
    }

    const token = signUserToken(user);

    return res.json({
      success: true,
      message: 'Xác minh email thành công.',
      token,
      user: sanitizeSafeUser(user),
    });
  } catch (err) {
    console.error('[Verify OTP Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xác minh được mã. Vui lòng thử lại.' });
  }
});

/**
 * 3. POST /api/auth/resend-otp
 */
router.post('/resend-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const loaiOTP = req.body.loaiOTP === 'QUEN_MAT_KHAU' ? 'QUEN_MAT_KHAU' : 'DANG_KY';

    if (!email) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email.' });
    }

    const pool = await getPool();
    const userRes = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT MaNguoiDung, TrangThai FROM NGUOIDUNG WHERE Email = @email');

    if (userRes.recordset.length === 0) {
      if (loaiOTP === 'QUEN_MAT_KHAU') {
        return res.json({
          success: true,
          resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
          message: 'Nếu email tồn tại trong hệ thống, mã xác minh đã được gửi.',
        });
      }
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản với email này.' });
    }

    const user = userRes.recordset[0];
    if (user.TrangThai === 'KHOA') {
      return res.status(403).json({ success: false, message: 'Tài khoản đang bị khóa.' });
    }

    const otpInfo = await issueHashedOtp(pool, email, loaiOTP, user.MaNguoiDung);
    return res.json({
      success: true,
      resendCooldownSeconds: otpInfo.resendCooldownSeconds,
      message: 'Đã gửi mã xác minh mới tới email của bạn (có hiệu lực 5 phút).',
    });
  } catch (err) {
    return res.status(err.status || 500).json({
      success: false,
      retryAfterSeconds: err.retryAfterSeconds,
      message: err.status ? err.message : 'Chưa gửi lại được mã xác minh. Thử lại sau.',
    });
  }
});

router.post('/login', async (req, res) => {
  try {
    const rawIdentifier = String(req.body.taiKhoan || req.body.email || '').trim();
    const matKhau = String(req.body.matKhau || '');

    if (!rawIdentifier || !matKhau) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tài khoản (email, số điện thoại hoặc tên đăng nhập) và mật khẩu.' });
    }

    const lowerId = rawIdentifier.toLowerCase();
    const normalizedPhone = normalizePhone(rawIdentifier);

    const pool = await getPool();
    const result = await pool
      .request()
      .input('loginLower', sql.VarChar, lowerId)
      .input('loginPhone', sql.VarChar, normalizedPhone)
      .query(`
        SELECT TOP 1 *
        FROM NGUOIDUNG
        WHERE LOWER(Email) = @loginLower
           OR LOWER(TenDangNhap) = @loginLower
           OR (@loginPhone <> '' AND SoDienThoai = @loginPhone)
      `);

    if (result.recordset.length === 0) {
      return res.status(401).json({ success: false, message: 'Tài khoản hoặc mật khẩu chưa chính xác.' });
    }

    const user = result.recordset[0];
    const now = new Date();

    if (user.TrangThai === 'KHOA') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
      });
    }

    if (user.KhoaDangNhapDen && new Date(user.KhoaDangNhapDen) > now) {
      const waitMins = Math.ceil((new Date(user.KhoaDangNhapDen) - now) / 60000);
      return res.status(429).json({
        success: false,
        code: 'LOGIN_LOCKED',
        message: `Tài khoản tạm khóa do nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau ${waitMins} phút.`,
      });
    }

    if (!user.MatKhauHash) {
      return res.status(400).json({
        success: false,
        code: 'OAUTH_ONLY_ACCOUNT',
        message: 'Tài khoản này được tạo bằng Google hoặc Facebook và chưa đặt mật khẩu riêng. Hãy đăng nhập qua Google/Facebook hoặc chọn Quên mật khẩu để tạo mật khẩu.',
      });
    }

    const isMatch = await bcrypt.compare(matKhau, user.MatKhauHash);
    if (!isMatch) {
      const nextFails = (user.SoLanDangNhapSai || 0) + 1;
      if (nextFails >= OTP_MAX_ATTEMPTS) {
        const lockUntil = new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000);
        await pool
          .request()
          .input('id', sql.Int, user.MaNguoiDung)
          .input('lockUntil', sql.DateTime2, lockUntil)
          .query('UPDATE NGUOIDUNG SET SoLanDangNhapSai = 0, KhoaDangNhapDen = @lockUntil WHERE MaNguoiDung = @id');

        return res.status(429).json({
          success: false,
          code: 'LOGIN_LOCKED',
          message: 'Bạn đã nhập sai mật khẩu 5 lần. Tài khoản tạm khóa 15 phút để bảo vệ an toàn.',
        });
      }

      await pool
        .request()
        .input('id', sql.Int, user.MaNguoiDung)
        .input('fails', sql.Int, nextFails)
        .query('UPDATE NGUOIDUNG SET SoLanDangNhapSai = @fails WHERE MaNguoiDung = @id');

      return res.status(401).json({
        success: false,
        message: `Tài khoản hoặc mật khẩu chưa chính xác. Còn ${OTP_MAX_ATTEMPTS - nextFails} lần thử.`,
      });
    }

    if (user.TrangThai === 'CHO_XAC_MINH') {
      return res.status(403).json({
        success: false,
        requiresOtp: true,
        email: user.Email,
        message: 'Tài khoản chưa xác minh email. Vui lòng nhập mã xác minh đã gửi tới email của bạn.',
      });
    }

    await pool
      .request()
      .input('id', sql.Int, user.MaNguoiDung)
      .query('UPDATE NGUOIDUNG SET SoLanDangNhapSai = 0, KhoaDangNhapDen = NULL WHERE MaNguoiDung = @id');

    const token = signUserToken(user);

    return res.json({
      success: true,
      message: 'Đăng nhập thành công.',
      token,
      user: sanitizeSafeUser(user),
    });
  } catch (err) {
    console.error('[Auth Login Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa thể đăng nhập lúc này. Vui lòng thử lại.' });
  }
});

/**
 * 5. POST /api/auth/forgot-password
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập đúng địa chỉ email.' });
    }

    const pool = await getPool();
    const userRes = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT MaNguoiDung, TrangThai FROM NGUOIDUNG WHERE Email = @email');

    if (userRes.recordset.length > 0 && userRes.recordset[0].TrangThai !== 'KHOA') {
      await issueHashedOtp(pool, email, 'QUEN_MAT_KHAU', userRes.recordset[0].MaNguoiDung);
    }

    return res.json({
      success: true,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      message: 'Nếu email này có tài khoản trên SafeStay, mã xác minh khôi phục mật khẩu đã được gửi (hiệu lực 5 phút).',
    });
  } catch (err) {
    return res.status(err.status || 500).json({
      success: false,
      retryAfterSeconds: err.retryAfterSeconds,
      message: err.status ? err.message : 'Chưa gửi được yêu cầu khôi phục mật khẩu. Vui lòng thử lại.',
    });
  }
});

/**
 * 6. POST /api/auth/reset-password
 */
router.post('/reset-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otpCode = String(req.body.otpCode || '').trim();
    const matKhauMoi = String(req.body.matKhauMoi || '');

    if (!email || !otpCode || !matKhauMoi) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập email, mã xác minh và mật khẩu mới.',
      });
    }

    if (matKhauMoi.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới phải có ít nhất 6 ký tự.',
      });
    }

    const pool = await getPool();
    const userRes = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT MaNguoiDung, TrangThai FROM NGUOIDUNG WHERE Email = @email');

    if (userRes.recordset.length === 0) {
      return res.status(400).json({ success: false, message: 'Mã xác minh không hợp lệ.' });
    }
    if (userRes.recordset[0].TrangThai === 'KHOA') {
      return res.status(403).json({ success: false, message: 'Tài khoản này đang bị khóa.' });
    }

    const check = await validateAndConsumeOtp(pool, email, 'QUEN_MAT_KHAU', otpCode);
    if (!check.ok) {
      return res.status(check.status).json({ success: false, message: check.message });
    }

    const newHash = await bcrypt.hash(matKhauMoi, 10);
    await pool
      .request()
      .input('id', sql.Int, userRes.recordset[0].MaNguoiDung)
      .input('hash', sql.VarChar, newHash)
      .query(`
        UPDATE NGUOIDUNG
        SET MatKhauHash = @hash,
            SoLanDangNhapSai = 0,
            KhoaDangNhapDen = NULL,
            TrangThai = CASE WHEN TrangThai = 'CHO_XAC_MINH' THEN 'HOAT_DONG' ELSE TrangThai END,
            EmailXacMinh = 1,
            NgayCapNhat = GETDATE()
        WHERE MaNguoiDung = @id
      `);

    return res.json({
      success: true,
      message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
    });
  } catch (err) {
    console.error('[Reset Password Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa đặt lại được mật khẩu. Vui lòng thử lại.' });
  }
});

/**
 * 7. GET /api/auth/me
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const userRes = await pool
      .request()
      .input('id', sql.Int, req.user.userId)
      .query(`
        SELECT u.MaNguoiDung, u.HoTen, u.Email, u.TenDangNhap, u.SoDienThoai, u.VaiTro, u.LoaiHoSo,
               u.TrangThai, u.AnhDaiDien, u.EmailXacMinh, u.HoanThienHoSo, u.PhienBanQuyen, u.NgayTao,
               u.PhuongThucDangNhap, u.MatKhauHash, u.GoogleId, u.FacebookId,
               sv.MaSinhVien, sv.TruongHoc, sv.NganhHoc, sv.NamHoc, sv.DaXacMinh AS SinhVienXacMinh,
               ct.SoCCCD, ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh, ct.TongSoDanhGia
        FROM NGUOIDUNG u
        LEFT JOIN SINHVIEN sv ON u.MaNguoiDung = sv.MaNguoiDung
        LEFT JOIN CHUTRO ct ON u.MaNguoiDung = ct.MaNguoiDung
        WHERE u.MaNguoiDung = @id
      `);

    if (userRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const rawUser = userRes.recordset[0];
    const latestReqRes = await pool
      .request()
      .input('id', sql.Int, req.user.userId)
      .query(`
        SELECT TOP 1 Id AS MaYeuCau, Id, TrangThai, SoCCCD, DiaChiNhaTro, SoDienThoaiLienHe, GhiChu, LyDoTuChoi, NgayTao, NgayDuyet AS NgayXuLy
        FROM YEUCAUXACMINH
        WHERE MaNguoiDung = @id AND LoaiXacMinh = 'CHUTRO'
        ORDER BY NgayTao DESC
      `);

    const freshToken = signUserToken(rawUser);

    return res.json({
      success: true,
      token: freshToken,
      user: sanitizeSafeUser(rawUser),
      landlordRequest: latestReqRes.recordset[0] || null,
    });
  } catch (err) {
    console.error('[Auth Me Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được hồ sơ tài khoản.' });
  }
});

/**
 * 8. PUT /api/auth/profile
 */
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const hoTen = String(req.body.hoTen || '').trim();
    const soDienThoai = normalizePhone(req.body.soDienThoai);
    const tenDangNhap = normalizeUsername(req.body.tenDangNhap);
    const loaiHoSo = ['SINHVIEN', 'NGUOI_DI_LAM', 'KHAC'].includes(req.body.loaiHoSo)
      ? req.body.loaiHoSo
      : 'SINHVIEN';
    const anhDaiDien = req.body.anhDaiDien ? String(req.body.anhDaiDien).trim() : null;
    const { maSinhVien, truongHoc, nganhHoc, namHoc, soCCCD } = req.body;

    if (!hoTen) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập họ và tên.' });
    }
    if (tenDangNhap && !/^[a-z0-9._-]{3,40}$/.test(tenDangNhap)) {
      return res.status(400).json({
        success: false,
        message: 'Tên tài khoản gồm 3–40 ký tự chữ thường, số, dấu chấm hoặc gạch dưới.',
      });
    }
    if (soDienThoai && !/^0\d{8,10}$/.test(soDienThoai)) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ (ví dụ: 0988776655).' });
    }

    const pool = await getPool();

    if (tenDangNhap) {
      const dupU = await pool
        .request()
        .input('u', sql.VarChar, tenDangNhap)
        .input('id', sql.Int, req.user.userId)
        .query('SELECT 1 AS ok FROM NGUOIDUNG WHERE TenDangNhap = @u AND MaNguoiDung <> @id');
      if (dupU.recordset.length > 0) {
        return res.status(409).json({ success: false, message: 'Tên tài khoản này đã có người sử dụng.' });
      }
    }

    if (soDienThoai) {
      const dupP = await pool
        .request()
        .input('p', sql.VarChar, soDienThoai)
        .input('id', sql.Int, req.user.userId)
        .query('SELECT 1 AS ok FROM NGUOIDUNG WHERE SoDienThoai = @p AND MaNguoiDung <> @id');
      if (dupP.recordset.length > 0) {
        return res.status(409).json({ success: false, message: 'Số điện thoại này đã gắn với tài khoản khác.' });
      }
    }

    await pool
      .request()
      .input('id', sql.Int, req.user.userId)
      .input('hoTen', sql.NVarChar, hoTen)
      .input('tenDangNhap', sql.VarChar, tenDangNhap || null)
      .input('sdt', sql.VarChar, soDienThoai || null)
      .input('loaiHoSo', sql.VarChar, loaiHoSo)
      .input('anh', sql.NVarChar, anhDaiDien)
      .query(`
        UPDATE NGUOIDUNG
        SET HoTen = @hoTen,
            TenDangNhap = COALESCE(@tenDangNhap, TenDangNhap),
            SoDienThoai = @sdt,
            LoaiHoSo = @loaiHoSo,
            AnhDaiDien = COALESCE(@anh, AnhDaiDien),
            HoanThienHoSo = 1,
            NgayCapNhat = GETDATE()
        WHERE MaNguoiDung = @id
      `);

    if (req.user.VaiTro === 'SINHVIEN') {
      await pool
        .request()
        .input('id', sql.Int, req.user.userId)
        .input('msv', sql.VarChar, maSinhVien || null)
        .input('truong', sql.NVarChar, truongHoc || null)
        .input('nganh', sql.NVarChar, nganhHoc || null)
        .input('nam', sql.Int, namHoc ? parseInt(namHoc, 10) : null)
        .query(`
          IF EXISTS (SELECT 1 FROM SINHVIEN WHERE MaNguoiDung = @id)
            UPDATE SINHVIEN SET MaSinhVien = @msv, TruongHoc = @truong, NganhHoc = @nganh, NamHoc = @nam WHERE MaNguoiDung = @id
          ELSE
            INSERT INTO SINHVIEN (MaNguoiDung, MaSinhVien, TruongHoc, NganhHoc, NamHoc) VALUES (@id, @msv, @truong, @nganh, @nam)
        `);
    } else if (req.user.VaiTro === 'CHUTRO' && soCCCD) {
      await pool
        .request()
        .input('id', sql.Int, req.user.userId)
        .input('cccd', sql.VarChar, String(soCCCD).trim())
        .query(`
          IF EXISTS (SELECT 1 FROM CHUTRO WHERE MaNguoiDung = @id)
            UPDATE CHUTRO SET SoCCCD = @cccd WHERE MaNguoiDung = @id
          ELSE
            INSERT INTO CHUTRO (MaNguoiDung, SoCCCD) VALUES (@id, @cccd)
        `);
    }

    return res.json({ success: true, message: 'Đã lưu cập nhật hồ sơ thành công.' });
  } catch (err) {
    console.error('[Profile Update Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa lưu được hồ sơ. Vui lòng thử lại.' });
  }
});

/**
 * 8b. PUT /api/auth/password
 * Allows any signed-in user (Khách hàng, Chủ trọ, Quản trị viên) to change password
 * or set an initial password if they signed up via Google/Facebook.
 */
router.put('/password', authenticateToken, async (req, res) => {
  try {
    const matKhauHienTai = String(req.body.matKhauHienTai || '');
    const matKhauMoi = String(req.body.matKhauMoi || '');

    if (!matKhauMoi || matKhauMoi.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }

    const pool = await getPool();
    const cur = await pool
      .request()
      .input('id', sql.Int, req.user.userId)
      .query('SELECT MatKhauHash FROM NGUOIDUNG WHERE MaNguoiDung = @id');

    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const existingHash = cur.recordset[0].MatKhauHash;
    if (existingHash) {
      if (!matKhauHienTai) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập mật khẩu hiện tại.' });
      }
      const ok = await bcrypt.compare(matKhauHienTai, existingHash);
      if (!ok) {
        return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại chưa chính xác.' });
      }
    }

    const newHash = await bcrypt.hash(matKhauMoi, 10);
    await pool
      .request()
      .input('id', sql.Int, req.user.userId)
      .input('hash', sql.VarChar, newHash)
      .query(`
        UPDATE NGUOIDUNG
        SET MatKhauHash = @hash,
            NgayCapNhat = GETDATE()
        WHERE MaNguoiDung = @id
      `);

    return res.json({
      success: true,
      message: existingHash ? 'Đã đổi mật khẩu thành công.' : 'Đã thiết lập mật khẩu đăng nhập cho tài khoản.',
    });
  } catch (err) {
    console.error('[Change Password Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được mật khẩu. Vui lòng thử lại.' });
  }
});

/**
 * 9. POST /api/auth/request-landlord
 */
router.post('/request-landlord', authenticateToken, async (req, res) => {
  try {
    if (req.user.VaiTro === 'CHUTRO') {
      return res.status(400).json({ success: false, message: 'Tài khoản của bạn đã có quyền chủ trọ.' });
    }
    if (req.user.VaiTro === 'QUANTRIVIEN') {
      return res.status(400).json({ success: false, message: 'Tài khoản quản trị viên không chuyển sang chủ trọ.' });
    }

    const rawHoTen = req.body.hoTenChuTro !== undefined ? req.body.hoTenChuTro : req.body.hoTen;
    const hasExplicitName = rawHoTen !== undefined;
    const hoTenChuTro = hasExplicitName ? String(rawHoTen || '').trim() : String(req.user.HoTen || '').trim();
    const soCCCD = String(req.body.soCCCD || '').trim();
    const soDienThoaiLienHe = normalizePhone(req.body.soDienThoaiLienHe);
    const diaChiNhaTro = String(req.body.diaChiNhaTro || '').trim();
    const ghiChu = String(req.body.ghiChu || '').trim();

    if (!hoTenChuTro || hoTenChuTro.length < 2 || hoTenChuTro.length > 120) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ họ và tên chủ trọ theo CCCD.' });
    }
    if (!soCCCD || !/^\d{9,12}$/.test(soCCCD)) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập số CCCD hợp lệ (9 đến 12 chữ số).' });
    }
    if (!soDienThoaiLienHe) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập số điện thoại liên hệ của chủ nhà.' });
    }
    if (!diaChiNhaTro || diaChiNhaTro.length < 6) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập địa chỉ nhà trọ dự kiến cho thuê.' });
    }

    const pool = await getPool();

    const pending = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .query(`
        SELECT Id FROM YEUCAUXACMINH
        WHERE MaNguoiDung = @uid AND LoaiXacMinh = 'CHUTRO' AND TrangThai = 'CHO_DUYET'
      `);

    if (pending.recordset.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Bạn đã gửi hồ sơ đăng ký chủ trọ và đang chờ quản trị viên xét duyệt.',
      });
    }

    const ins = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .input('fullName', sql.NVarChar, hoTenChuTro)
      .input('cccd', sql.VarChar, soCCCD)
      .input('phone', sql.VarChar, soDienThoaiLienHe)
      .input('address', sql.NVarChar, diaChiNhaTro)
      .input('note', sql.NVarChar, ghiChu || null)
      .query(`
        INSERT INTO YEUCAUXACMINH (MaNguoiDung, LoaiXacMinh, TrangThai, HoTenChuTro, SoCCCD, SoDienThoaiLienHe, DiaChiNhaTro, GhiChu)
        OUTPUT INSERTED.*, INSERTED.Id AS MaYeuCau
        VALUES (@uid, 'CHUTRO', 'CHO_DUYET', @fullName, @cccd, @phone, @address, @note)
      `);

    // Notify admins so they see it immediately in their notification bell
    const admins = await pool.request().query("SELECT MaNguoiDung FROM NGUOIDUNG WHERE VaiTro = 'QUANTRIVIEN' AND TrangThai = 'HOAT_DONG'");
    for (const adm of admins.recordset) {
      await pool
        .request()
        .input('uid', sql.Int, adm.MaNguoiDung)
        .input('title', sql.NVarChar, 'Hồ sơ đăng ký chủ trọ mới')
        .input('body', sql.NVarChar, `${hoTenChuTro} vừa gửi hồ sơ đăng ký cho thuê nhà tại ${diaChiNhaTro}.`)
        .input('link', sql.NVarChar, '/admin')
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
          VALUES (@uid, @title, @body, 'HE_THONG', @link)
        `);
    }

    return res.status(201).json({
      success: true,
      request: ins.recordset[0],
      message: 'Đã gửi hồ sơ đăng ký làm chủ trọ. Quản trị viên sẽ kiểm tra và phản hồi.',
    });
  } catch (err) {
    console.error('[Request Landlord Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được yêu cầu. Vui lòng thử lại.' });
  }
});

/**
 * 10. GET /api/auth/landlord-request
 */
router.get('/landlord-request', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .query(`
        SELECT TOP 5 Id AS MaYeuCau, Id, TrangThai, SoCCCD, SoDienThoaiLienHe, DiaChiNhaTro, GhiChu, LyDoTuChoi, NgayTao, NgayDuyet AS NgayXuLy
        FROM YEUCAUXACMINH
        WHERE MaNguoiDung = @uid AND LoaiXacMinh = 'CHUTRO'
        ORDER BY NgayTao DESC
      `);

    return res.json({
      success: true,
      latest: result.recordset[0] || null,
      history: result.recordset,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được trạng thái yêu cầu.' });
  }
});

/**
 * Test-only helper endpoint strictly gated behind NODE_ENV=test / ENABLE_TEST_OTP_CAPTURE=true.
 */
router.get('/_test/last-otp', (req, res) => {
  if (process.env.NODE_ENV !== 'test' && process.env.ENABLE_TEST_OTP_CAPTURE !== 'true') {
    return res.status(404).json({ success: false, message: 'Not found' });
  }
  const email = normalizeEmail(req.query.email);
  const entry = getLastTestOtp(email);
  if (!entry) {
    return res.status(404).json({ success: false, message: 'No OTP recorded for this email' });
  }
  return res.json({ success: true, ...entry });
});

module.exports = router;
