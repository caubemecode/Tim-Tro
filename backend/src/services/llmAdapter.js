

function getAdapterConfig(override = {}) {
  const provider = String(override.provider || process.env.LLM_PROVIDER || 'gemini')
    .trim()
    .toLowerCase();
  const timeoutMs = Math.max(
    500,
    parseInt(override.timeoutMs ?? process.env.LLM_TIMEOUT_MS ?? '30000', 10) || 30000
  );

  return {
    provider: provider === 'openai' ? 'openai' : 'gemini',
    timeoutMs,
    gemini: {
      apiKey: override.geminiApiKey !== undefined ? override.geminiApiKey : process.env.GEMINI_API_KEY || '',
      model: override.geminiModel || process.env.GEMINI_MODEL || 'gemini-2.0-flash',
      baseUrl: (override.geminiBaseUrl || process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, ''),
    },
    openai: {
      apiKey: override.openaiApiKey !== undefined ? override.openaiApiKey : process.env.OPENAI_API_KEY || '',
      model: override.openaiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: (override.openaiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com').replace(/\/+$/, ''),
    },
  };
}

function classifyHttpError(status) {
  if (status === 401 || status === 403) return 'AUTH_ERROR';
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

async function callGemini({ systemPrompt, history, userMessage, config }) {
  const { apiKey, model, baseUrl } = config.gemini;
  if (!apiKey) {
    return { ok: false, provider: 'gemini', errorCode: 'MISSING_KEY', httpStatus: null, text: null };
  }

  // Pass API key strictly via header x-goog-api-key (never in query string)
  const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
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
      temperature: 0.2,
      maxOutputTokens: 650,
    },
  };

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      },
      config.timeoutMs
    );

    if (!res.ok) {
      return {
        ok: false,
        provider: 'gemini',
        errorCode: classifyHttpError(res.status),
        httpStatus: res.status,
        text: null,
      };
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    if (!text) {
      return { ok: false, provider: 'gemini', errorCode: 'EMPTY_RESPONSE', httpStatus: res.status, text: null };
    }
    return { ok: true, provider: 'gemini', errorCode: null, httpStatus: res.status, text };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { ok: false, provider: 'gemini', errorCode: 'TIMEOUT', httpStatus: null, text: null };
    }
    return { ok: false, provider: 'gemini', errorCode: 'NETWORK_ERROR', httpStatus: null, text: null };
  }
}

async function callOpenAI({ systemPrompt, history, userMessage, config }) {
  const { apiKey, model, baseUrl } = config.openai;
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
          temperature: 0.2,
          max_tokens: 650,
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

/**
 * Invokes ONLY the single currently configured provider.
 */
async function generateChatCompletion({ systemPrompt, history = [], userMessage, configOverride = {} }) {
  const config = getAdapterConfig(configOverride);
  if (config.provider === 'openai') {
    return callOpenAI({ systemPrompt, history, userMessage, config });
  }
  return callGemini({ systemPrompt, history, userMessage, config });
}

module.exports = {
  getAdapterConfig,
  generateChatCompletion,
};
