const mlEngine = require('../_lib/mlEngine');
const { createMlHandler } = require('../_lib/proxyHelper');

module.exports = createMlHandler({
  method: 'GET',
  upstreamPath: '/analytics/burnout-by-dept',
  localHandler: () => mlEngine.getBurnoutByDept(),
});
