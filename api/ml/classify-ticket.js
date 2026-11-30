const mlEngine = require('../_lib/mlEngine');
const { createMlHandler } = require('../_lib/proxyHelper');

module.exports = createMlHandler({
  method: 'POST',
  upstreamPath: '/classify-ticket',
  validate: (body) => (!String(body?.text || '').trim() ? 'Ticket text cannot be empty.' : null),
  localHandler: (body) => mlEngine.classifyTicket(body.text),
});
