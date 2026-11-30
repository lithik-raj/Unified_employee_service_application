const mlEngine = require('../_lib/mlEngine');
const { createMlHandler } = require('../_lib/proxyHelper');

module.exports = createMlHandler({
  method: 'POST',
  upstreamPath: '/detect-anomaly',
  localHandler: (body) => mlEngine.detectAnomaly(body),
});
