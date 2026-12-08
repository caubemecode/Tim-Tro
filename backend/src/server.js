const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const os = require('os');
const { initChatSocket } = require('./sockets/chatSocket');
const { getPool } = require('./config/db');
const { expireOverdueVoucherHolds } = require('./services/voucherService');

const authRoutes = require('./routes/auth');
const roomsRoutes = require('./routes/rooms');
const landlordRoutes = require('./routes/landlord');
const adminRoutes = require('./routes/admin');
const appointmentsRoutes = require('./routes/appointments');
const roommatesRoutes = require('./routes/roommates');
const chatbotRoutes = require('./routes/chatbot');
const communityRoutes = require('./routes/community');
const mapsRoutes = require('./routes/maps');
const categoriesRoutes = require('./routes/categories');
const transactionsRoutes = require('./routes/transactions');
const vouchersRoutes = require('./routes/vouchers');
const messagesRoutes = require('./routes/messages');
const notificationsRoutes = require('./routes/notifications');

const app = express();
const server = http.createServer(app);

// Khởi tạo kết nối thời gian thực Socket.IO
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
app.set('io', io);
initChatSocket(io);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 2000 : 400,
  message: { success: false, message: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.' },
});
app.use('/api/', generalLimiter);

// Kiểm tra trạng thái máy chủ và cơ sở dữ liệu
app.get('/api/health', async (req, res) => {
  try {
    await getPool();
    return res.json({
      status: 'UP',
      system: 'SafeStay API',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      status: 'DOWN',
      system: 'SafeStay API',
      database: 'disconnected',
    });
  }
});

// Đăng ký các nhóm API chính
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/landlord', landlordRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/roommates', roommatesRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/maps', mapsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/vouchers', vouchersRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/notifications', notificationsRoutes);

app.use((err, req, res, next) => {
  console.error('[SafeStay Unhandled Error]', err.message);
  res.status(500).json({
    success: false,
    message: 'Hệ thống đang gặp gián đoạn. Vui lòng thử lại sau.',
  });
});

const PORT = parseInt(process.env.PORT, 10) || 5000;

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    if (/vethernet|wsl|docker|hyper-v|loopback|vmware|virtualbox/i.test(name)) continue;
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return null;
}

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', async () => {
    const lanIp = getLocalLanIp();
    console.log(`SafeStay Backend API dang chay tai http://localhost:${PORT}`);
    if (lanIp) {
      console.log(`Dia chi mang LAN: http://${lanIp}:${PORT} (Web Mobile: http://${lanIp}:3000)`);
    }

    try {
      await getPool();
      await expireOverdueVoucherHolds();
    } catch (e) {
      console.error('Canh bao ket noi SQL Server:', e.message);
    }

    // Quét giải phóng mã ưu đãi quá hạn giữ
    const expiryTimer = setInterval(() => {
      expireOverdueVoucherHolds().catch((e) => console.warn('[Voucher Expiry Job]', e.message));
    }, 5 * 60 * 1000);
    if (expiryTimer.unref) expiryTimer.unref();
  });
}

module.exports = { app, server, io };
