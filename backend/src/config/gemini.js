
const fs = require('fs');
const path = require('path');

// Cấu hình khóa Google Gemini API (hỗ trợ tự nhận khi lưu file)
const GOOGLE_GEMINI_API_KEY = '';

const GOOGLE_GEMINI_CONFIG = {
  model: 'gemini-2.5-flash',

  temperature: 0.65,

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

// Đọc lại khóa mới mà không cần khởi động lại server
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

// Ghi khóa cấu hình từ giao diện quản trị vào file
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
