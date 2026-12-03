const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { initChatSocket } = require('./sockets/chatSocket');
const { getPool } = require('./config/db');
const { expireOverdueVoucherHolds } = require('./services/voucherService');

// Routes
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

// Socket.IO with authenticated chat handler
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
  },
});
app.set('io', io);
initChatSocket(io);

// Global Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Static files / uploaded room images
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rate limiter (generous in test mode, protective in dev/prod)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 2000 : 400,
  message: { success: false, message: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.' },
});
app.use('/api/', generalLimiter);

// Health check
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

// REST API Routes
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

// Fallback error handler (never leaks secrets)
app.use((err, req, res, next) => {
  console.error('[SafeStay Unhandled Error]', err.message);
  res.status(500).json({
    success: false,
    message: 'Hệ thống đang gặp gián đoạn. Vui lòng thử lại sau.',
  });
});

const PORT = parseInt(process.env.PORT, 10) || 5000;

if (require.main === module) {
  server.listen(PORT, async () => {
    console.log(`\n======================================================`);
    console.log(`SafeStay Backend API running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`LLM Provider: ${process.env.LLM_PROVIDER || 'gemini'}`);
    console.log(`======================================================\n`);

    try {
      await getPool();
      await expireOverdueVoucherHolds();
    } catch (e) {
      console.error('Warning: Initial SQL check failed:', e.message);
    }

    // Periodic idempotent voucher hold expiry job (every 5 minutes)
    const expiryTimer = setInterval(() => {
      expireOverdueVoucherHolds().catch((e) => console.warn('[Voucher Expiry Job]', e.message));
    }, 5 * 60 * 1000);
    if (expiryTimer.unref) expiryTimer.unref();
  });
}

module.exports = { app, server, io };
