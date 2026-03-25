/**
 * Shared AI helper — supports OpenAI (gpt-4o) and Google Gemini
 * Provider is controlled by AI_PROVIDER env var: 'openai' | 'gemini'  (default: openai)
 */

const PROVIDER = () => (process.env.AI_PROVIDER || 'openai').toLowerCase();

/* ── OpenAI ── */
async function callOpenAI({ prompt, systemPrompt, apiKey, maxTokens = 16384, temperature = 0.2, jsonMode = false }) {
  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OpenAI API key required. Set OPENAI_API_KEY in .env');

  const messages = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: prompt });

  const body = {
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    messages,
    max_tokens: maxTokens,
    temperature,
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

/* ── Gemini ── */
async function callGemini({ prompt, systemPrompt, apiKey, maxTokens = 65536, temperature = 0.2, jsonMode = false }) {
  const key = apiKey || process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Gemini API key required. Set GEMINI_API_KEY in .env');

  const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
  const genConfig = { maxOutputTokens: maxTokens, temperature };
  if (jsonMode) genConfig.responseMimeType = 'application/json';

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: fullPrompt }] }],
        generationConfig: genConfig,
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gemini API error: ${res.status}`);
  }

  const data = await res.json();
  if (data.error) throw new Error(data.error.message || 'Gemini API error');
  const parts = data.candidates?.[0]?.content?.parts || [];
  const text = (parts.find(p => !p.thought) || parts[0] || {}).text?.trim() || '';
  if (!text) {
    const reason = data.candidates?.[0]?.finishReason;
    throw new Error(`AI returned empty response. Finish reason: ${reason || 'unknown'}`);
  }
  return text;
}

/* ── Unified call ── */
async function callAI(opts) {
  const provider = PROVIDER();
  if (provider === 'gemini') return callGemini(opts);
  return callOpenAI(opts);
}

/* ── Strip markdown fences from JSON responses ── */
function cleanJSON(text) {
  return text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

/* ── Parse JSON safely ── */
function parseJSON(text) {
  const clean = cleanJSON(text);
  try {
    return JSON.parse(clean);
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('AI returned invalid JSON. Please try again.');
  }
}

/* ── Vision: image + text → code ── */
async function callAIVision({ imageBase64, textPrompt, maxTokens = 16384, temperature = 0.2 }) {
  const provider = PROVIDER();

  if (provider === 'gemini') {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('Gemini API key required. Set GEMINI_API_KEY in .env');

    let base64Data = imageBase64;
    let mimeType = 'image/png';
    if (imageBase64.startsWith('data:')) {
      const m = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (m) { mimeType = m[1]; base64Data = m[2]; }
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [
            { inline_data: { mime_type: mimeType, data: base64Data } },
            { text: textPrompt },
          ]}],
          generationConfig: { maxOutputTokens: maxTokens, temperature },
        }),
      }
    );
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `Gemini error: ${res.status}`); }
    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    return (parts.find(p => !p.thought) || parts[0] || {}).text?.trim() || '';
  }

  // OpenAI vision (gpt-4o)
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OpenAI API key required. Set OPENAI_API_KEY in .env');

  const imageUrl = imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${imageBase64}`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      messages: [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: imageUrl, detail: 'high' } },
          { type: 'text', text: textPrompt },
        ],
      }],
      max_tokens: maxTokens,
      temperature,
    }),
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `OpenAI error: ${res.status}`); }
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

module.exports = { callAI, callOpenAI, callGemini, callAIVision, parseJSON, cleanJSON };
