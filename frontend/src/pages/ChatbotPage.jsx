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
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  KeyRound,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatVndPrice } from '../components/rooms/RoomCard';

const INTRO_MESSAGE = {
  role: 'assistant',
  text: 'Chào bạn! Bạn đang tìm phòng quanh trường nào ở miền Bắc, Trung hay Nam và tài chính tầm bao nhiêu một tháng? Bạn có thể nhắn tự nhiên như "tầm 2 củ rưỡi cả điện nước gần Công nghiệp Nhổn", "trọ gác lửng ở Pleiku Gia Lai" hoặc "so sánh phòng 1 và phòng 2" để mình kẻ bảng đối chiếu từng khoản cho dễ chọn nhé.',
  rooms: [],
};

const QUICK_PROMPTS = [
  'So sánh phòng số 1 và số 2',
  'Tầm 2tr5 gần HaUI CS1 có phòng nào?',
  'Tìm phòng trọ tại Pleiku Gia Lai',
  'Phòng gần Làng Đại học Thủ Đức TP.HCM',
  'Học viện Kỹ thuật Quân sự có thuê trọ ngoài không?',
];

function renderFormattedText(rawText) {
  const parts = String(rawText || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#14201b]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

// Tư vấn tìm phòng, đối chiếu chi phí và gắn khóa Gemini
export default function ChatbotPage() {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState([INTRO_MESSAGE]);
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem('safestay_chat_sid') || null);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState({ remaining: 10, maxLimit: 10 });
  const [googleKeyActive, setGoogleKeyActive] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [quickKeyInput, setQuickKeyInput] = useState('');
  const [quickKeyModel, setQuickKeyModel] = useState('gemini-2.5-flash');
  const [quickKeyTemp, setQuickKeyTemp] = useState('0.65');
  const [quickKeySaving, setQuickKeySaving] = useState(false);
  const [quickKeyMsg, setQuickKeyMsg] = useState({ type: '', text: '' });
  const [lastFailedTurn, setLastFailedTurn] = useState(null);
  const scrollBoxRef = useRef(null);
  const hasInteractedRef = useRef(false);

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
          setGoogleKeyActive(Boolean(qRes.data.googleKeyActive));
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
    if (!hasInteractedRef.current) return;
    if (scrollBoxRef.current) {
      scrollBoxRef.current.scrollTo({
        top: scrollBoxRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, loading]);

  const sendTurn = async (text, retryRequestId = null) => {
    const clean = String(text || '').trim();
    if (!clean || loading) return;

    hasInteractedRef.current = true;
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
        if (typeof res.data.googleKeyActive === 'boolean') {
          setGoogleKeyActive(res.data.googleKeyActive);
        }
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: res.data.reply,
            rooms: res.data.rooms || [],
            comparisonTable: res.data.comparisonTable || null,
            boardingOnly: Boolean(res.data.boardingOnly),
            boardingNotice: res.data.boardingNotice || null,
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
            'Hiện chưa nhận được phản hồi do đường truyền gián đoạn. Bạn bấm Thử lại hoặc mở trực tiếp mục Tìm phòng và So sánh nhé.',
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
      hasInteractedRef.current = false;
      setMessages([INTRO_MESSAGE]);
      setLastFailedTurn(null);
    } catch {
    }
  };

  const handleSaveQuickGeminiKey = async (e) => {
    e.preventDefault();
    setQuickKeyMsg({ type: '', text: '' });
    setQuickKeySaving(true);
    try {
      const saveRes = await api.put('/admin/gemini-config', {
        apiKey: quickKeyInput.trim(),
        model: quickKeyModel,
        temperature: parseFloat(quickKeyTemp),
      });
      if (saveRes.data?.success) {
        setGoogleKeyActive(Boolean(saveRes.data.googleKeyActive));
        if (quickKeyInput.trim()) {
          const testRes = await api.post('/admin/gemini-test', {
            model: quickKeyModel,
            temperature: parseFloat(quickKeyTemp),
          });
          setQuickKeyMsg({
            type: 'success',
            text: `${saveRes.data.message}\nThử nghiệm Gemini: "${testRes.data?.reply || 'OK'}"`,
          });
        } else {
          setQuickKeyMsg({ type: 'success', text: saveRes.data.message });
        }
        setQuickKeyInput('');
      }
    } catch (err) {
      setQuickKeyMsg({
        type: 'error',
        text: err.response?.data?.message || 'Chưa lưu hoặc kiểm tra được Gemini API Key.',
      });
    } finally {
      setQuickKeySaving(false);
    }
  };

  return (
    <div className="ss-wrap max-w-5xl py-6 space-y-5">
      <div className="ss-phead flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[clamp(28px,3.8vw,44px)] text-[#14201b] leading-[1.08]">
            Hỏi đáp & đối chiếu phòng trọ
          </h1>
          <p className="text-sm text-[#4a5650] mt-2 max-w-[58ch]">
            Tra nhanh phòng đang trống quanh hơn 160 trường đại học Bắc · Trung · Nam, kiểm tra quy định nội trú khối Quân đội / Công an và xuất bảng so sánh chi tiết từng khoản phí.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {googleKeyActive && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#eef8d9] border border-[rgba(14,58,44,0.2)] text-xs font-semibold text-[#0e3a2c]">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span>Gemini đang bật</span>
            </span>
          )}
          {user?.VaiTro === 'QUANTRIVIEN' && (
            <button
              type="button"
              onClick={() => {
                setQuickKeyMsg({ type: '', text: '' });
                setKeyModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0e3a2c] text-[#c4f26a] text-xs font-semibold hover:bg-[#17503e]"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{googleKeyActive ? 'Cấu hình Gemini Key' : 'Gắn API Gemini'}</span>
            </button>
          )}
          <div className="text-xs bg-white px-3.5 py-2 rounded-full border border-[rgba(20,32,27,0.1)]">
            <span className="text-[#4a5650]">Hôm nay còn: </span>
            <strong className="text-[#0e3a2c] font-mono tabular-nums">
              {quota.remaining}/{quota.maxLimit} lượt
            </strong>
          </div>
          <button
            type="button"
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[rgba(20,32,27,0.14)] text-xs font-semibold text-[#14201b] hover:text-[#b4232f] hover:border-[#b4232f]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Làm mới cuộc trò chuyện</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[rgba(20,32,27,0.1)] shadow-sm flex flex-col h-[600px] overflow-hidden">
        <div ref={scrollBoxRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-2.5 ${
                msg.comparisonTable ? 'max-w-full' : 'max-w-[94%] sm:max-w-[86%]'
              } ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
            >
              <div className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center bg-[#0e3a2c] text-white mt-0.5">
                {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <MessageCircleQuestion className="w-3.5 h-3.5" />}
              </div>

              <div className="space-y-3 min-w-0 flex-1">
                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#0e3a2c] text-white rounded-tr-sm inline-block'
                      : msg.isError
                      ? 'bg-[#ffe9a8]/55 border border-[rgba(154,91,0,0.22)] text-[#14201b] rounded-tl-sm'
                      : 'bg-[#f4f2ec] border border-[rgba(20,32,27,0.1)] text-[#14201b] rounded-tl-sm'
                  }`}
                >
                  {msg.role === 'user' ? msg.text : renderFormattedText(msg.text)}
                </div>

                {msg.boardingOnly && msg.boardingNotice && (
                  <div className="p-3.5 rounded-xl bg-[#eef8d9] border border-[rgba(14,58,44,0.18)] flex items-start gap-2.5 text-xs text-[#14201b]">
                    <ShieldAlert className="w-4 h-4 text-[#0e3a2c] shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold text-[#0e3a2c] block">Trường nội trú tập trung (không thuê trọ bên ngoài)</strong>
                      <span className="text-[#4a5650]">{msg.boardingNotice}</span>
                    </div>
                  </div>
                )}

                {msg.comparisonTable && msg.comparisonTable.columns?.length >= 2 && (
                  <div className="rounded-xl border border-[rgba(20,32,27,0.14)] bg-white overflow-hidden shadow-sm">
                    <div className="px-4 py-2.5 bg-[#e3efe8] border-b border-[rgba(20,32,27,0.1)] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0e3a2c]">
                        Bảng đối chiếu trực tiếp ({msg.comparisonTable.occupantCount} người ở)
                      </span>
                      <Link
                        to={msg.comparisonTable.comparePageUrl || '/compare'}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e3a2c] hover:underline"
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>Mở trang So sánh đầy đủ</span>
                      </Link>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse min-w-[540px]">
                        <thead>
                          <tr className="bg-[#f6f4ee] border-b border-[rgba(20,32,27,0.1)] text-left">
                            <th className="p-3 font-semibold text-[#4a5650] w-40">Tiêu chí đối chiếu</th>
                            {msg.comparisonTable.columns.map((col) => (
                              <th key={col.maTin} className="p-3 align-top border-l border-[rgba(20,32,27,0.08)]">
                                <div className="flex items-center justify-between gap-1.5">
                                  <Link to={col.url} className="font-bold text-[#0e3a2c] hover:underline">
                                    {col.label}
                                  </Link>
                                  {col.isLowestCompleteCost && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eef8d9] text-[#0e3a2c] text-[10px] font-semibold">
                                      <CheckCircle2 className="w-3 h-3" /> Tiết kiệm nhất
                                    </span>
                                  )}
                                </div>
                                <p className="font-medium text-[#14201b] line-clamp-2 mt-0.5">{col.title}</p>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[rgba(20,32,27,0.08)]">
                          {msg.comparisonTable.rows.map((row) => (
                            <tr key={row.criterion} className={row.highlight ? 'bg-[#eef8d9]/45 font-semibold' : 'bg-white'}>
                              <td className="p-2.5 text-[#4a5650] font-medium">{row.criterion}</td>
                              {row.values.map((val, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`p-2.5 border-l border-[rgba(20,32,27,0.08)] tabular-nums ${
                                    row.highlight ? 'text-[#0e3a2c] font-bold' : 'text-[#14201b]'
                                  }`}
                                >
                                  {val}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {!msg.comparisonTable && msg.rooms?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {msg.rooms.map((r) => (
                      <div key={r.MaTin} className="p-3 rounded-xl bg-white border border-[rgba(20,32,27,0.1)] space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-[#14201b] line-clamp-1">
                            #{r.MaTin} · {r.TieuDe}
                          </span>
                          <span className="font-mono font-bold text-[#0e3a2c] shrink-0">
                            {formatVndPrice(r.GiaThue)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6b766f] truncate">
                          {r.TenKhuVuc}{r.TinhThanh ? ` (${r.TinhThanh})` : ''} · {r.distanceLabel}
                        </p>
                        {r.bestVoucher && (
                          <p className="text-[11px] font-semibold text-[#4a3500] bg-[#ffe9a8] inline-block px-2 py-0.5 rounded-full">
                            Giảm {formatVndPrice(r.bestVoucher.discountAmount)} tháng đầu
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1.5 border-t border-[rgba(20,32,27,0.08)]">
                          <span className="text-[11px] text-[#4a5650]">
                            {r.costCalculation?.hasMissingFees
                              ? 'Cần hỏi thêm đơn giá phụ phí'
                              : `Tổng ước tính: ~${formatVndPrice(r.costCalculation?.totals?.monthlyTotal)}`}
                          </span>
                          <Link
                            to={`/rooms/${r.MaTin}`}
                            className="text-[#0e3a2c] font-semibold inline-flex items-center gap-1 hover:underline"
                          >
                            Chi tiết <ExternalLink className="w-3 h-3" />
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b] hover:border-[#14201b]"
                    >
                      <Search className="w-3.5 h-3.5 text-[#0e3a2c]" /> Mở bộ lọc phòng
                    </Link>
                    <Link
                      to={msg.fallbackLinks.compareUrl || '/compare'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b] hover:border-[#14201b]"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-[#0e3a2c]" /> Mở bảng so sánh
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-[#6b766f] pl-9">Đang kiểm tra phòng trống và tính chi phí...</div>
          )}

          {lastFailedTurn && !loading && (
            <div className="pl-9">
              <button
                type="button"
                onClick={() => sendTurn(lastFailedTurn.text, lastFailedTurn.requestId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0e3a2c] text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Gửi lại câu vừa rồi
              </button>
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-[#f4f2ec] border-t border-[rgba(20,32,27,0.08)] flex items-center gap-2 overflow-x-auto text-xs">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendTurn(q)}
              disabled={loading}
              className="px-3 py-1.5 rounded-full bg-white border border-[rgba(20,32,27,0.12)] hover:border-[#0e3a2c] text-[#14201b] text-[11.5px] whitespace-nowrap transition-colors"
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
          className="p-3 bg-white border-t border-[rgba(20,32,27,0.1)] flex items-center gap-2"
        >
          <input
            type="text"
            aria-label="Nhập câu hỏi về phòng"
            placeholder="Ví dụ: So sánh phòng 1 và 2, hoặc tìm trọ gần ĐH Bách Khoa Đà Nẵng..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={loading}
            className="flex-1 h-11 px-3.5 rounded-xl border border-[rgba(20,32,27,0.18)] text-sm text-[#14201b] focus:outline-none focus:border-[#0e3a2c]"
          />
          <button
            type="submit"
            disabled={loading || !inputMessage.trim()}
            aria-label="Gửi câu hỏi"
            className="h-11 px-5 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Gửi</span>
          </button>
        </form>
      </div>

      {!isAuthenticated && (
        <p className="text-xs text-[#6b766f] text-center">
          Khách chưa đăng nhập có {quota.maxLimit} lượt hỏi mỗi ngày.{' '}
          <Link to="/login?next=%2Fchatbot" className="text-[#0e3a2c] font-semibold hover:underline">
            Đăng nhập tài khoản
          </Link>{' '}
          để dùng tới 50 lượt/ngày và lưu lại cuộc trò chuyện.
        </p>
      )}

      {keyModalOpen && user?.VaiTro === 'QUANTRIVIEN' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cấu hình Google Gemini API Key"
          className="fixed inset-0 z-[80] bg-black/55 flex items-center justify-center p-4"
          onClick={() => setKeyModalOpen(false)}
        >
          <form
            onSubmit={handleSaveQuickGeminiKey}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[rgba(20,32,27,0.14)] shadow-2xl w-full max-w-lg p-5 space-y-4 text-xs sm:text-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg text-[#14201b] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0e3a2c]" />
                  <span>Gắn Google Gemini API Key</span>
                </h2>
                <p className="text-xs text-[#4a5650] mt-1">
                  Lấy mã miễn phí tại <strong>aistudio.google.com/apikey</strong> (bắt đầu bằng <code className="font-mono">AIza...</code>) rồi dán vào dưới đây để Chatbot trò chuyện tự nhiên, giàu cảm xúc ngay lập tức.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKeyModalOpen(false)}
                className="w-8 h-8 rounded-full border border-[rgba(20,32,27,0.14)] grid place-items-center text-[#14201b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-[#14201b] mb-1 text-xs">
                  Google Gemini API Key
                </label>
                <input
                  type="password"
                  value={quickKeyInput}
                  onChange={(e) => setQuickKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] font-mono text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#14201b] mb-1 text-xs">Model</label>
                  <select
                    value={quickKeyModel}
                    onChange={(e) => setQuickKeyModel(e.target.value)}
                    className="w-full h-10 !py-0 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] bg-white text-xs sm:text-sm"
                  >
                    <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                    <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#14201b] mb-1 text-xs">
                    Độ cảm xúc ({quickKeyTemp})
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="1"
                    value={quickKeyTemp}
                    onChange={(e) => setQuickKeyTemp(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[rgba(20,32,27,0.18)] font-mono text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>

            {quickKeyMsg.text && (
              <div
                className={`p-3 rounded-xl border text-xs whitespace-pre-line ${
                  quickKeyMsg.type === 'success'
                    ? 'bg-[#eef8d9] border-[rgba(14,58,44,0.2)] text-[#0e3a2c]'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {quickKeyMsg.text}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setKeyModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-[rgba(20,32,27,0.18)] text-xs font-semibold text-[#14201b]"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={quickKeySaving}
                className="h-9 px-4 rounded-xl bg-[#0e3a2c] hover:bg-[#17503e] text-white text-xs font-semibold"
              >
                {quickKeySaving ? 'Đang lưu & kiểm tra...' : 'Lưu & Kích hoạt ngay'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
