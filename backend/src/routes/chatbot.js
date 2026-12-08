const express = require('express');
const crypto = require('crypto');
const { getPool, sql } = require('../config/db');
const { optionalAuth, JWT_SECRET } = require('../middleware/auth');
const {
  parseUserQuery,
  queryDatabaseForAI,
  buildDeterministicReply,
  buildSystemPrompt,
  verifyGroundedReply,
} = require('../services/aiService');
const { generateChatCompletion, isGoogleApiKeyConfigured } = require('../services/llmAdapter');

const router = express.Router();

function getVietnamDateString(nowDate = new Date()) {
  // Always compute daily quota boundary in Asia/Ho_Chi_Minh (UTC+7)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(nowDate);
}

function signGuestToken(guestId) {
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`guest:${guestId}`).digest('hex').slice(0, 24);
  return `${guestId}.${sig}`;
}

function verifyGuestToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [guestId, sig] = parts;
  if (!guestId || !sig) return null;
  const expected = signGuestToken(guestId).split('.')[1];
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return guestId;
}

/**
 * Resolves owner identity for chatbot sessions & daily quotas.
 * - Authenticated user -> user:{userId}
 * - Guest -> signed guest token (server-issued; cannot spoof another guest)
 */
function resolveChatOwner(req) {
  if (req.user && req.user.userId) {
    return {
      isGuest: false,
      userId: req.user.userId,
      guestId: null,
      guestToken: null,
      ownerKey: `user:${req.user.userId}`,
    };
  }

  const incoming = req.headers['x-safestay-guest-token'] || req.body?.guestToken || req.query?.guestToken;
  const verifiedGuestId = verifyGuestToken(incoming);
  if (verifiedGuestId) {
    return {
      isGuest: true,
      userId: null,
      guestId: verifiedGuestId,
      guestToken: incoming,
      ownerKey: `guest:${verifiedGuestId}`,
    };
  }

  const freshGuestId = crypto.randomUUID();
  const signed = signGuestToken(freshGuestId);
  return {
    isGuest: true,
    userId: null,
    guestId: freshGuestId,
    guestToken: signed,
    ownerKey: `guest:${freshGuestId}`,
  };
}

async function getDailyQuotaLimits(pool) {
  let guestLimit = parseInt(process.env.LLM_GUEST_DAILY_LIMIT || '', 10);
  let userLimit = parseInt(process.env.LLM_USER_DAILY_LIMIT || '', 10);

  try {
    const res = await pool.request().query(`
      SELECT MaCauHinh, GiaTri FROM CAUHINHHETHONG
      WHERE MaCauHinh IN ('AI_DAILY_LIMIT_KHACH', 'AI_DAILY_LIMIT_SINHVIEN')
    `);
    for (const row of res.recordset) {
      if (row.MaCauHinh === 'AI_DAILY_LIMIT_KHACH' && !Number.isFinite(guestLimit)) {
        guestLimit = parseInt(row.GiaTri, 10);
      }
      if (row.MaCauHinh === 'AI_DAILY_LIMIT_SINHVIEN' && !Number.isFinite(userLimit)) {
        userLimit = parseInt(row.GiaTri, 10);
      }
    }
  } catch {
    // use defaults below
  }

  return {
    guestLimit: Number.isFinite(guestLimit) && guestLimit > 0 ? guestLimit : 10,
    userLimit: Number.isFinite(userLimit) && userLimit > 0 ? userLimit : 50,
  };
}

async function getCurrentQuota(pool, owner) {
  const { guestLimit, userLimit } = await getDailyQuotaLimits(pool);
  const maxLimit = owner.isGuest ? guestLimit : userLimit;
  const todayVN = getVietnamDateString();

  const res = await pool
    .request()
    .input('key', sql.VarChar, owner.ownerKey)
    .input('day', sql.Date, todayVN)
    .query('SELECT SoLuot FROM HANMUCCHAT WHERE KhoaChuSoHuu = @key AND NgayVN = @day');

  const used = res.recordset[0]?.SoLuot || 0;
  return {
    allowed: used < maxLimit,
    used,
    remaining: Math.max(0, maxLimit - used),
    maxLimit,
    timezone: 'Asia/Ho_Chi_Minh',
    dateVN: todayVN,
  };
}

async function incrementQuotaAtomic(pool, owner, maxLimit) {
  const todayVN = getVietnamDateString();
  const res = await pool
    .request()
    .input('key', sql.VarChar, owner.ownerKey)
    .input('day', sql.Date, todayVN)
    .input('max', sql.Int, maxLimit)
    .query(`
      MERGE HANMUCCHAT WITH (HOLDLOCK) AS target
      USING (SELECT @key AS KhoaChuSoHuu, @day AS NgayVN) AS src
      ON target.KhoaChuSoHuu = src.KhoaChuSoHuu AND target.NgayVN = src.NgayVN
      WHEN MATCHED AND target.SoLuot < @max THEN
        UPDATE SET SoLuot = target.SoLuot + 1, CapNhatLuc = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (KhoaChuSoHuu, NgayVN, SoLuot) VALUES (@key, @day, 1)
      OUTPUT inserted.SoLuot;
    `);

  if (res.recordset.length === 0) {
    return { allowed: false, used: maxLimit, remaining: 0 };
  }
  const used = res.recordset[0].SoLuot;
  return { allowed: true, used, remaining: Math.max(0, maxLimit - used) };
}

/**
 * 1. POST /api/chatbot/chat
 * Full grounded flow: parse -> query public SQL -> compute cost/vouchers -> LlmAdapter -> verify grounding.
 * Server creates & binds sessionId to owner; enforces real guest + tenant daily quota with retry idempotency.
 */
router.post('/chat', optionalAuth, async (req, res) => {
  try {
    const message = String(req.body.message || '').trim();
    const requestedSessionId = req.body.sessionId ? String(req.body.sessionId).trim() : null;
    const requestId = req.body.requestId || req.headers['x-request-id'] || null;

    if (!message) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập câu hỏi của bạn.' });
    }
    if (message.length > 1000) {
      return res.status(400).json({ success: false, message: 'Câu hỏi quá dài (tối đa 1.000 ký tự).' });
    }

    const pool = await getPool();
    const owner = resolveChatOwner(req);

    const cleanReqId = requestId ? String(requestId).trim().slice(0, 100) : null;
    if (cleanReqId) {
      const cached = await pool
        .request()
        .input('key', sql.VarChar, owner.ownerKey)
        .input('rid', sql.VarChar, cleanReqId)
        .query('SELECT ResponseJSON FROM CHATBOT_IDEMPOTENCY WHERE KhoaChuSoHuu = @key AND RequestId = @rid');
      if (cached.recordset.length > 0 && cached.recordset[0].ResponseJSON) {
        const parsed = JSON.parse(cached.recordset[0].ResponseJSON);
        return res.json({ ...parsed, idempotentReplay: true, guestToken: owner.guestToken });
      }
    }

    const quotaBefore = await getCurrentQuota(pool, owner);
    if (!quotaBefore.allowed) {
      const limitMsg = owner.isGuest
        ? `Bạn đã dùng hết ${quotaBefore.maxLimit} lượt hỏi hôm nay (tính theo ngày Việt Nam). Đăng nhập tài khoản để dùng tới 50 lượt/ngày, hoặc sử dụng trực tiếp Tìm phòng và So sánh.`
        : `Bạn đã dùng hết ${quotaBefore.maxLimit} lượt hỏi hôm nay. Hạn mức sẽ làm mới vào 00:00 ngày mai (giờ Việt Nam); bạn vẫn có thể lọc phòng và so sánh thủ công ngay lúc này.`;
      return res.status(429).json({
        success: false,
        code: 'DAILY_QUOTA_EXCEEDED',
        message: limitMsg,
        quota: quotaBefore,
        guestToken: owner.guestToken,
      });
    }

    let sessionId = null;
    if (requestedSessionId) {
      const sessRes = await pool
        .request()
        .input('sid', sql.VarChar, requestedSessionId)
        .query('SELECT MaPhien, MaNguoiDung, MaKhach, DaXoa FROM PHIENCHATBOT WHERE MaPhien = @sid');

      if (sessRes.recordset.length > 0) {
        const row = sessRes.recordset[0];
        const ownsSession = !row.DaXoa && (
          (!owner.isGuest && row.MaNguoiDung === owner.userId) ||
          (owner.isGuest && row.MaKhach === owner.guestId)
        );
        if (!ownsSession) {
          return res.status(403).json({
            success: false,
            message: 'Bạn không có quyền truy cập phiên hỏi đáp này.',
          });
        }
        sessionId = row.MaPhien;
      }
    }

    if (!sessionId) {
      sessionId = crypto.randomUUID();
      await pool
        .request()
        .input('sid', sql.VarChar, sessionId)
        .input('uid', sql.Int, owner.userId)
        .input('gid', sql.VarChar, owner.guestId)
        .query(`
          INSERT INTO PHIENCHATBOT (MaPhien, MaNguoiDung, MaKhach, DaXoa)
          VALUES (@sid, @uid, @gid, 0)
        `);
    }

    const histRes = await pool
      .request()
      .input('sid', sql.VarChar, sessionId)
      .query(`
        SELECT TOP 6 VaiTro, NoiDung
        FROM TINNHANCHATBOT
        WHERE MaPhien = @sid
        ORDER BY NgayTao DESC
      `);
    const serverHistory = histRes.recordset
      .reverse()
      .map((h) => ({ role: String(h.VaiTro).toLowerCase() === 'assistant' ? 'assistant' : 'user', content: h.NoiDung }));

    const quotaAfter = await incrementQuotaAtomic(pool, owner, quotaBefore.maxLimit);
    if (!quotaAfter.allowed) {
      return res.status(429).json({
        success: false,
        code: 'DAILY_QUOTA_EXCEEDED',
        message: 'Bạn đã đạt giới hạn câu hỏi trong ngày hôm nay. Bạn vẫn có thể tìm và so sánh phòng trực tiếp.',
        guestToken: owner.guestToken,
      });
    }

    const criteria = parseUserQuery(message);
    const dbData = await queryDatabaseForAI(criteria, message);
    const systemPrompt = buildSystemPrompt(criteria, dbData);

    const llmRes = await generateChatCompletion({
      systemPrompt,
      history: serverHistory,
      userMessage: message,
    });

    let finalReply = null;
    let degraded = false;
    let degradedReason = null;

    if (llmRes.ok && verifyGroundedReply(llmRes.text, dbData.rooms, dbData.missingRoomIds)) {
      finalReply = llmRes.text;
    } else {
      degraded = !llmRes.ok;
      degradedReason = llmRes.errorCode || (llmRes.ok ? 'GROUNDING_FALLBACK' : 'PROVIDER_UNAVAILABLE');
      if (degraded && degradedReason !== 'MISSING_KEY') {
        // Log sanitized technical error without API key or user personal data
        console.warn(`[Chatbot LlmAdapter] Degraded (${llmRes.provider}): ${degradedReason}`);
      }
      const notice =
        degraded && degradedReason !== 'MISSING_KEY'
          ? 'Trợ lý ngôn ngữ đang gián đoạn tạm thời. Dưới đây là dữ liệu trực tiếp từ hệ thống phòng để bạn tiếp tục tìm kiếm và so sánh:'
          : null;
      finalReply = buildDeterministicReply(criteria, dbData, notice);
    }

    await pool
      .request()
      .input('sid', sql.VarChar, sessionId)
      .input('msg', sql.NVarChar, message)
      .query("INSERT INTO TINNHANCHATBOT (MaPhien, VaiTro, NoiDung) VALUES (@sid, 'user', @msg)");

    await pool
      .request()
      .input('sid', sql.VarChar, sessionId)
      .input('reply', sql.NVarChar, finalReply)
      .query("INSERT INTO TINNHANCHATBOT (MaPhien, VaiTro, NoiDung) VALUES (@sid, 'assistant', @reply)");

    await pool
      .request()
      .input('sid', sql.VarChar, sessionId)
      .query('UPDATE PHIENCHATBOT SET NgayCapNhat = GETDATE() WHERE MaPhien = @sid');

    const compareIds = dbData.rooms.slice(0, 4).map((r) => r.MaTin);
    const responseBody = {
      success: true,
      sessionId,
      reply: finalReply,
      degraded,
      googleKeyActive: isGoogleApiKeyConfigured(),
      boardingOnly: Boolean(dbData.boardingOnly),
      boardingNotice: dbData.boardingNotice || null,
      comparisonTable: dbData.comparisonTable || null,
      rooms: dbData.rooms,
      missingRoomIds: dbData.missingRoomIds,
      quotaRemaining: quotaAfter.remaining,
      quota: {
        used: quotaAfter.used,
        remaining: quotaAfter.remaining,
        maxLimit: quotaBefore.maxLimit,
        timezone: 'Asia/Ho_Chi_Minh',
      },
      fallbackLinks: {
        searchUrl: dbData.targetUni ? `/rooms?universityId=${dbData.targetUni.MaTruong}` : '/rooms',
        compareUrl: compareIds.length >= 2 ? `/compare?ids=${compareIds.join(',')}` : '/compare',
      },
      guestToken: owner.guestToken,
    };

    if (cleanReqId) {
      try {
        await pool
          .request()
          .input('key', sql.VarChar, owner.ownerKey)
          .input('rid', sql.VarChar, cleanReqId)
          .input('json', sql.NVarChar, JSON.stringify(responseBody))
          .query(`
            IF NOT EXISTS (SELECT 1 FROM CHATBOT_IDEMPOTENCY WHERE KhoaChuSoHuu = @key AND RequestId = @rid)
              INSERT INTO CHATBOT_IDEMPOTENCY (KhoaChuSoHuu, RequestId, ResponseJSON) VALUES (@key, @rid, @json)
          `);
      } catch {
        // non-fatal
      }
    }

    return res.json(responseBody);
  } catch (err) {
    console.error('[Chatbot Route Error]', err.message);
    return res.status(500).json({
      success: false,
      message: 'Chưa xử lý được câu hỏi lúc này. Bạn có thể dùng mục Tìm phòng hoặc So sánh để tiếp tục.',
    });
  }
});

/**
 * 2. GET /api/chatbot/quota
 */
router.get('/quota', optionalAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const owner = resolveChatOwner(req);
    const quota = await getCurrentQuota(pool, owner);
    return res.json({
      success: true,
      googleKeyActive: isGoogleApiKeyConfigured(),
      quota,
      guestToken: owner.guestToken,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được hạn mức hỏi đáp.' });
  }
});

/**
 * 3. GET /api/chatbot/history
 * Strictly verifies session ownership so user B can NEVER read user A's chat history (D3).
 */
router.get('/history', optionalAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const owner = resolveChatOwner(req);
    const requestedSessionId = req.query.sessionId ? String(req.query.sessionId).trim() : null;

    let sessionId = requestedSessionId;
    if (sessionId) {
      const check = await pool
        .request()
        .input('sid', sql.VarChar, sessionId)
        .query('SELECT MaPhien, MaNguoiDung, MaKhach, DaXoa FROM PHIENCHATBOT WHERE MaPhien = @sid');

      if (check.recordset.length === 0 || check.recordset[0].DaXoa) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy lịch sử hội thoại.' });
      }
      const row = check.recordset[0];
      const owns =
        (!owner.isGuest && row.MaNguoiDung === owner.userId) ||
        (owner.isGuest && row.MaKhach === owner.guestId);
      if (!owns) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền đọc lịch sử hội thoại của người khác.' });
      }
    } else {
      // Load most recent active session for this owner
      const latestReq = pool.request();
      let latestQuery;
      if (!owner.isGuest) {
        latestReq.input('uid', sql.Int, owner.userId);
        latestQuery = 'SELECT TOP 1 MaPhien FROM PHIENCHATBOT WHERE MaNguoiDung = @uid AND DaXoa = 0 ORDER BY COALESCE(NgayCapNhat, NgayTao) DESC';
      } else {
        latestReq.input('gid', sql.VarChar, owner.guestId);
        latestQuery = 'SELECT TOP 1 MaPhien FROM PHIENCHATBOT WHERE MaKhach = @gid AND DaXoa = 0 ORDER BY COALESCE(NgayCapNhat, NgayTao) DESC';
      }
      const latest = await latestReq.query(latestQuery);
      sessionId = latest.recordset[0]?.MaPhien || null;
    }

    if (!sessionId) {
      return res.json({ success: true, sessionId: null, messages: [], guestToken: owner.guestToken });
    }

    const msgs = await pool
      .request()
      .input('sid', sql.VarChar, sessionId)
      .query(`
        SELECT MaTinNhan, VaiTro, NoiDung, NgayTao
        FROM TINNHANCHATBOT
        WHERE MaPhien = @sid
        ORDER BY NgayTao ASC
      `);

    return res.json({
      success: true,
      sessionId,
      messages: msgs.recordset.map((m) => ({
        id: m.MaTinNhan,
        role: String(m.VaiTro).toLowerCase() === 'assistant' ? 'assistant' : 'user',
        text: m.NoiDung,
        createdAt: m.NgayTao,
      })),
      guestToken: owner.guestToken,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được lịch sử hội thoại.' });
  }
});

/**
 * 4. DELETE /api/chatbot/history
 * Deletes personal chat history ONLY for sessions owned by the caller (D3).
 */
router.delete('/history', optionalAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const owner = resolveChatOwner(req);
    const sessionId = req.query.sessionId || req.body?.sessionId || null;

    if (sessionId) {
      const check = await pool
        .request()
        .input('sid', sql.VarChar, String(sessionId))
        .query('SELECT MaPhien, MaNguoiDung, MaKhach FROM PHIENCHATBOT WHERE MaPhien = @sid');

      if (check.recordset.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy phiên hội thoại.' });
      }
      const row = check.recordset[0];
      const owns =
        (!owner.isGuest && row.MaNguoiDung === owner.userId) ||
        (owner.isGuest && row.MaKhach === owner.guestId);
      if (!owns) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa lịch sử hội thoại của người khác.' });
      }

      await pool.request().input('sid', sql.VarChar, row.MaPhien).query('DELETE FROM TINNHANCHATBOT WHERE MaPhien = @sid');
      await pool.request().input('sid', sql.VarChar, row.MaPhien).query('UPDATE PHIENCHATBOT SET DaXoa = 1 WHERE MaPhien = @sid');
      return res.json({ success: true, message: 'Đã xóa lịch sử hỏi đáp.' });
    }

    // Clear all sessions owned by caller
    if (!owner.isGuest) {
      await pool
        .request()
        .input('uid', sql.Int, owner.userId)
        .query(`
          DELETE m FROM TINNHANCHATBOT m
          JOIN PHIENCHATBOT p ON m.MaPhien = p.MaPhien
          WHERE p.MaNguoiDung = @uid;
          UPDATE PHIENCHATBOT SET DaXoa = 1 WHERE MaNguoiDung = @uid;
        `);
    } else {
      await pool
        .request()
        .input('gid', sql.VarChar, owner.guestId)
        .query(`
          DELETE m FROM TINNHANCHATBOT m
          JOIN PHIENCHATBOT p ON m.MaPhien = p.MaPhien
          WHERE p.MaKhach = @gid;
          UPDATE PHIENCHATBOT SET DaXoa = 1 WHERE MaKhach = @gid;
        `);
    }

    return res.json({ success: true, message: 'Đã xóa toàn bộ lịch sử hỏi đáp cá nhân.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa xóa được lịch sử hội thoại.' });
  }
});

module.exports = router;
