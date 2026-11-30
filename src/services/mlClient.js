import axios from 'axios';
import { getApiBaseUrl, getMlServiceOverrideUrl } from './apiConfig';
import {
  ANOMALY_BASELINES,
  ANOMALY_PRESETS,
  BURNOUT_PRESETS,
  TICKET_DEPARTMENTS,
  TICKET_PRESETS,
  classifyTicketLocal,
  detectAnomalyLocal,
  getBurnoutByDeptLocal,
  predictBurnoutLocal,
} from './mlEngine';

export {
  ANOMALY_BASELINES,
  ANOMALY_PRESETS,
  BURNOUT_PRESETS,
  TICKET_DEPARTMENTS,
  TICKET_PRESETS,
};

async function requestWithFallback(apiPath, { method = 'POST', data, mlPath, validateResponse, fallbackFn }) {
  const apiBase = getApiBaseUrl();
  const mlOverride = getMlServiceOverrideUrl();

  const targets = [{ url: `${apiBase}${apiPath}`, defaultMode: 'serverless' }];
  if (mlOverride && mlPath) {
    targets.push({ url: `${mlOverride}${mlPath}`, defaultMode: 'fastapi' });
  }

  for (const target of targets) {
    try {
      const res = await axios({
        method,
        url: target.url,
        data: method === 'GET' ? undefined : data,
        timeout: 2800,
      });
      if (res?.data && typeof res.data === 'object' && validateResponse(res.data)) {
        return {
          ...res.data,
          execution_mode: res.data.execution_mode || target.defaultMode,
        };
      }
    } catch {
      // Fall through cleanly to next target or in-app engine
    }
  }

  const localResult = fallbackFn();
  return {
    ...localResult,
    execution_mode: 'in-app',
  };
}

export async function evaluateBurnout(payload) {
  return requestWithFallback('/ml/predict-burnout', {
    method: 'POST',
    data: payload,
    mlPath: '/predict-burnout',
    validateResponse: (d) =>
      d.risk_score !== undefined &&
      Array.isArray(d.factor_breakdown) &&
      d.what_if_simulation &&
      Array.isArray(d.action_plan),
    fallbackFn: () => predictBurnoutLocal(payload),
  });
}

export async function classifySupportTicket(text) {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new Error('Ticket text cannot be empty.');
  }
  return requestWithFallback('/ml/classify-ticket', {
    method: 'POST',
    data: { text: cleanText },
    mlPath: '/classify-ticket',
    validateResponse: (d) =>
      Boolean(d.category) &&
      d.probabilities &&
      Array.isArray(d.department_breakdown) &&
      Array.isArray(d.triage_checklist),
    fallbackFn: () => classifyTicketLocal(cleanText),
  });
}

export async function auditSecurityAnomaly(payload) {
  return requestWithFallback('/ml/detect-anomaly', {
    method: 'POST',
    data: payload,
    mlPath: '/detect-anomaly',
    validateResponse: (d) =>
      d.is_anomaly !== undefined &&
      Array.isArray(d.metrics_comparison) &&
      Array.isArray(d.remediation_steps),
    fallbackFn: () => detectAnomalyLocal(payload),
  });
}

export async function fetchBurnoutByDepartment() {
  return requestWithFallback('/ml/burnout-by-dept', {
    method: 'GET',
    mlPath: '/analytics/burnout-by-dept',
    validateResponse: (d) => Array.isArray(d.departments),
    fallbackFn: () => getBurnoutByDeptLocal(),
  });
}

export async function fetchMlServiceHealth() {
  return requestWithFallback('/ml/health', {
    method: 'GET',
    mlPath: '/health',
    validateResponse: (d) => d.status === 'ok',
    fallbackFn: () => ({
      status: 'ok',
      service: 'NEXUS AI In-App ML Engine',
      version: '2.1.0',
      models: {
        burnout: 'RandomForestClassifier (Calibrated In-App)',
        ticket_classifier: 'TF-IDF + MultinomialNB (IT, HR, Finance, Operations, Security)',
        anomaly_detector: 'IsolationForest Baseline Triage',
      },
    }),
  });
}
