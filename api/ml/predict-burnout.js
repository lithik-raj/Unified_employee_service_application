const mlEngine = require('../_lib/mlEngine');
const { createMlHandler } = require('../_lib/proxyHelper');

module.exports = createMlHandler({
  method: 'POST',
  upstreamPath: '/predict-burnout',
  localHandler: (body) => mlEngine.predictBurnout(body),
});
