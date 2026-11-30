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

// Import routes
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

const app = express();
const server = http.createServer(app);

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
initChatSocket(io);

// Global Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Static files / uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// General API rate limiter (protects server from abuse)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { success: false, message: 'Quá nhiều yêu cầu từ địa chỉ IP này. Vui lòng thử lại sau 15 phút.' }
});
app.use('/api/', generalLimiter);

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const pool = await getPool();
    res.json({
      status: 'UP',
      system: 'SafeStay Full-Stack Platform',
      database: 'Microsoft SQL Server 2022 (Connected)',
      timestamp: new Date()
    });
  } catch (err) {
    res.status(500).json({
      status: 'DOWN',
      system: 'SafeStay Full-Stack Platform',
      database: 'Disconnected: ' + err.message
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

// Fallback error handler
app.use((err, req, res, next) => {
  console.error('[SafeStay Unhandled Error]', err);
  res.status(500).json({
    success: false,
    message: 'Đã xảy ra lỗi nội bộ trên hệ thống SafeStay.',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = parseInt(process.env.PORT, 10) || 5000;

server.listen(PORT, async () => {
  console.log(`\n======================================================`);
  console.log(`🚀 SafeStay Backend API Server running on port ${PORT}`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`======================================================\n`);

  // Verify MSSQL Connection on startup
  try {
    await getPool();
  } catch (e) {
    console.error('Warning: Could not establish initial SQL connection:', e.message);
  }
});
