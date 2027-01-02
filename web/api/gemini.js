const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const _rateBuckets = new Map();

function isAllowedHost(host) {
  if (!host) return false;
  if (host === 'folio-planner-gamma.vercel.app') return true;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  return /^folio-planner-[a-z0-9-]+-ryota-1017\.vercel\.app$/.test(host);
}

function checkRateLimit(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = _rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
  }
  bucket.count += 1;
  _rateBuckets.set(ip, bucket);
  if (_rateBuckets.size > 500) {
    for (const [k, v] of _rateBuckets) {
      if (now - v.start > RATE_WINDOW_MS) _rateBuckets.delete(k);
    }
  }
  return bucket.count <= RATE_MAX_REQUESTS;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const originOrReferer = req.headers.origin || req.headers.referer || '';
  if (!originOrReferer) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }
  try {
    const host = new URL(originOrReferer).hostname;
    if (!isAllowedHost(host)) {
      return res.status(403).json({ error: 'Forbidden origin' });
    }
  } catch (e) {
    return res.status(403).json({ error: 'Invalid origin' });
  }

  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin') {
    return res.status(403).json({ error: 'Cross-site request blocked' });
  }

  if (!checkRateLimit(req)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server Gemini API key is not configured' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    if (prompt.length > 20000) {
      return res.status(400).json({ error: 'Prompt is too long' });
    }

    const upstream = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      console.error('Gemini upstream error:', upstream.status, errText.slice(0, 300));
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({
        error: `Gemini API Error: ${upstream.status}`
      });
    }

    const data = await upstream.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return res.status(200).json({ text });
  } catch (err) {
    console.error('Gemini proxy internal error:', err && err.message ? err.message : err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
