const {
  resolveGoogleApiKey,
  resolveGoogleConfig,
  maskApiKey,
} = require('../config/googleAiKey');

function getAdapterConfig(override = {}) {
  const provider = String(override.provider || process.env.LLM_PROVIDER || 'gemini')
    .trim()
    .toLowerCase();
  const timeoutMs = Math.max(
    500,
    parseInt(override.timeoutMs ?? process.env.LLM_TIMEOUT_MS ?? '30000', 10) || 30000
  );

  const dynGoogle = resolveGoogleConfig();
  const resolvedGeminiKey =
    override.geminiApiKey !== undefined ? override.geminiApiKey : dynGoogle.apiKey;

  return {
    provider: provider === 'openai' ? 'openai' : 'gemini',
    timeoutMs,
    gemini: {
      apiKey: resolvedGeminiKey,
      model: override.geminiModel || dynGoogle.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      temperature: override.temperature ?? dynGoogle.temperature ?? 0.65,
      maxOutputTokens: override.maxOutputTokens ?? dynGoogle.maxOutputTokens ?? 1000,
      baseUrl: (override.geminiBaseUrl || process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, ''),
    },
    openai: {
      apiKey: override.openaiApiKey !== undefined ? override.openaiApiKey : process.env.OPENAI_API_KEY || '',
      model: override.openaiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: override.temperature ?? 0.55,
      maxOutputTokens: override.maxOutputTokens ?? 1000,
      baseUrl: (override.openaiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com').replace(/\/+$/, ''),
    },
  };
}

function isGoogleApiKeyConfigured() {
  return Boolean(resolveGoogleApiKey());
}

function getGoogleConfigSummary() {
  const cfg = resolveGoogleConfig();
  return {
    configured: Boolean(cfg.apiKey),
    maskedKey: maskApiKey(cfg.apiKey),
    model: cfg.model,
    temperature: cfg.temperature,
  };
}

function classifyHttpError(status) {
  if (status === 401 || status === 403 || status === 400) return 'AUTH_ERROR';
  if (status === 429) return 'RATE_LIMIT';
  if (status >= 500) return 'UPSTREAM_ERROR';
  return 'BAD_REQUEST';
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function sendSingleGeminiRequest({ baseUrl, model, apiKey, body, timeoutMs }) {
  const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  return fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    },
    timeoutMs
  );
}

async function callGemini({ systemPrompt, history, userMessage, config }) {
  const { apiKey, model, baseUrl, temperature, maxOutputTokens } = config.gemini;
  if (!apiKey) {
    return { ok: false, provider: 'gemini', errorCode: 'MISSING_KEY', httpStatus: null, text: null };
  }

  const contents = [];
  for (const turn of history || []) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(turn.content || '') }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: String(userMessage || '') }] });

  const body = {
    systemInstruction: {
      parts: [{ text: String(systemPrompt || '') }],
    },
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens,
    },
  };

  try {
    let usedModel = model;
    let res = await sendSingleGeminiRequest({
      baseUrl,
      model: usedModel,
      apiKey,
      body,
      timeoutMs: config.timeoutMs,
    });

    // If real Google endpoint returns 404 on newer/older model alias, auto-fallback once to gemini-2.0-flash
    if (
      res.status === 404 &&
      baseUrl.includes('generativelanguage.googleapis.com') &&
      usedModel !== 'gemini-2.0-flash'
    ) {
      usedModel = 'gemini-2.0-flash';
      res = await sendSingleGeminiRequest({
        baseUrl,
        model: usedModel,
        apiKey,
        body,
        timeoutMs: config.timeoutMs,
      });
    }

    if (!res.ok) {
      return {
        ok: false,
        provider: 'gemini',
        model: usedModel,
        errorCode: classifyHttpError(res.status),
        httpStatus: res.status,
        text: null,
      };
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    if (!text) {
      return {
        ok: false,
        provider: 'gemini',
        model: usedModel,
        errorCode: 'EMPTY_RESPONSE',
        httpStatus: res.status,
        text: null,
      };
    }
    return { ok: true, provider: 'gemini', model: usedModel, errorCode: null, httpStatus: res.status, text };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { ok: false, provider: 'gemini', errorCode: 'TIMEOUT', httpStatus: null, text: null };
    }
    return { ok: false, provider: 'gemini', errorCode: 'NETWORK_ERROR', httpStatus: null, text: null };
  }
}

async function callOpenAI({ systemPrompt, history, userMessage, config }) {
  const { apiKey, model, baseUrl, temperature, maxOutputTokens } = config.openai;
  if (!apiKey) {
    return { ok: false, provider: 'openai', errorCode: 'MISSING_KEY', httpStatus: null, text: null };
  }

  const endpoint = `${baseUrl}/v1/chat/completions`;
  const messages = [{ role: 'system', content: String(systemPrompt || '') }];
  for (const turn of history || []) {
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: String(turn.content || ''),
    });
  }
  messages.push({ role: 'user', content: String(userMessage || '') });

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: maxOutputTokens,
        }),
      },
      config.timeoutMs
    );

    if (!res.ok) {
      return {
        ok: false,
        provider: 'openai',
        errorCode: classifyHttpError(res.status),
        httpStatus: res.status,
        text: null,
      };
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim() || null;
    if (!text) {
      return { ok: false, provider: 'openai', errorCode: 'EMPTY_RESPONSE', httpStatus: res.status, text: null };
    }
    return { ok: true, provider: 'openai', errorCode: null, httpStatus: res.status, text };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { ok: false, provider: 'openai', errorCode: 'TIMEOUT', httpStatus: null, text: null };
    }
    return { ok: false, provider: 'openai', errorCode: 'NETWORK_ERROR', httpStatus: null, text: null };
  }
}

async function generateChatCompletion({ systemPrompt, history = [], userMessage, configOverride = {} }) {
  const config = getAdapterConfig(configOverride);
  if (config.provider === 'openai') {
    return callOpenAI({ systemPrompt, history, userMessage, config });
  }
  return callGemini({ systemPrompt, history, userMessage, config });
}

module.exports = {
  getAdapterConfig,
  isGoogleApiKeyConfigured,
  getGoogleConfigSummary,
  generateChatCompletion,
};
