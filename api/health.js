const { setCors } = require('./_lib/proxyHelper');

module.exports = function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  return res.status(200).json({
    status: 'ok',
    service: 'Unified Employee Service Application API',
    version: '2.1.0',
    mode: 'serverless',
    time: new Date().toISOString(),
  });
};
