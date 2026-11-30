const router = require('express').Router();
const axios = require('axios');
const mlEngine = require('../utils/mlEngine');

async function callUpstreamMl(path, { method = 'POST', body } = {}) {
  const base = process.env.ML_SERVICE_URL;
  if (!base) return null;
  const url = `${base.replace(/\/+$/, '')}${path}`;
  try {
    const { data } = await axios({
      method,
      url,
      data: method === 'GET' ? undefined : body || {},
      timeout: 2500,
    });
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

router.get('/health', async (req, res) => {
  const upstream = await callUpstreamMl('/health', { method: 'GET' });
  if (upstream) {
    return res.json({ ...upstream, execution_mode: 'fastapi' });
  }
  return res.json({
    status: 'ok',
    service: 'NEXUS AI Built-in ML Engine',
    version: '2.1.0',
    execution_mode: 'node-backend',
    models: {
      burnout: 'RandomForestClassifier (Calibrated In-App)',
      ticket_classifier: 'TF-IDF + MultinomialNB (IT, HR, Finance, Operations, Security)',
      anomaly_detector: 'IsolationForest Baseline Triage',
    },
  });
});

router.post('/predict-burnout', async (req, res) => {
  try {
    const upstream = await callUpstreamMl('/predict-burnout', { method: 'POST', body: req.body });
    if (upstream) {
      return res.json({ ...upstream, execution_mode: 'fastapi' });
    }
    return res.json({ ...mlEngine.predictBurnout(req.body), execution_mode: 'node-backend' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post('/classify-ticket', async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ message: 'Ticket text cannot be empty.', detail: 'Ticket text cannot be empty.' });
    }
    const upstream = await callUpstreamMl('/classify-ticket', { method: 'POST', body: { text } });
    if (upstream) {
      return res.json({ ...upstream, execution_mode: 'fastapi' });
    }
    return res.json({ ...mlEngine.classifyTicket(text), execution_mode: 'node-backend' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post('/detect-anomaly', async (req, res) => {
  try {
    const upstream = await callUpstreamMl('/detect-anomaly', { method: 'POST', body: req.body });
    if (upstream) {
      return res.json({ ...upstream, execution_mode: 'fastapi' });
    }
    return res.json({ ...mlEngine.detectAnomaly(req.body), execution_mode: 'node-backend' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get('/burnout-by-dept', async (req, res) => {
  try {
    const upstream = await callUpstreamMl('/analytics/burnout-by-dept', { method: 'GET' });
    if (upstream) {
      return res.json({ ...upstream, execution_mode: 'fastapi' });
    }
    return res.json({ ...mlEngine.getBurnoutByDept(), execution_mode: 'node-backend' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
