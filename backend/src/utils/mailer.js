const nodemailer = require('nodemailer');
const crypto = require('crypto');
require('dotenv').config();

// In-memory capture ONLY active when explicitly running automated tests.
// Never printed to stdout/console and never returned to normal HTTP responses.
const testOtpStore = new Map();

function isTestOtpCaptureEnabled() {
  return process.env.NODE_ENV === 'test' || process.env.ENABLE_TEST_OTP_CAPTURE === 'true';
}

function getLastTestOtp(email) {
  if (!isTestOtpCaptureEnabled()) return null;
  return testOtpStore.get(String(email || '').toLowerCase()) || null;
}

function clearTestOtpStore() {
  testOtpStore.clear();
}

function hashOtp(email, loaiOTP, otpCode) {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET || 'SafeStay_OTP_HMAC_Key_Local';
  return crypto
    .createHmac('sha256', secret)
    .update(`${String(email || '').trim().toLowerCase()}:${String(loaiOTP || '')}:${String(otpCode || '').trim()}`)
    .digest('hex');
}

function verifyOtpHash(email, loaiOTP, otpCode, storedHash) {
  if (!storedHash || !otpCode) return false;
  const candidate = hashOtp(email, loaiOTP, otpCode);
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(String(storedHash), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function createTransporter() {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: parseInt(process.env.SMTP_PORT, 10) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return null;
}

async function sendOtpEmail(toEmail, otpCode, purpose = 'DANG_KY') {
  if (isTestOtpCaptureEnabled()) {
    testOtpStore.set(String(toEmail || '').toLowerCase(), {
      otpCode,
      purpose,
      sentAt: new Date().toISOString(),
    });
  }

  const transporter = createTransporter();
  if (!transporter) {
    // Do NOT log plaintext OTP to stdout/logs!
    console.log(`[SafeStay Mailer] SMTP chưa cấu hình; đã tạo yêu cầu gửi mã xác minh (${purpose}).`);
    return { delivered: false, transport: 'unconfigured' };
  }

  const isReset = purpose === 'QUEN_MAT_KHAU';
  const subject = isReset
    ? 'SafeStay - Mã xác minh khôi phục mật khẩu'
    : 'SafeStay - Mã xác minh tài khoản';

  const mailOptions = {
    from: process.env.SMTP_FROM || '"SafeStay" <no-reply@safestay.vn>',
    to: toEmail,
    subject,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; color: #0f172a;">
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #006ce4;">SafeStay</h2>
        <p style="font-size: 14px; line-height: 1.6;">
          ${isReset ? 'Bạn vừa yêu cầu đặt lại mật khẩu tài khoản SafeStay.' : 'Cảm ơn bạn đã đăng ký tài khoản SafeStay.'}
          Nhập mã xác minh bên dưới để tiếp tục:
        </p>
        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; text-align: center; margin: 18px 0;">
          <span style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">${otpCode}</span>
        </div>
        <p style="font-size: 13px; color: #475569;">
          Mã có hiệu lực trong <strong>5 phút</strong> và chỉ dùng một lần. Không chia sẻ mã này cho bất kỳ ai.
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return { delivered: true, transport: 'smtp' };
  } catch (err) {
    console.error('[SafeStay Mailer] SMTP send error:', err.message);
    return { delivered: false, transport: 'smtp_error' };
  }
}

module.exports = {
  sendOtpEmail,
  hashOtp,
  verifyOtpHash,
  getLastTestOtp,
  clearTestOtpStore,
};
