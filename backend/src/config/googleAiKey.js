/**
 * =========================================================================
 * CẤU HÌNH GOOGLE GEMINI API KEY CHO CHATBOT TƯ VẤN PHÒNG TRỌ SAFESTAY
 * =========================================================================
 * Cách 1 (Gắn trong code): Dán mã Google AI Studio API Key (bắt đầu bằng "AIza...")
 *   vào biến GOOGLE_GEMINI_API_KEY ở dòng bên dưới rồi bấm Ctrl + S.
 *   Hệ thống tự nhận diện thay đổi file ngay lập tức mà KHÔNG cần tắt/bật lại server!
 *
 * Cách 2 (Gắn ngay trên Web): Đăng nhập Quản trị viên (/admin -> Kho tri thức & File Train)
 *   hoặc bấm nút "Gắn API Gemini" ngay trên trang Hỏi về phòng (/chatbot) để dán & test key trực tiếp.
 */

const fs = require('fs');
const path = require('path');

const GOOGLE_GEMINI_API_KEY = ''; // <-- DÁN GOOGLE GEMINI API KEY ("AIza...") VÀO GIỮA HAI DẤU NHÁY NÀY

const GOOGLE_GEMINI_CONFIG = {
  // Model khuyến nghị của Google: 'gemini-2.5-flash' (tự dự phòng sang 'gemini-2.0-flash' nếu cần)
  model: 'gemini-2.5-flash',

  // Độ cảm xúc & tự nhiên (0.6 - 0.75 giúp trò chuyện ấm áp, đồng cảm, giàu cảm xúc như anh/chị khóa trên
  // mà vẫn giữ chính xác 100% số tiền và mã phòng từ SQL Server)
  temperature: 0.65,

  // Độ dài tối đa mỗi câu trả lời
  maxOutputTokens: 1000,
};

let cachedFileMtime = 0;
let cachedEnvMtime = 0;
let cachedParsed = {
  apiKey: GOOGLE_GEMINI_API_KEY,
  model: GOOGLE_GEMINI_CONFIG.model,
  temperature: GOOGLE_GEMINI_CONFIG.temperature,
  maxOutputTokens: GOOGLE_GEMINI_CONFIG.maxOutputTokens,
  envKey: '',
};

function refreshDynamicGoogleConfig() {
  try {
    const stat = fs.statSync(__filename);
    if (stat.mtimeMs !== cachedFileMtime) {
      cachedFileMtime = stat.mtimeMs;
      const src = fs.readFileSync(__filename, 'utf8');
      const keyMatch = src.match(/const\s+GOOGLE_GEMINI_API_KEY\s*=\s*['"`]([^'"`]*)['"`]/);
      const modelMatch = src.match(/model:\s*['"`]([^'"`]+)['"`]/);
      const tempMatch = src.match(/temperature:\s*([0-9.]+)/);
      if (keyMatch) cachedParsed.apiKey = keyMatch[1].trim();
      if (modelMatch) cachedParsed.model = modelMatch[1].trim();
      if (tempMatch && Number.isFinite(parseFloat(tempMatch[1]))) {
        cachedParsed.temperature = parseFloat(tempMatch[1]);
      }
    }
  } catch {
    // fallback to initial constants
  }

  try {
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      const envStat = fs.statSync(envPath);
      if (envStat.mtimeMs !== cachedEnvMtime) {
        cachedEnvMtime = envStat.mtimeMs;
        const envRaw = fs.readFileSync(envPath, 'utf8');
        const envMatch = envRaw.match(/^[ \t]*GEMINI_API_KEY[ \t]*=[ \t]*['"]?([^\r\n'"]*)['"]?/m);
        cachedParsed.envKey = envMatch ? envMatch[1].trim() : '';
      }
    }
  } catch {
    // ignore
  }

  return cachedParsed;
}

function resolveGoogleApiKey() {
  const dyn = refreshDynamicGoogleConfig();
  const inlineKey = String(dyn.apiKey || '').trim();
  if (inlineKey && !inlineKey.includes('PASTE_') && !inlineKey.includes('DAN_API_KEY')) {
    return inlineKey;
  }
  const envFileKey = String(dyn.envKey || '').trim();
  if (envFileKey) return envFileKey;
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function resolveGoogleConfig() {
  const dyn = refreshDynamicGoogleConfig();
  return {
    apiKey: resolveGoogleApiKey(),
    model: dyn.model || GOOGLE_GEMINI_CONFIG.model,
    temperature: dyn.temperature ?? GOOGLE_GEMINI_CONFIG.temperature,
    maxOutputTokens: dyn.maxOutputTokens || GOOGLE_GEMINI_CONFIG.maxOutputTokens,
  };
}

function maskApiKey(rawKey) {
  const k = String(rawKey || '').trim();
  if (!k) return '';
  if (k.length <= 10) return `${k.slice(0, 3)}***`;
  return `${k.slice(0, 6)}...${k.slice(-4)}`;
}

function saveGoogleApiKeyToConfigFile({ apiKey, model, temperature }) {
  const cur = refreshDynamicGoogleConfig();
  const nextKey = apiKey !== undefined ? String(apiKey || '').trim().replace(/['"`\\\r\n]/g, '') : cur.apiKey;
  const nextModel = model ? String(model).trim().replace(/['"`\\\r\n]/g, '') : cur.model || 'gemini-2.5-flash';
  const parsedTemp = temperature !== undefined ? parseFloat(temperature) : cur.temperature;
  const nextTemp = Number.isFinite(parsedTemp) ? Math.min(1, Math.max(0, parsedTemp)) : 0.65;

  let src = fs.readFileSync(__filename, 'utf8');
  src = src.replace(
    /const\s+GOOGLE_GEMINI_API_KEY\s*=\s*['"`][^'"`]*['"`];/,
    `const GOOGLE_GEMINI_API_KEY = '${nextKey}';`
  );
  src = src.replace(/model:\s*['"`][^'"`]+['"`],/, `model: '${nextModel}',`);
  src = src.replace(/temperature:\s*[0-9.]+,/, `temperature: ${nextTemp},`);

  fs.writeFileSync(__filename, src, 'utf8');
  cachedFileMtime = 0;
  return resolveGoogleConfig();
}

module.exports = {
  GOOGLE_GEMINI_API_KEY,
  GOOGLE_GEMINI_CONFIG,
  resolveGoogleApiKey,
  resolveGoogleConfig,
  maskApiKey,
  saveGoogleApiKeyToConfigFile,
};
