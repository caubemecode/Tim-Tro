const nodemailer = require('nodemailer');

let transporter = null;
if (process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/**
 * Send OTP Code to user email (real SMTP or console simulation)
 */
async function sendOtpEmail(email, otpCode, purpose = 'Đăng ký tài khoản') {
  console.log(`\n======================================================`);
  console.log(`[SafeStay OTP Verification] Gửi mã xác nhận cho: ${email}`);
  console.log(`Mục đích: ${purpose}`);
  console.log(`MÃ XÁC THỰC (OTP 6 số): [ ${otpCode} ] (Hiệu lực 5 phút)`);
  console.log(`======================================================\n`);

  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"SafeStay Vietnam" <no-reply@safestay.vn>',
        to: email,
        subject: `[SafeStay] Mã OTP xác thực: ${otpCode}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0284c7; text-align: center;">SafeStay - Tìm trọ an tâm, Ở ghép phù hợp</h2>
            <p>Xin chào bạn,</p>
            <p>Bạn vừa yêu cầu mã xác thực cho thao tác: <strong>${purpose}</strong>.</p>
            <div style="background-color: #f0f9ff; border: 2px dashed #0284c7; border-radius: 8px; text-align: center; padding: 15px; margin: 20px 0;">
              <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0369a1;">${otpCode}</span>
            </div>
            <p style="color: #64748b; font-size: 13px;">Mã có hiệu lực trong vòng 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8; text-align: center;">© 2026 SafeStay. Nhóm phát triển sinh viên HaUI.</p>
          </div>
        `
      });
      return { success: true, mode: 'smtp' };
    } catch (err) {
      console.warn(`[SMTP Warning] Không thể gửi qua mail server: ${err.message}. Đã ghi log OTP ra màn hình console.`);
      return { success: true, mode: 'console_fallback' };
    }
  }

  return { success: true, mode: 'console' };
}

module.exports = {
  sendOtpEmail
};
