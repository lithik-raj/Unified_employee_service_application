import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  Cpu,
  ShieldAlert,
  Sliders,
  Ticket,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import Sidebar from '../components/layout/Sidebar';
import {
  ANOMALY_PRESETS,
  BURNOUT_PRESETS,
  TICKET_PRESETS,
  auditSecurityAnomaly,
  classifySupportTicket,
  evaluateBurnout,
  fetchBurnoutByDepartment,
  fetchMlServiceHealth,
} from '../services/mlClient';

const TABS = [
  { id: 'all', label: 'All Modules', icon: Cpu },
  { id: 'burnout', label: 'Burnout Advisor', icon: Activity },
  { id: 'tickets', label: 'Ticket Classifier', icon: Ticket },
  { id: 'anomaly', label: 'Security Anomaly', icon: ShieldAlert },
  { id: 'analytics', label: 'Analytics Overview', icon: BarChart3 },
];

const MODE_LABELS = {
  fastapi: 'FastAPI ML Live',
  serverless: 'Serverless API Live',
  'node-backend': 'Backend Engine Live',
  'in-app': 'In-App Calibrated Engine',
};

function badgeStyle(tone) {
  if (tone === 'danger') {
    return {
      background: 'rgba(220, 38, 38, 0.12)',
      color: 'var(--danger)',
      border: '1px solid rgba(220, 38, 38, 0.28)',
    };
  }
  if (tone === 'warn') {
    return {
      background: 'rgba(217, 119, 6, 0.12)',
      color: 'var(--warn)',
      border: '1px solid rgba(217, 119, 6, 0.28)',
    };
  }
  if (tone === 'ok') {
    return {
      background: 'rgba(22, 163, 74, 0.12)',
      color: 'var(--ok)',
      border: '1px solid rgba(22, 163, 74, 0.28)',
    };
  }
  if (tone === 'accent') {
    return {
      background: 'var(--bg3)',
      color: 'var(--a)',
      border: '1px solid var(--bh)',
    };
  }
  return {
    background: 'var(--bg2)',
    color: 'var(--t2)',
    border: '1px solid var(--b)',
  };
}

function StatusPill({ children, tone = 'neutral' }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 9px',
        borderRadius: 6,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        ...badgeStyle(tone),
      }}
    >
      {children}
    </span>
  );
}

export default function MLServicesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'all'
  );

  // Engine health
  const [engineStatus, setEngineStatus] = useState({ mode: 'in-app', version: '2.1.0' });

  // 1. Burnout Risk Advisor state
  const [burnoutPreset, setBurnoutPreset] = useState('crunch');
  const [burnoutInput, setBurnoutInput] = useState({
    work_hours: BURNOUT_PRESETS.crunch.work_hours,
    meeting_hours: BURNOUT_PRESETS.crunch.meeting_hours,
    leave_days_used: BURNOUT_PRESETS.crunch.leave_days_used,
    tickets_raised: BURNOUT_PRESETS.crunch.tickets_raised,
    attendance_rate: BURNOUT_PRESETS.crunch.attendance_rate,
  });
  const [burnoutResult, setBurnoutResult] = useState(null);
  const [burnoutLoading, setBurnoutLoading] = useState(false);
  const [selectedFactorKey, setSelectedFactorKey] = useState(null);
  const [burnoutChecked, setBurnoutChecked] = useState({});

  // 2. Support Ticket Classifier state
  const [ticketPreset, setTicketPreset] = useState('it');
  const [ticketText, setTicketText] = useState(TICKET_PRESETS.it.text);
  const [ticketResult, setTicketResult] = useState(null);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketChecked, setTicketChecked] = useState({});
  const [copiedDraft, setCopiedDraft] = useState(false);

  // 3. Security Anomaly Detector state
  const [anomalyPreset, setAnomalyPreset] = useState('exfil');
  const [anomalyInput, setAnomalyInput] = useState({
    failed_logins: ANOMALY_PRESETS.exfil.failed_logins,
    data_downloads: ANOMALY_PRESETS.exfil.data_downloads,
    after_hours_access: ANOMALY_PRESETS.exfil.after_hours_access,
    unusual_ips: ANOMALY_PRESETS.exfil.unusual_ips,
  });
  const [anomalyResult, setAnomalyResult] = useState(null);
  const [anomalyLoading, setAnomalyLoading] = useState(false);
  const [anomalyChecked, setAnomalyChecked] = useState({});

  // 4. Analytics overview state
  const [deptAnalytics, setDeptAnalytics] = useState(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const changeTab = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabId });
    }
  };

  const runBurnout = async (overrideInput) => {
    const payload = overrideInput || burnoutInput;
    setBurnoutLoading(true);
    try {
      const res = await evaluateBurnout(payload);
      setBurnoutResult(res);
      setBurnoutChecked({});
      setSelectedFactorKey(res.factor_breakdown?.[0]?.key || null);
      if (res.execution_mode) {
        setEngineStatus((s) => ({ ...s, mode: res.execution_mode }));
      }
    } catch (err) {
      toast.error(err.message || 'Burnout evaluation failed');
    } finally {
      setBurnoutLoading(false);
    }
  };

  const runTicketClassify = async (overrideText) => {
    const text = (overrideText !== undefined ? overrideText : ticketText).trim();
    if (!text) {
      toast.error('Enter a ticket description to classify.');
      return;
    }
    setTicketLoading(true);
    try {
      const res = await classifySupportTicket(text);
      setTicketResult(res);
      setTicketChecked({});
    } catch (err) {
      toast.error(err.message || 'Ticket classification failed');
    } finally {
      setTicketLoading(false);
    }
  };

  const runAnomalyAudit = async (overrideInput) => {
    const payload = overrideInput || anomalyInput;
    setAnomalyLoading(true);
    try {
      const res = await auditSecurityAnomaly(payload);
      setAnomalyResult(res);
      setAnomalyChecked({});
    } catch (err) {
      toast.error(err.message || 'Anomaly audit failed');
    } finally {
      setAnomalyLoading(false);
    }
  };

  useEffect(() => {
    fetchMlServiceHealth()
      .then((h) => {
        setEngineStatus({
          mode: h.execution_mode || 'in-app',
          version: h.version || '2.1.0',
        });
      })
      .catch(() => {});

    runBurnout(burnoutInput);
    runTicketClassify(TICKET_PRESETS.it.text);
    runAnomalyAudit(anomalyInput);
    fetchBurnoutByDepartment()
      .then((d) => setDeptAnalytics(d))
      .catch(() => {});
  }, []);

  const applyBurnoutPreset = (key) => {
    const p = BURNOUT_PRESETS[key];
    if (!p) return;
    setBurnoutPreset(key);
    const next = {
      work_hours: p.work_hours,
      meeting_hours: p.meeting_hours,
      leave_days_used: p.leave_days_used,
      tickets_raised: p.tickets_raised,
      attendance_rate: p.attendance_rate,
    };
    setBurnoutInput(next);
    runBurnout(next);
  };

  const applySimulationTarget = () => {
    const sim = burnoutResult?.what_if_simulation;
    if (!sim?.target_factor || sim.recommended_target_value === null || sim.recommended_target_value === undefined) {
      return;
    }
    const next = {
      ...burnoutInput,
      [sim.target_factor]: sim.recommended_target_value,
    };
    setBurnoutPreset('custom');
    setBurnoutInput(next);
    runBurnout(next);
    toast.success(`Simulated ${sim.target_label} at ${sim.recommended_target}`);
  };

  const applyTicketPreset = (key) => {
    const p = TICKET_PRESETS[key];
    if (!p) return;
    setTicketPreset(key);
    setTicketText(p.text);
    runTicketClassify(p.text);
  };

  const applyAnomalyPreset = (key) => {
    const p = ANOMALY_PRESETS[key];
    if (!p) return;
    setAnomalyPreset(key);
    const next = {
      failed_logins: p.failed_logins,
      data_downloads: p.data_downloads,
      after_hours_access: p.after_hours_access,
      unusual_ips: p.unusual_ips,
    };
    setAnomalyInput(next);
    runAnomalyAudit(next);
  };

  const copyResponseDraft = async () => {
    const draft = ticketResult?.suggested_response || ticketResult?.suggestion || '';
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = draft;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedDraft(true);
    toast.success('Response draft copied');
    setTimeout(() => setCopiedDraft(false), 1800);
  };

  const sendToHelpdesk = () => {
    const params = new URLSearchParams();
    params.set('draftDesc', ticketText);
    if (ticketResult?.category) params.set('category', ticketResult.category);
    if (ticketResult?.priority) {
      const mappedPrio = ticketResult.priority.startsWith('P1')
        ? 'Critical'
        : ticketResult.priority.startsWith('P2')
        ? 'High'
        : 'Medium';
      params.set('priority', mappedPrio);
    }
    navigate(`/it?${params.toString()}`);
  };

  const loadDepartmentIntoBurnout = (deptRow) => {
    const next = {
      work_hours: deptRow.avg_hours,
      meeting_hours: deptRow.avg_meetings,
      leave_days_used: deptRow.leave_usage,
      tickets_raised: deptRow.tickets,
      attendance_rate: 92,
    };
    setBurnoutPreset('custom');
    setBurnoutInput(next);
    runBurnout(next);
    if (activeTab === 'analytics') changeTab('burnout');
    toast.success(`Loaded ${deptRow.department} telemetry into Burnout Advisor`);
  };

  const showBurnout = activeTab === 'all' || activeTab === 'burnout';
  const showTickets = activeTab === 'all' || activeTab === 'tickets';
  const showAnomaly = activeTab === 'all' || activeTab === 'anomaly';
  const showAnalytics = activeTab === 'all' || activeTab === 'analytics';

  const burnoutBreakdown = burnoutResult?.factor_breakdown || [];
  const maxImpact = Math.max(20, ...burnoutBreakdown.map((f) => Math.abs(f.impact_points || 0)));
  const selectedFactor =
    burnoutBreakdown.find((f) => f.key === selectedFactorKey) || burnoutBreakdown[0] || null;

  const departments = deptAnalytics?.departments || [];
  const deptChartData = departments.map((d) => ({
    department: d.department,
    risk: d.burnout_risk,
    hours: d.avg_hours,
  }));

  return (
    <Sidebar>
      <div style={{ maxWidth: 1440 }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 20,
            flexWrap: 'wrap',
            paddingBottom: 20,
            marginBottom: 20,
            borderBottom: '1px solid var(--b)',
          }}
        >
          <div>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--t)', marginBottom: 4 }}>
              ML Services Suite
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--t2)' }}>
              Burnout risk diagnostics, 5-class support ticket routing with SLA drafts, and organizational security anomaly triage.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <StatusPill tone="ok">
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--ok)' }} />
              {MODE_LABELS[engineStatus.mode] || 'ML Engine Operational'} · v{engineStatus.version}
            </StatusPill>
            <StatusPill>Random Forest v2</StatusPill>
            <StatusPill>TF-IDF + NB (5 Depts)</StatusPill>
            <StatusPill>Isolation Forest</StatusPill>
          </div>
        </div>

        {/* Module Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            padding: 5,
            background: 'var(--bg2)',
            border: '1px solid var(--b)',
            borderRadius: 10,
            width: 'fit-content',
            marginBottom: 24,
          }}
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => changeTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 14px',
                  borderRadius: 7,
                  border: 'none',
                  cursor: 'pointer',
                  background: active ? 'var(--a)' : 'transparent',
                  color: active ? 'var(--bg)' : 'var(--t2)',
                  fontSize: 13,
                  fontWeight: 500,
                  transition: 'all 150ms ease',
                }}
              >
                <Icon size={14} strokeWidth={1.75} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* 3-Column Interactive ML Workbench */}
        {(showBurnout || showTickets || showAnomaly) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                activeTab === 'all' ? 'repeat(auto-fit, minmax(360px, 1fr))' : 'minmax(0, 960px)',
              gap: 20,
              alignItems: 'start',
              marginBottom: showAnalytics ? 24 : 0,
            }}
          >
            {/* 1. EMPLOYEE BURNOUT RISK ADVISOR */}
            {showBurnout && (
              <section className="glass" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--t)' }}>
                      <Activity size={16} color="var(--a2)" />
                      Burnout Risk Advisor
                    </h2>
                    <StatusPill tone="accent">Random Forest</StatusPill>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--t2)' }}>
                    Scores workload signals, separates stressors from protective buffers, and simulates fixing the primary risk driver.
                  </p>
                </div>

                {/* Presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {Object.values(BURNOUT_PRESETS).map((preset) => {
                    const active = burnoutPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyBurnoutPreset(preset.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: active ? 'var(--a)' : 'var(--bg2)',
                          color: active ? 'var(--bg)' : 'var(--t2)',
                          border: `1px solid ${active ? 'var(--a)' : 'var(--b)'}`,
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Sliders */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[
                    { key: 'work_hours', label: 'Work hours / week', min: 20, max: 80, suffix: 'h' },
                    { key: 'meeting_hours', label: 'Meeting hours / week', min: 0, max: 40, suffix: 'h' },
                    { key: 'leave_days_used', label: 'Leave days used (quarter)', min: 0, max: 20, suffix: 'd' },
                    { key: 'tickets_raised', label: 'Tickets raised', min: 0, max: 25, suffix: '' },
                    { key: 'attendance_rate', label: 'Attendance rate', min: 60, max: 100, suffix: '%' },
                  ].map((ctrl) => (
                    <div key={ctrl.key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--t2)' }}>{ctrl.label}</span>
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 12,
                            padding: '1px 7px',
                            borderRadius: 4,
                            background: 'var(--bg2)',
                            border: '1px solid var(--b)',
                            color: 'var(--t)',
                          }}
                        >
                          {burnoutInput[ctrl.key]}
                          {ctrl.suffix}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        value={burnoutInput[ctrl.key]}
                        onChange={(e) => {
                          setBurnoutPreset('custom');
                          setBurnoutInput((prev) => ({
                            ...prev,
                            [ctrl.key]: Number(e.target.value),
                          }));
                        }}
                        style={{ padding: 0, border: 'none', background: 'transparent', accentColor: 'var(--a2)' }}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => runBurnout()}
                  disabled={burnoutLoading}
                  style={{ width: '100%' }}
                >
                  {burnoutLoading ? 'Evaluating Risk...' : 'Evaluate Burnout Risk'}
                </button>

                {burnoutResult && (
                  <div
                    style={{
                      background: 'var(--bg2)',
                      border: '1px solid var(--b)',
                      borderRadius: 10,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    {/* Summary */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--b)',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 28,
                            fontWeight: 600,
                            lineHeight: 1.1,
                            color:
                              burnoutResult.risk_level === 'High'
                                ? 'var(--danger)'
                                : burnoutResult.risk_level === 'Medium'
                                ? 'var(--warn)'
                                : 'var(--ok)',
                          }}
                        >
                          {burnoutResult.risk_score}%
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 3 }}>
                          {burnoutResult.model || 'Random Forest Classifier'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <StatusPill
                          tone={
                            burnoutResult.risk_level === 'High'
                              ? 'danger'
                              : burnoutResult.risk_level === 'Medium'
                              ? 'warn'
                              : 'ok'
                          }
                        >
                          {burnoutResult.risk_level} risk
                        </StatusPill>
                        <StatusPill>{burnoutResult.priority_tier}</StatusPill>
                      </div>
                    </div>

                    {/* Counterfactual What-If Simulation */}
                    {burnoutResult.what_if_simulation && (
                      <div
                        style={{
                          background: 'var(--card)',
                          border: '1px solid var(--b)',
                          borderLeft: '3px solid var(--ok)',
                          borderRadius: 6,
                          padding: '10px 12px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                            Counterfactual What-If Simulation
                          </span>
                          {burnoutResult.what_if_simulation.target_factor && (
                            <button
                              type="button"
                              onClick={applySimulationTarget}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                background: 'var(--bg2)',
                                border: '1px solid var(--bh)',
                                color: 'var(--t)',
                                padding: '3px 8px',
                                borderRadius: 5,
                                fontSize: 11,
                                fontWeight: 500,
                                cursor: 'pointer',
                              }}
                            >
                              <RotateCcw size={11} /> Apply Target ({burnoutResult.what_if_simulation.projected_risk_score}%)
                            </button>
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--t2)', lineHeight: 1.45 }}>
                          {burnoutResult.what_if_simulation.summary}
                        </div>
                      </div>
                    )}

                    {/* Factor Impact Breakdown */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          Factor Impact Breakdown
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          {selectedFactor ? `Counterfactual -> ${selectedFactor.counterfactual_risk}%` : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                        {burnoutBreakdown.map((item) => {
                          const imp = Number(item.impact_points || 0);
                          const widthPct = Math.min(100, Math.max(6, Math.round((Math.abs(imp) / maxImpact) * 100)));
                          const isStressor = item.role === 'stressor';
                          const isProtective = item.role === 'protective';
                          const selected = selectedFactor?.key === item.key;
                          const toneColor = isStressor
                            ? 'var(--danger)'
                            : isProtective
                            ? 'var(--ok)'
                            : 'var(--t3)';
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => setSelectedFactorKey(item.key)}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                background: 'var(--card)',
                                border: `1px solid ${selected ? 'var(--a2)' : 'var(--b)'}`,
                                borderRadius: 6,
                                padding: '8px 10px',
                                cursor: 'pointer',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                <span style={{ fontWeight: 500, color: 'var(--t)' }}>
                                  {item.label} ({item.value}{item.unit})
                                </span>
                                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: toneColor, fontWeight: 500 }}>
                                  {imp > 0 ? `+${imp.toFixed(1)}` : imp.toFixed(1)} pts · {item.role}
                                </span>
                              </div>
                              <div style={{ height: 5, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden', marginBottom: 4 }}>
                                <div style={{ width: `${widthPct}%`, height: '100%', background: toneColor, borderRadius: 3 }} />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--t3)' }}>
                                <span>Target: {item.baseline}</span>
                                <span>{item.summary}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4-Step Mitigation Action Plan */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          Mitigation Action Plan
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          {burnoutResult.action_plan?.length || 0} steps
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(burnoutResult.action_plan || []).map((stepObj, idx) => {
                          const done = Boolean(burnoutChecked[idx]);
                          return (
                            <label
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 9,
                                background: 'var(--card)',
                                border: '1px solid var(--b)',
                                borderRadius: 6,
                                padding: '8px 10px',
                                cursor: 'pointer',
                                marginBottom: 0,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={(e) =>
                                  setBurnoutChecked((p) => ({ ...p, [idx]: e.target.checked }))
                                }
                                style={{ width: 15, height: 15, marginTop: 2, flexShrink: 0, accentColor: 'var(--a2)' }}
                              />
                              <div style={{ flex: 1 }}>
                                <div
                                  style={{
                                    fontSize: 12.5,
                                    color: done ? 'var(--t3)' : 'var(--t)',
                                    textDecoration: done ? 'line-through' : 'none',
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {stepObj.step}
                                </div>
                                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)', marginTop: 3 }}>
                                  {stepObj.owner} · {stepObj.timeframe} · {stepObj.expected_impact}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <details style={{ fontSize: 11.5, color: 'var(--t3)' }}>
                      <summary style={{ cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace" }}>
                        Inspect JSON payload
                      </summary>
                      <pre
                        style={{
                          marginTop: 8,
                          background: 'var(--card)',
                          border: '1px solid var(--b)',
                          borderRadius: 6,
                          padding: 10,
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 11,
                          color: 'var(--t2)',
                          overflowX: 'auto',
                          maxHeight: 200,
                        }}
                      >
                        {JSON.stringify(burnoutResult, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
              </section>
            )}

            {/* 2. 5-CLASS SUPPORT TICKET CLASSIFIER */}
            {showTickets && (
              <section className="glass" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--t)' }}>
                      <Ticket size={16} color="var(--a2)" />
                      5-Class Support Ticket Classifier
                    </h2>
                    <StatusPill tone="accent">TF-IDF + NB</StatusPill>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--t2)' }}>
                    Routes requests across IT, HR, Finance, Operations, and Security with SLA targets, draft response, and triage checklist.
                  </p>
                </div>

                {/* Presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {Object.values(TICKET_PRESETS).map((preset) => {
                    const active = ticketPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyTicketPreset(preset.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: active ? 'var(--a)' : 'var(--bg2)',
                          color: active ? 'var(--bg)' : 'var(--t2)',
                          border: `1px solid ${active ? 'var(--a)' : 'var(--b)'}`,
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label htmlFor="ml-ticket-text">Ticket description</label>
                  <textarea
                    id="ml-ticket-text"
                    rows={4}
                    value={ticketText}
                    onChange={(e) => {
                      setTicketPreset('custom');
                      setTicketText(e.target.value);
                    }}
                    placeholder="Describe the employee support issue or security report..."
                  />
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => runTicketClassify()}
                    disabled={ticketLoading}
                    style={{ flex: 1 }}
                  >
                    {ticketLoading ? 'Classifying...' : 'Classify & Route Ticket'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={sendToHelpdesk}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    Open in Helpdesk <ArrowRight size={14} />
                  </button>
                </div>

                {ticketResult && (
                  <div
                    style={{
                      background: 'var(--bg2)',
                      border: '1px solid var(--b)',
                      borderRadius: 10,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    {/* Summary */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--b)',
                      }}
                    >
                      <div>
                        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 600, color: 'var(--t)', lineHeight: 1.1 }}>
                          {ticketResult.category}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 3 }}>
                          {ticketResult.confidence}% confidence · {ticketResult.sla_details?.queue || 'Service Queue'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <StatusPill
                          tone={
                            ticketResult.priority?.startsWith('P1')
                              ? 'danger'
                              : ticketResult.priority?.startsWith('P2')
                              ? 'warn'
                              : 'ok'
                          }
                        >
                          {ticketResult.priority}
                        </StatusPill>
                        <StatusPill tone="accent">
                          SLA {ticketResult.routing_sla} · Target {ticketResult.sla_details?.resolution_target || '1 day'}
                        </StatusPill>
                      </div>
                    </div>

                    {ticketResult.priority_reason && (
                      <div style={{ fontSize: 12, color: 'var(--t2)' }}>{ticketResult.priority_reason}</div>
                    )}

                    {/* 5-Class Probability Distribution */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          5-Class Probability Distribution
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          IT / HR / Finance / Ops / Security
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(ticketResult.department_breakdown || []).map((row, idx) => {
                          const pct = Number(row.probability || 0);
                          const isTop = idx === 0 || row.department === ticketResult.category;
                          return (
                            <div
                              key={row.department}
                              style={{
                                background: 'var(--card)',
                                border: '1px solid var(--b)',
                                borderRadius: 6,
                                padding: '7px 10px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                <span style={{ fontWeight: isTop ? 600 : 400, color: 'var(--t)' }}>{row.department}</span>
                                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: isTop ? 'var(--a2)' : 'var(--t3)' }}>
                                  {pct.toFixed(1)}%
                                </span>
                              </div>
                              <div style={{ height: 5, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                                <div
                                  style={{
                                    width: `${Math.max(2, pct)}%`,
                                    height: '100%',
                                    background: isTop ? 'var(--a2)' : 'var(--t3)',
                                    opacity: isTop ? 1 : 0.4,
                                    borderRadius: 3,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Draft Response */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          Suggested First-Response Draft
                        </span>
                        <button
                          type="button"
                          onClick={copyResponseDraft}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            background: 'var(--card)',
                            border: '1px solid var(--bh)',
                            color: 'var(--t)',
                            padding: '4px 9px',
                            borderRadius: 6,
                            fontSize: 11.5,
                            fontWeight: 500,
                            cursor: 'pointer',
                          }}
                        >
                          {copiedDraft ? <Check size={12} color="var(--ok)" /> : <Copy size={12} />}
                          {copiedDraft ? 'Copied' : 'Copy Draft'}
                        </button>
                      </div>
                      <div
                        style={{
                          background: 'var(--card)',
                          border: '1px solid var(--b)',
                          borderRadius: 6,
                          padding: '10px 12px',
                          fontSize: 12.5,
                          color: 'var(--t2)',
                          whiteSpace: 'pre-wrap',
                          lineHeight: 1.5,
                        }}
                      >
                        {ticketResult.suggested_response || ticketResult.suggestion}
                      </div>
                    </div>

                    {/* Triage Checklist */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          Triage Checklist
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          {ticketResult.triage_checklist?.length || 0} checks
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(ticketResult.triage_checklist || []).map((step, idx) => {
                          const done = Boolean(ticketChecked[idx]);
                          return (
                            <label
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 9,
                                background: 'var(--card)',
                                border: '1px solid var(--b)',
                                borderRadius: 6,
                                padding: '8px 10px',
                                cursor: 'pointer',
                                marginBottom: 0,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={(e) =>
                                  setTicketChecked((p) => ({ ...p, [idx]: e.target.checked }))
                                }
                                style={{ width: 15, height: 15, marginTop: 2, flexShrink: 0, accentColor: 'var(--a2)' }}
                              />
                              <span
                                style={{
                                  fontSize: 12.5,
                                  color: done ? 'var(--t3)' : 'var(--t)',
                                  textDecoration: done ? 'line-through' : 'none',
                                  lineHeight: 1.4,
                                }}
                              >
                                {step}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <details style={{ fontSize: 11.5, color: 'var(--t3)' }}>
                      <summary style={{ cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace" }}>
                        Inspect JSON payload
                      </summary>
                      <pre
                        style={{
                          marginTop: 8,
                          background: 'var(--card)',
                          border: '1px solid var(--b)',
                          borderRadius: 6,
                          padding: 10,
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 11,
                          color: 'var(--t2)',
                          overflowX: 'auto',
                          maxHeight: 200,
                        }}
                      >
                        {JSON.stringify(ticketResult, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
              </section>
            )}

            {/* 3. SECURITY ANOMALY & EXFILTRATION DETECTOR */}
            {showAnomaly && (
              <section className="glass" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--t)' }}>
                      <ShieldAlert size={16} color="var(--a2)" />
                      Security Anomaly Detector
                    </h2>
                    <StatusPill tone="accent">Isolation Forest</StatusPill>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--t2)' }}>
                    Audits session telemetry against organizational baselines and returns immediate SOC containment steps.
                  </p>
                </div>

                {/* Presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {Object.values(ANOMALY_PRESETS).map((preset) => {
                    const active = anomalyPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyAnomalyPreset(preset.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: active ? 'var(--a)' : 'var(--bg2)',
                          color: active ? 'var(--bg)' : 'var(--t2)',
                          border: `1px solid ${active ? 'var(--a)' : 'var(--b)'}`,
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Sliders */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[
                    { key: 'failed_logins', label: 'Failed logins (baseline <= 2)', min: 0, max: 20, suffix: '' },
                    { key: 'data_downloads', label: 'Data downloads (baseline <= 40 MB)', min: 0, max: 250, suffix: ' MB' },
                    { key: 'after_hours_access', label: 'After-hours access (baseline <= 3)', min: 0, max: 20, suffix: '' },
                    { key: 'unusual_ips', label: 'Unusual IPs (baseline <= 1)', min: 0, max: 10, suffix: '' },
                  ].map((ctrl) => (
                    <div key={ctrl.key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--t2)' }}>{ctrl.label}</span>
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 12,
                            padding: '1px 7px',
                            borderRadius: 4,
                            background: 'var(--bg2)',
                            border: '1px solid var(--b)',
                            color: 'var(--t)',
                          }}
                        >
                          {anomalyInput[ctrl.key]}
                          {ctrl.suffix}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        value={anomalyInput[ctrl.key]}
                        onChange={(e) => {
                          setAnomalyPreset('custom');
                          setAnomalyInput((prev) => ({
                            ...prev,
                            [ctrl.key]: Number(e.target.value),
                          }));
                        }}
                        style={{ padding: 0, border: 'none', background: 'transparent', accentColor: 'var(--a2)' }}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => runAnomalyAudit()}
                  disabled={anomalyLoading}
                  style={{ width: '100%' }}
                >
                  {anomalyLoading ? 'Auditing Telemetry...' : 'Audit Against Baselines'}
                </button>

                {anomalyResult && (
                  <div
                    style={{
                      background: 'var(--bg2)',
                      border: '1px solid var(--b)',
                      borderRadius: 10,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    {/* Summary */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--b)',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 26,
                            fontWeight: 600,
                            lineHeight: 1.1,
                            color: anomalyResult.is_anomaly ? 'var(--danger)' : 'var(--ok)',
                          }}
                        >
                          {anomalyResult.is_anomaly ? 'Anomaly' : 'Normal'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 3 }}>
                          {anomalyResult.anomaly_type} · score {anomalyResult.anomaly_score}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <StatusPill
                          tone={
                            anomalyResult.severity === 'critical' || anomalyResult.severity === 'high'
                              ? 'danger'
                              : anomalyResult.severity === 'medium'
                              ? 'warn'
                              : 'ok'
                          }
                        >
                          Severity: {String(anomalyResult.severity || 'low').toUpperCase()}
                        </StatusPill>
                        <StatusPill>{anomalyResult.model || 'Isolation Forest'}</StatusPill>
                      </div>
                    </div>

                    {/* Organizational Baselines Comparison Table */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          Organizational Baseline Comparison
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          Threshold audit
                        </span>
                      </div>
                      <div style={{ overflowX: 'auto', border: '1px solid var(--b)', borderRadius: 6, background: 'var(--card)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ background: 'var(--bg3)', borderBottom: '1px solid var(--b)', color: 'var(--t2)' }}>
                              <th style={{ textAlign: 'left', padding: '7px 8px', fontWeight: 600 }}>Signal</th>
                              <th style={{ textAlign: 'right', padding: '7px 8px', fontWeight: 600 }}>Current</th>
                              <th style={{ textAlign: 'right', padding: '7px 8px', fontWeight: 600 }}>Baseline</th>
                              <th style={{ textAlign: 'right', padding: '7px 8px', fontWeight: 600 }}>Ratio</th>
                              <th style={{ textAlign: 'left', padding: '7px 8px', fontWeight: 600 }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(anomalyResult.metrics_comparison || []).map((m) => {
                              const breach = m.status === 'breach';
                              return (
                                <tr key={m.key} style={{ borderBottom: '1px solid var(--b)' }}>
                                  <td style={{ padding: '7px 8px', color: 'var(--t)' }}>{m.label}</td>
                                  <td style={{ padding: '7px 8px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: 'var(--t)' }}>
                                    {m.current}{m.unit === 'MB' ? ' MB' : ''}
                                  </td>
                                  <td style={{ padding: '7px 8px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: 'var(--t3)' }}>
                                    &lt;= {m.baseline_max}{m.unit === 'MB' ? ' MB' : ''}
                                  </td>
                                  <td style={{ padding: '7px 8px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: breach ? 'var(--danger)' : 'var(--t2)' }}>
                                    {Number(m.deviation_ratio || 0).toFixed(2)}x
                                  </td>
                                  <td style={{ padding: '7px 8px' }}>
                                    <StatusPill tone={breach ? 'danger' : 'ok'}>
                                      {breach ? 'Breach' : 'OK'}
                                    </StatusPill>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* SOC Remediation Checklist */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                          SOC Remediation Checklist
                        </span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          {anomalyResult.remediation_steps?.length || 0} actions
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(anomalyResult.remediation_steps || []).map((step, idx) => {
                          const done = Boolean(anomalyChecked[idx]);
                          return (
                            <label
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 9,
                                background: 'var(--card)',
                                border: '1px solid var(--b)',
                                borderRadius: 6,
                                padding: '8px 10px',
                                cursor: 'pointer',
                                marginBottom: 0,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={(e) =>
                                  setAnomalyChecked((p) => ({ ...p, [idx]: e.target.checked }))
                                }
                                style={{ width: 15, height: 15, marginTop: 2, flexShrink: 0, accentColor: 'var(--a2)' }}
                              />
                              <span
                                style={{
                                  fontSize: 12.5,
                                  color: done ? 'var(--t3)' : 'var(--t)',
                                  textDecoration: done ? 'line-through' : 'none',
                                  lineHeight: 1.4,
                                }}
                              >
                                {step}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <details style={{ fontSize: 11.5, color: 'var(--t3)' }}>
                      <summary style={{ cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace" }}>
                        Inspect JSON payload
                      </summary>
                      <pre
                        style={{
                          marginTop: 8,
                          background: 'var(--card)',
                          border: '1px solid var(--b)',
                          borderRadius: 6,
                          padding: 10,
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 11,
                          color: 'var(--t2)',
                          overflowX: 'auto',
                          maxHeight: 200,
                        }}
                      >
                        {JSON.stringify(anomalyResult, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* 4. ANALYTICS OVERVIEW */}
        {showAnalytics && (
          <section className="glass" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--t)', marginBottom: 4 }}>
                  Organizational ML Analytics Overview
                </h2>
                <div style={{ fontSize: 13, color: 'var(--t2)' }}>
                  Department-level burnout risk profile and average workload metrics across 6 organizational units.
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => navigate('/analytics')}
                style={{ fontSize: 12.5 }}
              >
                Open Full Workforce Analytics →
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'center' }}>
              <div style={{ height: 240, background: 'var(--bg2)', border: '1px solid var(--b)', borderRadius: 10, padding: '16px 12px 8px 0' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptChartData}>
                    <XAxis dataKey="department" tick={{ fill: 'var(--t3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: 'var(--t3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--bg2)',
                        border: '1px solid var(--bh)',
                        borderRadius: 8,
                        fontSize: 12,
                        color: 'var(--t)',
                      }}
                    />
                    <Bar dataKey="risk" name="Burnout Risk %" radius={[6, 6, 0, 0]}>
                      {deptChartData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.risk >= 65 ? 'var(--danger)' : entry.risk >= 45 ? 'var(--warn)' : 'var(--ok)'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid var(--b)', borderRadius: 10, background: 'var(--bg2)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: 'var(--bg3)', borderBottom: '1px solid var(--b)', color: 'var(--t2)' }}>
                      <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 600 }}>Department</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 600 }}>Risk</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 600 }}>Hrs/wk</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 600 }}>Meetings</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 600 }}>Tickets</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', fontWeight: 600 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departments.map((d) => (
                      <tr key={d.department} style={{ borderBottom: '1px solid var(--b)' }}>
                        <td style={{ padding: '9px 12px', fontWeight: 500, color: 'var(--t)' }}>{d.department}</td>
                        <td style={{ padding: '9px 12px', textAlign: 'right' }}>
                          <StatusPill tone={d.burnout_risk >= 65 ? 'danger' : d.burnout_risk >= 45 ? 'warn' : 'ok'}>
                            {d.burnout_risk}%
                          </StatusPill>
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: 'var(--t2)' }}>
                          {d.avg_hours}h
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: 'var(--t2)' }}>
                          {d.avg_meetings}h
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", color: 'var(--t2)' }}>
                          {d.tickets}
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => loadDepartmentIntoBurnout(d)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: 'var(--card)',
                              border: '1px solid var(--bh)',
                              color: 'var(--t)',
                              padding: '4px 9px',
                              borderRadius: 6,
                              fontSize: 11.5,
                              cursor: 'pointer',
                            }}
                          >
                            <Sliders size={11} /> Simulate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>
    </Sidebar>
  );
}
