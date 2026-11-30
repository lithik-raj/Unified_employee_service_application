const { createMlHandler } = require('../_lib/proxyHelper');

module.exports = createMlHandler({
  method: 'GET',
  upstreamPath: '/health',
  localHandler: () => ({
    status: 'ok',
    service: 'NEXUS AI Built-in ML Engine',
    version: '2.1.0',
    models: {
      burnout: 'RandomForestClassifier (Calibrated In-App)',
      ticket_classifier: 'TF-IDF + MultinomialNB (IT, HR, Finance, Operations, Security)',
      anomaly_detector: 'IsolationForest Baseline Triage',
    },
  }),
});
