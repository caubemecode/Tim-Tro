const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { optionalAuth } = require('../middleware/auth');
const { extractUserRentalCriteria, executeRoomSearch } = require('../services/aiService');
const { calculateDistanceKm, estimateTravelTime, checkRouteFloodRisk } = require('../utils/geoUtils');
const { calculateRentalCosts } = require('../utils/costCalculator');

/**
 * Check daily question limit
 */
async function checkDailyLimit(userId) {
  const maxLimit = userId ? 50 : 10;
  // Count chatbot messages from user today
  const today = new Date().toISOString().slice(0, 10);
  let count = 0;

  if (userId) {
    const res = await query(
      `SELECT COUNT(*) AS total
       FROM [dbo].[TINNHANCHATBOT] m
       INNER JOIN [dbo].[PHIENCHATBOT] p ON m.MaPhien = p.MaPhien
       WHERE p.MaNguoiDung = @userId AND m.VaiTro = 'user' AND CONVERT(date, m.NgayTao) = @today`,
      { userId, today }
    );
    count = res.recordset[0].total;
  }

  return {
    allowed: count < maxLimit,
    used: count,
    maxLimit,
    remaining: Math.max(0, maxLimit - count)
  };
}

/**
 * Call Google Gemini API if key is present
 */
async function callGeminiApi(systemPrompt, userMessage, contextData) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const promptPayload = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${systemPrompt}\n\n[DỮ LIỆU CƠ SỞ DỮ LIỆU THẬT TỪ HỆ THỐNG SAFESTAY]:\n${JSON.stringify(contextData, null, 2)}\n\n[CÂU HỎI CỦA NGƯỜI DÙNG]:\n${userMessage}`
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1000
      }
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(promptPayload)
    });

    if (!response.ok) {
      console.warn(`[Gemini API Warning] Response status: ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
      return data.candidates[0].content.parts.map(p => p.text).join('\n');
    }
  } catch (err) {
    console.warn(`[Gemini API error] Fallback to SafeStay Engine: ${err.message}`);
  }
  return null;
}

/**
 * POST /api/chatbot/chat - SafeStay AI Assistant
 */
router.post('/chat', optionalAuth, async (req, res) => {
  try {
    const { message, sessionId = 'default-session', history = [] } = req.body;
    const userId = req.user ? req.user.MaNguoiDung : null;

    if (!message || message.trim() === '') {
      return res.status(400).json({ success: false, message: 'Nội dung tin nhắn không được để trống.' });
    }

    // 1. Check daily limit
    const quota = await checkDailyLimit(userId);
    if (!quota.allowed) {
      return res.status(429).json({
        success: false,
        message: `Bạn đã sử dụng hết lượt hỏi AI trong ngày (${quota.maxLimit} câu/ngày). Vui lòng quay lại vào ngày mai hoặc nâng cấp tài khoản sinh viên!`,
        quota
      });
    }

    // 2. Extract rental criteria & intent
    const criteria = extractUserRentalCriteria(message);

    // 3. Retrieve relevant real database context
    const searchResult = await executeRoomSearch(criteria);
    const roomsFound = searchResult.rooms;
    const uni = searchResult.university;

    // Get knowledge base records for rental safety
    const kbRes = await query(`SELECT TieuDe, NoiDung FROM [dbo].[KHOTRITHUC] WHERE KichHoat = 1`);
    const knowledgeBase = kbRes.recordset;

    // 4. Construct AI Response
    let aiText = '';
    let attachedRooms = [];

    const systemPrompt = `Bạn là SafeStay AI - Trợ lý tư vấn tìm phòng trọ và ghép người ở thông minh, thân thiện dành cho sinh viên Việt Nam (đặc biệt sinh viên ĐH Công nghiệp Hà Nội - HaUI).
QUY TẮC BẮT BUỘC:
1. Bạn CHỈ ĐƯỢC trích dẫn những phòng trọ có trong phần [DỮ LIỆU CƠ SỞ DỮ LIỆU THẬT]. TUYỆT ĐỐI KHÔNG tự tạo mã phòng, giá thuê, địa chỉ hoặc tình trạng phòng không có trong dữ liệu.
2. Nếu không tìm thấy phòng phù hợp, hãy thông báo lịch sự và gợi ý người dùng nới lỏng ngân sách hoặc mở rộng bán kính.
3. Luôn đưa ra lời khuyên an toàn: không cọc tiền trước khi xem phòng trực tiếp, kiểm tra điểm ngập lụt khi mưa to.
4. Trả lời bằng tiếng Việt tự nhiên, ngắn gọn, súc tích và có cấu trúc rõ ràng.`;

    const contextData = {
      criteriaExtracted: criteria,
      targetUniversity: `${uni.TenTruong} - ${uni.CoSo}`,
      realRoomsInDatabase: roomsFound.map(r => ({
        id: r.MaTin,
        title: r.TieuDe,
        address: r.DiaChiChiTiet,
        price: r.GiaThue,
        area: r.DienTich,
        distanceToUniKm: r.distanceKm,
        travelTimeMotorbikeMin: r.travelTime.motorbikeMinutes,
        monthlyTotalEstimate: r.costs.totals.monthlyTotal,
        floodRisk: r.flood.riskLevel,
        landlordVerified: r.ChuTroXacMinh
      })),
      safetyKnowledge: knowledgeBase
    };

    // Try Gemini API first
    const geminiReply = await callGeminiApi(systemPrompt, message, contextData);

    if (geminiReply) {
      aiText = geminiReply;
      attachedRooms = roomsFound;
    } else {
      // SafeStay Heuristic Engine Response (Always operates and never fails)
      if (criteria.intent === 'search_rooms') {
        if (roomsFound.length > 0) {
          aiText = `Dạ, mình đã tra cứu dữ liệu thực tế tại hệ thống SafeStay và tìm thấy **${roomsFound.length} phòng trọ** phù hợp với yêu cầu của bạn gần **${uni.TenTruong} (${uni.CoSo})**:\n\n`;
          roomsFound.forEach((r, idx) => {
            aiText += `**${idx + 1}. [Phòng #${r.MaTin}] ${r.TieuDe}**\n`;
            aiText += `- 📍 Địa chỉ: ${r.DiaChiChiTiet} (cách trường ~**${r.distanceKm} km**, đi xe máy tầm ${r.travelTime.motorbikeMinutes} phút).\n`;
            aiText += `- 💰 Giá thuê: **${r.GiaThue.toLocaleString('vi-VN')} đ/tháng** (Tổng sinh hoạt ước tính: ~${r.costs.totals.monthlyTotal.toLocaleString('vi-VN')} đ).\n`;
            aiText += `- 🛡️ Tình trạng đường: ${r.flood.riskLevel === 'AN_TOAN' ? '✅ Ít nguy cơ ngập' : '⚠️ Có điểm trũng cần lưu ý khi mưa lớn'}.\n\n`;
          });
          aiText += `💡 **Gợi ý**: Bạn có thể bấm vào thẻ phòng bên dưới để xem ảnh chi tiết, tính chi phí chi tiết theo số người hoặc so sánh 2 phòng trực tiếp nhé!`;
          attachedRooms = roomsFound;
        } else {
          aiText = `Hiện tại hệ thống SafeStay chưa tìm thấy phòng nào thỏa mãn mức giá dưới **${criteria.maxRent ? criteria.maxRent.toLocaleString('vi-VN') + ' đ' : 'yêu cầu'}** trong bán kính này gần **${uni.TenTruong}**.\n\n💡 Bạn có thể thử nới lỏng ngân sách thêm 300.000đ - 500.000đ hoặc mở rộng bán kính lên 2 - 3 km sang khu vực Kiều Mai hoặc Tây Tựu xem sao nhé!`;
        }
      } else if (criteria.intent === 'compare_rooms') {
        if (roomsFound.length >= 2) {
          const r1 = roomsFound[0];
          const r2 = roomsFound[1];
          aiText = `Dưới đây là bảng phân tích so sánh khách quan giữa **Phòng #${r1.MaTin}** và **Phòng #${r2.MaTin}** từ CSDL SafeStay:\n\n`;
          aiText += `| Tiêu chí | Phòng #${r1.MaTin} | Phòng #${r2.MaTin} |\n`;
          aiText += `|---|---|---|\n`;
          aiText += `| **Tiêu đề** | ${r1.TieuDe.slice(0, 35)}... | ${r2.TieuDe.slice(0, 35)}... |\n`;
          aiText += `| **Giá thuê** | **${r1.GiaThue.toLocaleString('vi-VN')} đ** | **${r2.GiaThue.toLocaleString('vi-VN')} đ** |\n`;
          aiText += `| **Tổng phí dự kiến** | ~${r1.costs.totals.monthlyTotal.toLocaleString('vi-VN')} đ | ~${r2.costs.totals.monthlyTotal.toLocaleString('vi-VN')} đ |\n`;
          aiText += `| **Khoảng cách tới HaUI** | ~${r1.distanceKm} km | ~${r2.distanceKm} km |\n`;
          aiText += `| **Diện tích** | ${r1.DienTich} m² | ${r2.DienTich} m² |\n`;
          aiText += `| **Nguy cơ ngập** | ${r1.flood.riskLevel} | ${r2.flood.riskLevel} |\n\n`;
          aiText += `🔎 **Nhận xét**: Nếu bạn ưu tiên **tiết kiệm ngân sách**, Phòng #${r1.GiaThue <= r2.GiaThue ? r1.MaTin : r2.MaTin} là lựa chọn tối ưu hơn. Ngược lại, nếu muốn **phòng rộng và tiện nghi**, hãy cân nhắc Phòng #${r1.DienTich >= r2.DienTich ? r1.MaTin : r2.MaTin}!`;
          attachedRooms = [r1, r2];
        } else {
          aiText = `Để so sánh phòng, bạn có thể chọn từ 2 đến 4 phòng trong danh sách tìm kiếm, hoặc nhắn mã phòng cụ thể (ví dụ: "So sánh phòng 1 và 2") để mình lập bảng chi tiết nhé!`;
        }
      } else if (criteria.intent === 'flood_query') {
        aiText = `Về tình trạng ngập lụt quanh khu vực **Đại học Công nghiệp Hà Nội (HaUI - Nhổn)**:\n\n`;
        aiText += `- **Ngã tư Nhổn (Cổng ga Metro Nhổn)**: Khi mưa lớn trên 40mm kéo dài, mép phải đường có thể ngập 15 - 25cm. Xe máy nên đi vào làn giữa đường.\n`;
        aiText += `- **Đường Văn Tiến Dũng giao Quốc lộ 32**: Điểm trũng nhất khu vực, có thể ngập sâu 30 - 40cm. Khi mưa rào to nên tránh rẽ vào đoạn này.\n`;
        aiText += `- **Phố Kiều Mai (đoạn dốc chợ)**: Đọng nước cục bộ vào mùa mưa bão.\n\n`;
        aiText += `SafeStay luôn gắn cảnh báo rủi ro ngập trên lộ trình đi học của từng phòng trọ để các bạn sinh viên an tâm nhất!`;
      } else if (criteria.intent === 'safety_advice') {
        aiText = `🛡️ **Cẩm nang thuê trọ an toàn dành cho sinh viên:**\n\n`;
        aiText += `1. **Tuyệt đối không chuyển khoản đặt cọc** khi chưa xem phòng trực tiếp và chưa gặp mặt chủ trọ.\n`;
        aiText += `2. **Cảnh giác phòng giá rẻ bất thường** (ví dụ CCMN full đồ ở Cầu Diễn chỉ 1 triệu/tháng là dấu hiệu lừa đảo).\n`;
        aiText += `3. **Làm rõ hợp đồng**: đơn giá điện (chuẩn nhà nước hay 3.8k-4k/số), đơn giá nước, phí dịch vụ vệ sinh và điều kiện hoàn tiền cọc khi hết hợp đồng.\n`;
        aiText += `4. Kiểm tra kỹ khóa cửa, camera an ninh và đường thoát hiểm trước khi ký hợp đồng thuê trọ.`;
      } else {
        aiText = `Chào bạn! Mình là **SafeStay AI**, rất vui được hỗ trợ bạn tìm trọ quanh trường Đại học Công nghiệp Hà Nội (HaUI) và các trường lân cận.\n\nBạn có thể hỏi mình những câu như:\n- *"Tìm phòng trọ khép kín dưới 3 triệu gần HaUI"* \n- *"So sánh phòng số 1 và số 2"* \n- *"Đoạn đường từ Nhổn về Kiều Mai có hay bị ngập mưa không?"*\n- *"Cách tính chi phí sinh hoạt khi ở 2 người?"*\n\nBạn đang ưu tiên tìm phòng với ngân sách bao nhiêu?`;
      }
    }

    // Save message to database session
    try {
      await query(
        `IF NOT EXISTS (SELECT 1 FROM [dbo].[PHIENCHATBOT] WHERE MaPhien = @sessionId)
         BEGIN
           INSERT INTO [dbo].[PHIENCHATBOT] (MaPhien, MaNguoiDung, TieuDe) VALUES (@sessionId, @userId, N'Hội thoại SafeStay AI')
         END`,
        { sessionId, userId }
      );

      // Save user message
      await query(
        `INSERT INTO [dbo].[TINNHANCHATBOT] (MaPhien, VaiTro, NoiDung) VALUES (@sessionId, 'user', @message)`,
        { sessionId, message }
      );

      // Save assistant message
      const roomIdsJson = attachedRooms.length > 0 ? JSON.stringify(attachedRooms.map(r => r.MaTin)) : null;
      await query(
        `INSERT INTO [dbo].[TINNHANCHATBOT] (MaPhien, VaiTro, NoiDung, DuLieuDinhKem) VALUES (@sessionId, 'assistant', @aiText, @roomIdsJson)`,
        { sessionId, aiText, roomIdsJson }
      );
    } catch (dbErr) {
      console.warn('Could not persist chat message:', dbErr.message);
    }

    return res.json({
      success: true,
      reply: aiText,
      rooms: attachedRooms,
      extractedCriteria: criteria,
      quotaRemaining: quota.remaining - 1
    });
  } catch (err) {
    console.error('Chatbot error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi trợ lý AI: ' + err.message });
  }
});

/**
 * GET /api/chatbot/quota - Get daily AI quota status
 */
router.get('/quota', optionalAuth, async (req, res) => {
  try {
    const userId = req.user ? req.user.MaNguoiDung : null;
    const quota = await checkDailyLimit(userId);
    return res.json({ success: true, quota });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
