import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, Send, Sparkles, User, RefreshCw, AlertCircle, 
  MapPin, Compass, ExternalLink, GitCompare, ShieldCheck
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export default function ChatbotPage() {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Xin chào bạn! Mình là **SafeStay AI** – trợ lý tư vấn tìm phòng trọ và ghép người ở thông minh quanh Trường Đại học Công nghiệp Hà Nội (HaUI).\n\nBạn có thể hỏi mình bất cứ điều gì, ví dụ:\n- *"Tìm phòng trọ khép kín dưới 3 triệu gần HaUI CS1"*\n- *"So sánh phòng số 1 và số 2"*\n- *"Khu vực Nhổn và Cầu Diễn mưa to có hay bị ngập không?"*\n- *"Cách tính chi phí tiền điện nước thực tế khi ở 2 người?"*',
      rooms: []
    }
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState({ remaining: 10, maxLimit: 10 });
  const messagesEndRef = useRef(null);

  useEffect(() => {
    async function loadQuota() {
      try {
        const res = await api.get('/chatbot/quota');
        if (res.data.success) {
          setQuota(res.data.quota);
        }
      } catch (e) {
        // Ignored
      }
    }
    loadQuota();
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend = null) => {
    const text = textToSend || inputMessage;
    if (!text || text.trim() === '' || loading) return;

    const userMsg = { role: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      const res = await api.post('/chatbot/chat', { message: text });
      if (res.data.success) {
        const aiMsg = {
          role: 'assistant',
          text: res.data.reply,
          rooms: res.data.rooms || []
        };
        setMessages(prev => [...prev, aiMsg]);
        if (res.data.quotaRemaining !== undefined) {
          setQuota(prev => ({ ...prev, remaining: res.data.quotaRemaining }));
        }
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          text: res.data.message || 'Xin lỗi, hiện tại hệ thống AI đang bận. Bạn vui lòng thử lại sau giây lát nhé!',
          rooms: []
        }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: err.response?.data?.message || 'Không thể kết nối đến máy chủ AI. Vui lòng kiểm tra lại đường truyền.',
        rooms: []
      }]);
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts = [
    'Tìm phòng dưới 3 triệu gần HaUI CS1',
    'So sánh phòng số 1 và số 2',
    'Khu vực Nhổn mưa lớn có ngập không?',
    'Cách nhận biết chủ trọ lừa cọc qua mạng?'
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-4">
      
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-brand-500/20">
            <Bot className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">SafeStay AI Assistant</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Online • HaUI Knowledge
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Hỗ trợ tra cứu dữ liệu CSDL thật, tính chi phí và đối chiếu cảnh báo ngập
            </p>
          </div>
        </div>

        {/* Quota Badge */}
        <div className="text-left sm:text-right bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
          <span className="text-[11px] text-slate-400 font-medium block">Hạn mức hỏi AI hôm nay:</span>
          <span className="text-xs font-bold text-brand-700">
            {quota.remaining} / {quota.maxLimit} câu còn lại
          </span>
          <span className="text-[10px] text-slate-400 block">
            {isAuthenticated ? 'Tài khoản thành viên' : 'Khách vãng lai (Đăng nhập để nhận 50 câu/ngày)'}
          </span>
        </div>
      </div>

      {/* CHAT MESSAGES CONTAINER */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col h-[580px] overflow-hidden">
        
        {/* Messages scroll area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`flex gap-3 max-w-[85%] ${
                msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
              }`}
            >
              {/* Avatar */}
              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${
                msg.role === 'user'
                  ? 'bg-slate-800 text-white'
                  : 'bg-brand-600 text-white shadow-sm'
              }`}>
                {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              {/* Message Bubble */}
              <div className="space-y-3">
                <div className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white rounded-tr-none'
                    : 'bg-slate-50 text-slate-800 border border-slate-200/80 rounded-tl-none whitespace-pre-line'
                }`}>
                  {msg.text}
                </div>

                {/* ATTACHED REAL ROOM CARDS IN AI MESSAGE */}
                {msg.rooms && msg.rooms.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {msg.rooms.map(room => (
                      <div
                        key={room.MaTin}
                        className="bg-white p-3.5 rounded-2xl border border-brand-200 shadow-sm space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-800 line-clamp-1">{room.TieuDe}</span>
                          <span className="text-brand-700 font-extrabold whitespace-nowrap">
                            {(room.GiaThue / 1000000).toFixed(1)} tr
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1">📍 {room.DiaChiChiTiet}</p>

                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                          <span className="text-slate-600">Cách trường: <strong>{room.distanceKm || 1.2} km</strong></span>
                          <Link
                            to={`/rooms/${room.MaTin}`}
                            className="text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1"
                          >
                            Xem phòng <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 max-w-[80%] mr-auto items-center">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl rounded-tl-none text-xs text-slate-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-500 animate-bounce"></span>
                <span className="w-2 h-2 rounded-full bg-brand-500 animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 rounded-full bg-brand-500 animate-bounce [animation-delay:0.4s]"></span>
                <span>SafeStay AI đang tra cứu CSDL thực tế...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick sample prompt buttons */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-slate-400 font-medium shrink-0">Gợi ý câu hỏi:</span>
          {samplePrompts.map((p, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(p)}
              disabled={loading}
              className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-brand-400 text-slate-600 text-[11px] whitespace-nowrap transition"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Hỏi SafeStay AI về phòng trọ, so sánh giá hoặc nguy cơ ngập lụt..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={loading}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white font-medium"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              className="p-3 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white rounded-2xl shadow-sm transition shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>

      </div>

    </div>
  );
}
