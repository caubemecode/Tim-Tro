import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageCircleQuestion,
  Send,
  User,
  Trash2,
  ExternalLink,
  GitCompare,
  Search,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

const INTRO_MESSAGE = {
  role: 'assistant',
  text: 'Chào bạn! Bạn cần tìm phòng khu vực nào và mức giá khoảng bao nhiêu? Ví dụ: "phòng dưới 2tr5 gần HaUI cơ sở 2", "so sánh phòng số 1 và số 2" hoặc "phòng nào đang giảm giá tháng đầu".',
  rooms: [],
};

const QUICK_PROMPTS = [
  'Tìm phòng dưới 2tr5 gần HaUI CS1',
  'Tìm phòng gần HaUI cơ sở 2 Tây Tựu',
  'So sánh phòng số 1 và số 2',
  'Phòng nào đang có ưu đãi tháng đầu?',
];

export default function ChatbotPage() {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState([INTRO_MESSAGE]);
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem('safestay_chat_sid') || null);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState({ remaining: 10, maxLimit: 10 });
  const [lastFailedTurn, setLastFailedTurn] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function initChat() {
      try {
        const [qRes, hRes] = await Promise.all([
          api.get('/chatbot/quota'),
          api.get(`/chatbot/history${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`).catch(() => ({ data: { success: false } })),
        ]);
        if (cancelled) return;
        if (qRes.data?.success && qRes.data.quota) {
          setQuota(qRes.data.quota);
        }
        if (hRes.data?.success && Array.isArray(hRes.data.messages) && hRes.data.messages.length > 0) {
          setSessionId(hRes.data.sessionId);
          sessionStorage.setItem('safestay_chat_sid', hRes.data.sessionId);
          setMessages([INTRO_MESSAGE, ...hRes.data.messages]);
        }
      } catch {
      }
    }
    initChat();
    return () => {
      cancelled = true;
    };
  }, [user?.MaNguoiDung]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendTurn = async (text, retryRequestId = null) => {
    const clean = String(text || '').trim();
    if (!clean || loading) return;

    const reqId = retryRequestId || `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!retryRequestId) {
      setMessages((prev) => [...prev, { role: 'user', text: clean }]);
      setInputMessage('');
    }
    setLastFailedTurn(null);
    setLoading(true);

    try {
      const res = await api.post(
        '/chatbot/chat',
        {
          message: clean,
          sessionId,
          requestId: reqId,
        },
        { timeout: 35000 }
      );

      if (res.data?.success) {
        if (res.data.sessionId) {
          setSessionId(res.data.sessionId);
          sessionStorage.setItem('safestay_chat_sid', res.data.sessionId);
        }
        if (res.data.quota) {
          setQuota(res.data.quota);
        }
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: res.data.reply,
            rooms: res.data.rooms || [],
            degraded: Boolean(res.data.degraded),
            fallbackLinks: res.data.fallbackLinks || null,
          },
        ]);
      }
    } catch (err) {
      const serverMsg = err.response?.data?.message;
      if (err.response?.data?.quota) setQuota(err.response.data.quota);
      setLastFailedTurn({ text: clean, requestId: reqId });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            serverMsg ||
            'Chưa nhận được phản hồi lúc này. Bạn có thể bấm Thử lại hoặc dùng trực tiếp Tìm phòng và So sánh.',
          rooms: [],
          isError: true,
          fallbackLinks: { searchUrl: '/rooms', compareUrl: '/compare' },
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.delete(`/chatbot/history${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`);
      sessionStorage.removeItem('safestay_chat_sid');
      setSessionId(null);
      setMessages([INTRO_MESSAGE]);
      setLastFailedTurn(null);
    } catch {
    }
  };

  return (
    <div className="ss-wrap max-w-5xl py-6 space-y-5">
      <div className="ss-phead bg-[#c6efe0] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[clamp(30px,4vw,46px)] text-[#1b1b4d] leading-none">
            Hỏi về phòng
          </h1>
          <p className="text-sm text-[#1b1b4d]/80 mt-2 max-w-[54ch]">
            Tra cứu nhanh phòng còn trống, giá điện nước và ưu đãi tháng đầu. Muốn trao đổi riêng với chủ nhà, bấm Nhắn chủ trọ tại trang phòng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="text-xs bg-white px-3.5 py-2 rounded-full border border-[rgba(27,27,77,0.1)]">
            <span className="text-[#545a6b]">Hôm nay: </span>
            <strong className="text-[#0e3a2c] font-mono tabular-nums">
              {quota.remaining}/{quota.maxLimit} lượt
            </strong>
          </div>
          <button
            type="button"
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[rgba(27,27,77,0.14)] text-xs font-semibold text-[#1b1b4d] hover:text-[#b4232f] hover:border-[#b4232f]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa lịch sử</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[rgba(27,27,77,0.1)] shadow-sm flex flex-col h-[540px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-2.5 max-w-[92%] sm:max-w-[85%] ${
                msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center ${
                  msg.role === 'user' ? 'bg-[#1b1b4d] text-white' : 'bg-[#1b1b4d] text-white'
                }`}
              >
                {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <MessageCircleQuestion className="w-3.5 h-3.5" />}
              </div>

              <div className="space-y-2.5 min-w-0">
                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#1b1b4d] text-white rounded-tr-sm'
                      : msg.isError
                      ? 'bg-[#ffe58c]/55 border border-[rgba(154,91,0,0.22)] text-[#1b1b4d] rounded-tl-sm'
                      : 'bg-[#f2f4f1] border border-[rgba(27,27,77,0.1)] text-[#15162e] rounded-tl-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.rooms?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {msg.rooms.map((r) => (
                      <div key={r.MaTin} className="p-3 rounded-xl bg-white border border-[rgba(27,27,77,0.1)] space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-[#1b1b4d] line-clamp-1">
                            #{r.MaTin} · {r.TieuDe}
                          </span>
                          <span className="font-mono font-bold text-[#0e3a2c] shrink-0">
                            {formatVndPrice(r.GiaThue)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6b7182] truncate">{r.distanceLabel}</p>
                        {r.bestVoucher && (
                          <p className="text-[11px] font-semibold text-[#0e3a2c]">{r.bestVoucher.badgeText}</p>
                        )}
                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <span className="text-[11px] text-[#545a6b]">
                            {r.costCalculation?.hasMissingFees
                              ? 'Thiếu một số phí'
                              : `Ước tính: ~${formatVndPrice(r.costCalculation?.totals?.monthlyTotal)}`}
                          </span>
                          <Link
                            to={`/rooms/${r.MaTin}`}
                            className="text-[#0e3a2c] font-semibold inline-flex items-center gap-1 hover:underline"
                          >
                            Xem <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {(msg.degraded || msg.isError) && msg.fallbackLinks && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={msg.fallbackLinks.searchUrl || '/rooms'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(27,27,77,0.18)] text-xs font-semibold text-[#15162e] hover:border-[#1b1b4d]"
                    >
                      <Search className="w-3.5 h-3.5 text-[#0e3a2c]" /> Tìm phòng thủ công
                    </Link>
                    <Link
                      to={msg.fallbackLinks.compareUrl || '/compare'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(27,27,77,0.18)] text-xs font-semibold text-[#15162e] hover:border-[#1b1b4d]"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-[#0e3a2c]" /> So sánh thủ công
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-[#6b7182] pl-9">Đang kiểm tra dữ liệu phòng...</div>
          )}

          {lastFailedTurn && !loading && (
            <div className="pl-9">
              <button
                type="button"
                onClick={() => sendTurn(lastFailedTurn.text, lastFailedTurn.requestId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b1b4d] text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Thử gửi lại câu vừa rồi
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="px-4 py-2 bg-[#f2f4f1] border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendTurn(q)}
              disabled={loading}
              className="px-2.5 py-1 rounded-full bg-white border border-[rgba(27,27,77,0.1)] hover:border-[#1b1b4d] text-[#1b1b4d] text-[11px] whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendTurn(inputMessage);
          }}
          className="p-3 bg-white border-t border-[rgba(27,27,77,0.1)] flex items-center gap-2"
        >
          <input
            type="text"
            aria-label="Nhập câu hỏi về phòng"
            placeholder="Nhập câu hỏi về giá phòng, khu vực, ưu đãi tháng đầu..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={loading}
            className="flex-1 h-10 px-3.5 rounded-xl border border-[rgba(27,27,77,0.18)] text-sm text-[#1b1b4d] focus:outline-none focus:border-[#1b1b4d]"
          />
          <button
            type="submit"
            disabled={loading || !inputMessage.trim()}
            aria-label="Gửi câu hỏi"
            className="h-10 px-4 rounded-xl bg-[#1b1b4d] hover:bg-[#2a2a66] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Gửi</span>
          </button>
        </form>
      </div>

      {!isAuthenticated && (
        <p className="text-xs text-[#6b7182] text-center">
          Khách vãng lai có tối đa {quota.maxLimit} lượt hỏi/ngày.{' '}
          <Link to="/login?next=%2Fchatbot" className="text-[#0e3a2c] font-semibold hover:underline">
            Đăng nhập
          </Link>{' '}
          để dùng tới 50 lượt/ngày và lưu lịch sử theo tài khoản.
        </p>
      )}
    </div>
  );
}
