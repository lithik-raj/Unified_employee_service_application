const { setCors, parseBody } = require('../_lib/proxyHelper');
const { authenticateDemoUser } = require('../_lib/demoUsers');

function issueToken(user) {
  try {
    const jwt = require('jsonwebtoken');
    return jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'nexus_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  } catch {
    return Buffer.from(JSON.stringify({ id: user._id, email: user.email, role: user.role })).toString('base64url');
  }
}

module.exports = function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ message: `Method ${req.method} not allowed` });
  }

  const { email, password } = parseBody(req);
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password required' });
  }

  const result = authenticateDemoUser(email, password);
  if (result.found) {
    if (!result.authenticated) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = issueToken(result.user);
    return res.status(200).json({
      token,
      user: result.user,
      source: 'serverless-demo',
    });
  }

  return res.status(503).json({
    fallback: true,
    message: 'Primary database unavailable in serverless mode',
  });
};
