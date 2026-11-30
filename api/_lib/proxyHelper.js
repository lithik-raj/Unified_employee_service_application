/**
 * Shared Vercel serverless request parsing and optional FastAPI upstream forwarding.
 * Falls back transparently to the calibrated local Node ML engine on timeout or missing upstream.
 */

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

async function tryUpstreamMl(path, { method = 'POST', body } = {}) {
  const upstreamBase = process.env.ML_SERVICE_URL;
  if (!upstreamBase) return null;

  const baseUrl = upstreamBase.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const ct = response.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function createMlHandler({ method = 'POST', upstreamPath, localHandler, validate }) {
  return async function handler(req, res) {
    setCors(res);
    if (req.method === 'OPTIONS') return res.status(204).end();
    if (req.method !== method) {
      return res.status(405).json({ message: `Method ${req.method} not allowed` });
    }

    try {
      const body = method === 'GET' ? undefined : parseBody(req);
      if (validate) {
        const validationError = validate(body);
        if (validationError) {
          return res.status(400).json({ message: validationError, detail: validationError });
        }
      }

      const upstream = await tryUpstreamMl(upstreamPath, { method, body });
      if (upstream && typeof upstream === 'object') {
        return res.status(200).json({ ...upstream, execution_mode: 'fastapi' });
      }

      const localResult = localHandler(body);
      return res.status(200).json({ ...localResult, execution_mode: 'serverless' });
    } catch (err) {
      return res.status(500).json({ message: err.message || 'ML inference failed' });
    }
  };
}

module.exports = {
  setCors,
  parseBody,
  tryUpstreamMl,
  createMlHandler,
};
