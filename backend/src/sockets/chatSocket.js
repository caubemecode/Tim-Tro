const { query } = require('../config/db');

function initChatSocket(io) {
  io.on('connection', (socket) => {
    // Join private room by userId
    socket.on('join_user', (userId) => {
      socket.join(`user_${userId}`);
    });

    // Join conversation room
    socket.on('join_conversation', (conversationId) => {
      socket.join(`conv_${conversationId}`);
    });

    // Send real-time message
    socket.on('send_message', async (data) => {
      try {
        const { conversationId, senderId, text, imageUrl } = data;
        if (!conversationId || !senderId || !text) return;

        // Persist message to SQL Server
        const insertRes = await query(
          `INSERT INTO [dbo].[TINNHAN] (MaCuocTroChuyen, MaNguoiGui, NoiDung, HinhAnh, DaDoc)
           OUTPUT INSERTED.MaTinNhan, INSERTED.NgayGui
           VALUES (@conversationId, @senderId, @text, @imageUrl, 0)`,
          { conversationId, senderId, text, imageUrl: imageUrl || null }
        );

        const savedMsg = {
          id: insertRes.recordset[0].MaTinNhan,
          conversationId,
          senderId,
          text,
          imageUrl: imageUrl || null,
          createdAt: insertRes.recordset[0].NgayGui
        };

        // Update conversation last message
        await query(
          `UPDATE [dbo].[CUOCTROCHUYEN]
           SET TinNhanCuoi = @text, ThoiGianTinNhanCuoi = GETDATE()
           WHERE MaCuocTroChuyen = @conversationId`,
          { text: text.slice(0, 100), conversationId }
        );

        // Broadcast to all participants in this conversation
        io.to(`conv_${conversationId}`).emit('new_message', savedMsg);
      } catch (err) {
        console.error('Socket send_message error:', err.message);
      }
    });

    socket.on('disconnect', () => {
      // Clean disconnect
    });
  });
}

module.exports = {
  initChatSocket
};
