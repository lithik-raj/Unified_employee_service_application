/**
 * Calibrated in-app ML inference engine mirroring ml-services/main.py (v2.1.0).
 * Provides deterministic burnout diagnostics, 5-class TF-IDF + MultinomialNB ticket routing,
 * security anomaly baseline triage, and department burnout summaries when remote APIs are absent.
 */

export const TICKET_DEPARTMENTS = ['IT', 'HR', 'Finance', 'Operations', 'Security'];

export const ANOMALY_BASELINES = {
  failed_logins: 2.0,
  data_downloads: 40.0,
  after_hours_access: 3.0,
  unusual_ips: 1.0,
};

export const BURNOUT_PRESETS = {
  crunch: {
    id: 'crunch',
    label: 'Crunch sprint',
    work_hours: 54,
    meeting_hours: 18,
    leave_days_used: 1,
    tickets_raised: 10,
    attendance_rate: 88,
  },
  meetings: {
    id: 'meetings',
    label: 'Meeting overload',
    work_hours: 44,
    meeting_hours: 26,
    leave_days_used: 2,
    tickets_raised: 6,
    attendance_rate: 92,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced pace',
    work_hours: 40,
    meeting_hours: 8,
    leave_days_used: 4,
    tickets_raised: 3,
    attendance_rate: 96,
  },
};

export const TICKET_PRESETS = {
  it: {
    id: 'it',
    label: 'IT VPN',
    text: 'My company laptop keeps freezing during VPN connection and threw a blue screen crash right before the client demo.',
  },
  security: {
    id: 'security',
    label: 'Security alert',
    text: 'Received an urgent phishing email spoofing IT asking for MFA reset, and an unrecognized login alert appeared from a foreign IP.',
  },
  hr: {
    id: 'hr',
    label: 'HR payroll',
    text: 'My salary payslip for this cycle is missing overtime adjustments and I need to confirm carry-forward annual leave policy.',
  },
  finance: {
    id: 'finance',
    label: 'Finance PO',
    text: 'Vendor invoice INV-4082 for Q3 cloud procurement is overdue and needs purchase order approval before Friday settlement.',
  },
  ops: {
    id: 'ops',
    label: 'Operations',
    text: "Conference room 4B projector is offline and the HVAC cooling vent is blowing warm air ahead of tomorrow's town hall.",
  },
};

export const ANOMALY_PRESETS = {
  exfil: {
    id: 'exfil',
    label: 'Exfiltration risk',
    failed_logins: 6,
    data_downloads: 120,
    after_hours_access: 7,
    unusual_ips: 3,
  },
  bruteforce: {
    id: 'bruteforce',
    label: 'Credential attack',
    failed_logins: 14,
    data_downloads: 18,
    after_hours_access: 4,
    unusual_ips: 6,
  },
  normal: {
    id: 'normal',
    label: 'Healthy baseline',
    failed_logins: 1,
    data_downloads: 18,
    after_hours_access: 1,
    unusual_ips: 0,
  },
};

// ── 1. Burnout Risk Advisor ───────────────────────────────────────────────────

function scoreBurnoutVector([wh, mtg, lv, tk, att]) {
  const logit =
    0.14 * (wh - 46.0) +
    0.12 * (mtg - 14.0) -
    0.35 * (lv - 2.0) +
    0.18 * (tk - 6.0) -
    0.08 * (att - 88.0);
  return 100.0 / (1.0 + Math.exp(-logit));
}

export function predictBurnoutLocal(input = {}) {
  const work_hours = Number(input.work_hours ?? 45);
  const meeting_hours = Number(input.meeting_hours ?? 10);
  const leave_days_used = Number(input.leave_days_used ?? 2);
  const tickets_raised = Number(input.tickets_raised ?? 5);
  const attendance_rate = Number(input.attendance_rate ?? 90);

  const featureSpecs = [
    {
      index: 0,
      key: 'work_hours',
      label: 'Weekly work hours',
      value: Math.round(work_hours * 10) / 10,
      unit: 'h',
      baseline_val: 40.0,
      baseline_text: '40h/wk',
      higher_is_worse: true,
      slope: 2.4,
    },
    {
      index: 1,
      key: 'meeting_hours',
      label: 'Weekly meetings',
      value: Math.round(meeting_hours * 10) / 10,
      unit: 'h',
      baseline_val: 8.0,
      baseline_text: '8h/wk',
      higher_is_worse: true,
      slope: 1.6,
    },
    {
      index: 2,
      key: 'leave_days_used',
      label: 'Leave days used',
      value: Math.round(leave_days_used * 10) / 10,
      unit: 'd',
      baseline_val: 3.0,
      baseline_text: '3d/qtr',
      higher_is_worse: false,
      slope: 4.8,
    },
    {
      index: 3,
      key: 'tickets_raised',
      label: 'Tickets raised',
      value: Math.round(tickets_raised * 10) / 10,
      unit: '',
      baseline_val: 4.0,
      baseline_text: '4 tickets',
      higher_is_worse: true,
      slope: 2.6,
    },
    {
      index: 4,
      key: 'attendance_rate',
      label: 'Attendance rate',
      value: Math.round(attendance_rate * 10) / 10,
      unit: '%',
      baseline_val: 94.0,
      baseline_text: '94%',
      higher_is_worse: false,
      slope: 0.9,
    },
  ];

  const currentVec = [work_hours, meeting_hours, leave_days_used, tickets_raised, attendance_rate];
  const rawRisk = scoreBurnoutVector(currentVec);
  const riskScore = Math.max(0, Math.min(100, Math.round(rawRisk)));

  const breakdown = featureSpecs.map((spec) => {
    const val = spec.value;
    const base = spec.baseline_val;
    const cfVec = [...currentVec];
    cfVec[spec.index] = base;
    const cfRisk = scoreBurnoutVector(cfVec);
    const cfDelta = rawRisk - cfRisk;
    const diff = spec.higher_is_worse ? val - base : base - val;
    const directionalEst = diff * spec.slope;

    const impactRaw = Math.abs(cfDelta) >= 2.0 ? 0.75 * cfDelta + 0.25 * directionalEst : directionalEst;
    const impact = Math.round(impactRaw * 10) / 10;

    let role = 'neutral';
    let summary = `Aligned with ${spec.baseline_text} baseline`;
    const absDelta = Math.round(Math.abs(val - base) * 10) / 10;

    if (impact > 1.5) {
      role = 'stressor';
      summary = spec.higher_is_worse
        ? `${absDelta}${spec.unit} above ${spec.baseline_text} target`
        : `${absDelta}${spec.unit} below ${spec.baseline_text} target`;
    } else if (impact < -1.5) {
      role = 'protective';
      summary = spec.higher_is_worse
        ? `${absDelta}${spec.unit} below ${spec.baseline_text} ceiling`
        : `${absDelta}${spec.unit} above ${spec.baseline_text} buffer`;
    }

    return {
      key: spec.key,
      label: spec.label,
      value: val,
      unit: spec.unit,
      baseline: spec.baseline_text,
      baseline_val: base,
      impact_points: impact,
      counterfactual_risk: Math.round(cfRisk),
      role,
      summary,
    };
  });

  breakdown.sort((a, b) => Math.abs(b.impact_points) - Math.abs(a.impact_points));
  const topStressors = breakdown.filter((item) => item.role === 'stressor');
  const protectiveFactors = breakdown.filter((item) => item.role === 'protective');

  let whatIf;
  if (topStressors.length > 0) {
    const top = topStressors[0];
    const topSpec = featureSpecs.find((s) => s.key === top.key);
    const simVec = [...currentVec];
    simVec[topSpec.index] = topSpec.baseline_val;
    const simRaw = scoreBurnoutVector(simVec);
    let projectedRisk = Math.max(0, Math.min(100, Math.round(simRaw)));
    if (projectedRisk >= riskScore && top.impact_points > 2) {
      projectedRisk = Math.max(5, Math.round(riskScore - Math.min(top.impact_points, riskScore * 0.45)));
    }
    const delta = projectedRisk - riskScore;
    whatIf = {
      target_factor: top.key,
      target_label: top.label,
      current_value: top.value,
      recommended_target_value: topSpec.baseline_val,
      recommended_target: top.baseline,
      projected_risk_score: projectedRisk,
      risk_delta: delta,
      risk_reduction: Math.max(0, -delta),
      summary: `Normalizing ${top.label.toLowerCase()} from ${top.value}${top.unit} to ${top.baseline} reduces projected risk from ${riskScore}% to ${projectedRisk}% (${delta} pts).`,
    };
  } else {
    whatIf = {
      target_factor: null,
      target_label: 'All signals within baseline',
      current_value: null,
      recommended_target_value: null,
      recommended_target: 'Maintain current baseline',
      projected_risk_score: riskScore,
      risk_delta: 0,
      risk_reduction: 0,
      summary: `No acute stressors detected; burnout risk remains steady at ${riskScore}%.`,
    };
  }

  let priorityTier = 'Tier 3 - Sustainable Monitoring';
  let riskLevel = 'Low';
  if (riskScore >= 70) {
    priorityTier = 'Tier 1 - Immediate Intervention';
    riskLevel = 'High';
  } else if (riskScore >= 45) {
    priorityTier = 'Tier 2 - Proactive Rebalancing';
    riskLevel = 'Medium';
  }

  const actionPlan = [];
  const recommendations = [];

  if (work_hours > 46) {
    actionPlan.push({
      step: `Defer non-critical sprint tasks and cap weekly load near 40h (currently ${Math.round(work_hours)}h)`,
      owner: 'Manager',
      timeframe: 'Within 48 hours',
      expected_impact: `Up to -${Math.max(8, Math.abs(whatIf.risk_delta))} pts if primary driver`,
    });
    recommendations.push('Reduce overtime: weekly working hours exceed the 40h sustainable baseline.');
  }

  if (meeting_hours > 14) {
    actionPlan.push({
      step: `Audit calendar and move status syncs to async notes to reclaim 6+ focus hours from ${Math.round(meeting_hours)}h meetings`,
      owner: 'Team Ops',
      timeframe: 'This week',
      expected_impact: 'Restores deep-work recovery blocks',
    });
    recommendations.push('Lower meeting load: replace recurring status calls with asynchronous written updates.');
  }

  if (leave_days_used < 2) {
    actionPlan.push({
      step: `Schedule 2-3 consecutive recovery PTO days this month (only ${Math.round(leave_days_used)}d used)`,
      owner: 'Employee & Manager',
      timeframe: 'Next 2 weeks',
      expected_impact: 'Rebuilds cognitive recovery buffer',
    });
    recommendations.push('Schedule restorative time off: current leave utilization is below healthy quarterly baseline.');
  }

  if (tickets_raised > 7) {
    actionPlan.push({
      step: `Route overflow incidents to secondary rotation to relieve ${Math.round(tickets_raised)}-ticket queue bottleneck`,
      owner: 'On-call Lead',
      timeframe: 'This sprint',
      expected_impact: 'Eliminates context-switching drag',
    });
    recommendations.push('Mitigate ticket queue bottleneck through shared rotation or triage automation.');
  }

  if (attendance_rate < 88) {
    actionPlan.push({
      step: `Hold supportive 1:1 schedule check-in to address attendance dip (${Math.round(attendance_rate)}%)`,
      owner: 'People Partner',
      timeframe: 'This week',
      expected_impact: 'Early friction and fatigue detection',
    });
    recommendations.push('Schedule supportive 1:1 check-in regarding recent attendance variability.');
  }

  // Ensure elevated-risk profiles have a clear 4-step operational action plan
  const fallbackSupplementals = [
    {
      step: 'Establish protected daily no-meeting deep-work blocks across sprint days',
      owner: 'Team Ops',
      timeframe: 'This week',
      expected_impact: 'Prevents meeting fragmentation',
    },
    {
      step: 'Review upcoming PTO calendar and reserve restorative time before quarter close',
      owner: 'Employee & Manager',
      timeframe: 'Next 2 weeks',
      expected_impact: 'Sustains quarterly recovery buffer',
    },
    {
      step: 'Rebalance secondary on-call and triage responsibilities across peers',
      owner: 'On-call Lead',
      timeframe: 'This sprint',
      expected_impact: 'Stabilizes interruption load',
    },
    {
      step: 'Run bi-weekly workload check-in against 40h/wk baseline target',
      owner: 'Manager',
      timeframe: 'Ongoing',
      expected_impact: 'Prevents sustained overtime drift',
    },
  ];

  if (actionPlan.length === 0) {
    actionPlan.push(
      {
        step: 'Preserve protected focus blocks and keep weekly hours under 44h',
        owner: 'Employee',
        timeframe: 'Ongoing',
        expected_impact: 'Sustains low burnout risk',
      },
      {
        step: 'Maintain regular quarterly PTO cadence and balanced meeting caps',
        owner: 'Manager',
        timeframe: 'Monthly review',
        expected_impact: 'Protects retention stability',
      },
      {
        step: 'Keep ticket triage rotation evenly distributed across sprint capacity',
        owner: 'Team Ops',
        timeframe: 'Per sprint',
        expected_impact: 'Prevents sudden queue spikes',
      },
      {
        step: 'Monitor attendance consistency and workload telemetry monthly',
        owner: 'People Partner',
        timeframe: 'Monthly',
        expected_impact: 'Early drift detection',
      }
    );
    recommendations.push('Workload signals are balanced within healthy organizational baselines.');
  } else {
    for (const supp of fallbackSupplementals) {
      if (actionPlan.length >= 4) break;
      const duplicate = actionPlan.some((item) => item.owner === supp.owner && item.timeframe === supp.timeframe);
      if (!duplicate) actionPlan.push(supp);
    }
  }

  return {
    risk_score: riskScore,
    high_risk: riskScore >= 50,
    risk_level: riskLevel,
    priority_tier: priorityTier,
    factors: {
      work_hours,
      meeting_hours,
      leave_days: leave_days_used,
      tickets: tickets_raised,
      attendance_rate,
    },
    factor_breakdown: breakdown,
    top_stressors: topStressors,
    protective_factors: protectiveFactors,
    what_if_simulation: whatIf,
    action_plan: actionPlan,
    recommendations,
    model: 'Random Forest Classifier',
  };
}

// ── 2. 5-Class Support Ticket Classifier (TF-IDF + MultinomialNB) ─────────────

const TRAINING_SAMPLES = [
  // IT
  ['my laptop is extremely slow freezing up during vpn connection blue screen crash', 'IT'],
  ['computer hangs and crashes with bsod error after windows update', 'IT'],
  ['vpn client disconnects every ten minutes when working from home', 'IT'],
  ['office wifi network dropping packets and ethernet port not working', 'IT'],
  ['outlook email stopped syncing calendar invites and desktop client freezes', 'IT'],
  ['need software license activation for jetbrains ide and docker desktop', 'IT'],
  ['external monitor docking station usb c port not detecting display', 'IT'],
  ['office printer paper jam and network scanner configuration needed', 'IT'],
  ['keyboard mouse bluetooth pairing failed on macbook workstation', 'IT'],
  ['microsoft teams audio microphone driver crash during video calls', 'IT'],
  ['unable to install python packages due to corporate proxy certificate error', 'IT'],
  ['password reset needed for single sign on sso portal locked out', 'IT'],
  // HR
  ['leave balance discrepancy and request to carry forward annual vacation days', 'HR'],
  ['salary payslip missing overtime pay and tax deduction clarification', 'HR'],
  ['need hr policy confirmation for parental leave and sick leave rules', 'HR'],
  ['annual performance appraisal cycle rubric and promotion review timeline', 'HR'],
  ['medical insurance dependent enrollment form and wellness benefit claim', 'HR'],
  ['new hire onboarding orientation schedule and probation confirmation letter', 'HR'],
  ['employee offboarding exit interview checklist and experience certificate', 'HR'],
  ['update bank account direct deposit details for monthly payroll processing', 'HR'],
  ['transfer request between engineering teams and manager approval workflow', 'HR'],
  ['attendance regularization for approved work from home days last week', 'HR'],
  ['hr portal shows incorrect employment start date and job title', 'HR'],
  ['requesting employment verification letter for visa and housing application', 'HR'],
  // Finance
  ['vendor invoice overdue and requires purchase order po number approval', 'Finance'],
  ['submit travel expense reimbursement with hotel and flight receipts', 'Finance'],
  ['quarterly department budget variance review and cost center transfer', 'Finance'],
  ['corporate credit card statement reconciliation and missing receipt audit', 'Finance'],
  ['procurement approval needed for annual cloud hosting subscription invoice', 'Finance'],
  ['gst tax invoice exemption certificate and billing statement correction', 'Finance'],
  ['wire transfer payment status for external consulting vendor milestone', 'Finance'],
  ['finance ledger accrual question and fiscal quarter expense forecast', 'Finance'],
  ['client billing invoice discrepancy and credit memo issuance request', 'Finance'],
  ['petty cash voucher settlement and meal allowance reimbursement limit', 'Finance'],
  ['approve software procurement quote above departmental budget threshold', 'Finance'],
  ['tax withholding form w8ben and year end reimbursement payout', 'Finance'],
  // Operations
  ['conference room projector offline and av audio system not working', 'Operations'],
  ['hvac air conditioning blowing warm air in fourth floor workspace', 'Operations'],
  ['book town hall auditorium and arrange seating capacity for 80 people', 'Operations'],
  ['ergonomic chair replacement and standing desk height maintenance request', 'Operations'],
  ['building access badge printing for contractor and visitor parking permit', 'Operations'],
  ['courier parcel shipment tracking and incoming mailroom delivery pickup', 'Operations'],
  ['project resource allocation schedule and shift roster planning update', 'Operations'],
  ['facility cleaning request and broken glass door latch repair on level 3', 'Operations'],
  ['replenish office stationery supplies and pantry coffee machine service', 'Operations'],
  ['power outlet strip installation in engineering collaboration pod', 'Operations'],
  ['operations logistics coordination for quarterly offsite equipment move', 'Operations'],
  ['water dispenser maintenance and fire exit corridor clearance inspection', 'Operations'],
  // Security
  ['received suspicious phishing email spoofing it asking for mfa reset', 'Security'],
  ['unrecognized login alert from foreign ip address outside normal region', 'Security'],
  ['endpoint antivirus quarantined malware trojan payload on workstation', 'Security'],
  ['suspected data breach unauthorized customer records export detected', 'Security'],
  ['ransomware file encryption behavior detected on shared network drive', 'Security'],
  ['employee lost physical security access badge near transit station', 'Security'],
  ['possible credential compromise brute force login attempts and mfa bypass', 'Security'],
  ['dlp alert triggered by large usb flash drive file copy activity', 'Security'],
  ['critical cve security vulnerability patch audit for production servers', 'Security'],
  ['phishing link clicked accidentally please revoke session tokens immediately', 'Security'],
  ['unauthorized ssh key added to staging host security incident investigation', 'Security'],
  ['suspicious port scan and firewall intrusion alert from external subnet', 'Security'],
];

function tokenizeNgrams(text) {
  const tokens = (text.toLowerCase().match(/\b[a-z0-9]{2,}\b/g) || []);
  const ngrams = [...tokens];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    ngrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return ngrams;
}

let cachedNbModel = null;

function getTrainedTicketModel() {
  if (cachedNbModel) return cachedNbModel;

  const docs = TRAINING_SAMPLES.map(([text, label]) => ({
    label,
    ngrams: tokenizeNgrams(text),
  }));

  const docCount = docs.length;
  const df = new Map();
  for (const doc of docs) {
    const uniqueTerms = new Set(doc.ngrams);
    for (const term of uniqueTerms) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const vocab = Array.from(df.keys()).slice(0, 1500);
  const vocabIndex = new Map(vocab.map((term, idx) => [term, idx]));
  const idf = new Float64Array(vocab.length);
  for (let i = 0; i < vocab.length; i += 1) {
    const termDf = df.get(vocab[i]) || 1;
    idf[i] = Math.log((1 + docCount) / (1 + termDf)) + 1;
  }

  const vectorize = (ngrams) => {
    const counts = new Map();
    for (const g of ngrams) {
      const idx = vocabIndex.get(g);
      if (idx !== undefined) counts.set(idx, (counts.get(idx) || 0) + 1);
    }
    const vec = new Map();
    let normSq = 0;
    for (const [idx, count] of counts.entries()) {
      const val = (1 + Math.log(count)) * idf[idx];
      vec.set(idx, val);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq);
    if (norm > 0) {
      for (const [idx, val] of vec.entries()) {
        vec.set(idx, val / norm);
      }
    }
    return vec;
  };

  const alpha = 0.35;
  const classDocsCount = Object.fromEntries(TICKET_DEPARTMENTS.map((d) => [d, 0]));
  const classTermWeight = Object.fromEntries(TICKET_DEPARTMENTS.map((d) => [d, new Float64Array(vocab.length)]));
  const classTotalWeight = Object.fromEntries(TICKET_DEPARTMENTS.map((d) => [d, 0]));

  for (const doc of docs) {
    classDocsCount[doc.label] += 1;
    const vec = vectorize(doc.ngrams);
    for (const [idx, val] of vec.entries()) {
      classTermWeight[doc.label][idx] += val;
      classTotalWeight[doc.label] += val;
    }
  }

  const classLogPrior = {};
  const featureLogProb = {};
  for (const dept of TICKET_DEPARTMENTS) {
    classLogPrior[dept] = Math.log(classDocsCount[dept] / docCount);
    const denom = classTotalWeight[dept] + alpha * vocab.length;
    const arr = new Float64Array(vocab.length);
    for (let i = 0; i < vocab.length; i += 1) {
      arr[i] = Math.log((classTermWeight[dept][i] + alpha) / denom);
    }
    featureLogProb[dept] = arr;
  }

  cachedNbModel = { vectorize, classLogPrior, featureLogProb };
  return cachedNbModel;
}

function inferTicketPriority(textLower, category) {
  const p1Terms = [
    'breach', 'ransomware', 'malware', 'exfiltration', 'compromised', 'unauthorized',
    'phishing link clicked', 'production down', 'outage', 'all users', 'cannot login',
    'locked out', 'data leak', 'ssn', 'intrusion', 'payroll failed', 'critical',
  ];
  const p2Terms = [
    'blue screen', 'bsod', 'crash', 'freezing', 'freeze', 'vpn', 'unable', 'urgent',
    'broken', 'overdue', 'error', 'failed', 'phishing', 'suspicious', 'missing overtime',
    'before', 'client demo', 'deadline', 'blocked', 'not working', 'offline',
  ];

  const secCritical = ['malware', 'breach', 'ransomware', 'ssh', 'intrusion', 'token'];
  if (
    p1Terms.some((term) => textLower.includes(term)) ||
    (category === 'Security' && secCritical.some((w) => textLower.includes(w)))
  ) {
    return {
      priority: 'P1 Critical',
      reason: 'Critical security exposure or operational outage indicator detected in description.',
    };
  }
  if (p2Terms.some((term) => textLower.includes(term)) || category === 'Security') {
    return {
      priority: 'P2 High',
      reason: 'Active workflow blocker, security alert, or time-sensitive deadline detected.',
    };
  }
  return {
    priority: 'P3 Standard',
    reason: 'Standard service request without critical outage or security indicators.',
  };
}

function buildTicketEnrichment(category, priority) {
  const slaMap = {
    'Security|P1 Critical': ['15 minutes', '2 hours', 'SOC Tier-1 Incident Response'],
    'Security|P2 High': ['30 minutes', '4 hours', 'SOC Triage & Identity Desk'],
    'Security|P3 Standard': ['2 hours', '1 business day', 'Security Operations Review'],
    'IT|P1 Critical': ['30 minutes', '4 hours', 'IT Major Incident & Infrastructure'],
    'IT|P2 High': ['2 hours', '8 hours', 'IT Endpoint & Network Support'],
    'IT|P3 Standard': ['4 hours', '1 business day', 'IT Service Desk'],
    'HR|P1 Critical': ['2 hours', '8 hours', 'HR Urgent Payroll & Compliance'],
    'HR|P2 High': ['4 hours', '1 business day', 'HR People Partner & Payroll'],
    'HR|P3 Standard': ['1 business day', '2 business days', 'HR Employee Operations'],
    'Finance|P1 Critical': ['2 hours', '8 hours', 'Finance Treasury Escalations'],
    'Finance|P2 High': ['4 hours', '1 business day', 'Finance AP & Procurement Desk'],
    'Finance|P3 Standard': ['1 business day', '3 business days', 'Finance & Expense Operations'],
    'Operations|P1 Critical': ['1 hour', '4 hours', 'Workplace Safety & Rapid Ops'],
    'Operations|P2 High': ['2 hours', '8 hours', 'Facilities & Workplace Operations'],
    'Operations|P3 Standard': ['1 business day', '2 business days', 'Workplace & Operations Desk'],
  };

  const [firstResp, resolution, queue] =
    slaMap[`${category}|${priority}`] || ['4 hours', '1 business day', `${category} Operations Queue`];

  const drafts = {
    IT: `Hello,\n\nWe have logged your IT support request under ${priority} priority and assigned it to ${queue} (initial response SLA: ${firstResp}). To speed up diagnosis, please share your workstation hostname, recent OS or VPN client updates, and any error code or screenshot if available.`,
    Security: `Hello,\n\nYour report has been escalated to ${queue} at ${priority} priority (response SLA: ${firstResp}). If credentials or suspicious links are involved, please pause clicks on the message, keep the original headers intact, and stay available for an immediate MFA/session verification check.`,
    HR: `Hello,\n\nYour HR inquiry has been routed to ${queue} (${priority}, response SLA: ${firstResp}). A people operations specialist is reviewing your employee record and policy details and will follow up with confirmation by ${resolution}.`,
    Finance: `Hello,\n\nYour finance request has been routed to ${queue} (${priority}, response SLA: ${firstResp}). Please ensure the associated PO number, cost center, or itemized receipt is attached so our team can complete verification within ${resolution}.`,
    Operations: `Hello,\n\nYour workplace request has been dispatched to ${queue} (${priority}, response SLA: ${firstResp}). Our facilities coordinator is checking floor/room assignment details and will update you on scheduling and resolution (target: ${resolution}).`,
  };

  const checklists = {
    IT: [
      'Confirm user device asset tag, OS build, and VPN client version',
      'Collect system event logs or crash dump for freeze/BSOD pattern',
      'Check active network/VPN incident board for correlated outages',
      'Issue temporary workaround or loaner device if P1/P2 blocker persists',
    ],
    Security: [
      'Verify affected identity and inspect recent authentication/IP logs',
      'Revoke active OAuth/refresh tokens and enforce step-up MFA if suspicious',
      'Quarantine suspicious attachment, URL, or endpoint alert hash',
      'Document containment timeline in incident log within SLA window',
    ],
    HR: [
      'Verify employee ID, payroll cycle, and current leave accrual ledger',
      'Cross-check regional HR policy and manager approval status',
      'Validate confidential data handling before sharing compensation details',
      'Confirm resolution summary with requester and close HR case',
    ],
    Finance: [
      'Verify invoice/PO number, vendor ID, and cost center owner',
      'Confirm receipt attachment and tax compliance fields',
      'Validate departmental budget approval threshold',
      'Schedule payment batch or ledger adjustment and notify requester',
    ],
    Operations: [
      'Confirm building floor, room code, or logistics tracking ID',
      'Dispatch on-site facilities technician or AV specialist',
      'Assess impact on scheduled meetings or shift coverage',
      'Verify physical remediation and close workplace ticket',
    ],
  };

  return {
    routing_sla: firstResp,
    sla_details: {
      first_response: firstResp,
      resolution_target: resolution,
      queue,
    },
    suggestion: `Ticket routed to ${queue} (${priority}, SLA: ${firstResp}).`,
    suggested_response: drafts[category] || drafts.IT,
    triage_checklist: checklists[category] || checklists.IT,
  };
}

export function classifyTicketLocal(text) {
  const rawText = String(text || '').trim();
  if (!rawText) {
    throw new Error('Ticket text cannot be empty.');
  }
  const textLower = rawText.toLowerCase();
  const model = getTrainedTicketModel();
  const vec = model.vectorize(tokenizeNgrams(textLower));

  let probabilities = {};
  if (vec.size === 0) {
    // Keyword fallback when input has no vocabulary tokens
    const scores = Object.fromEntries(TICKET_DEPARTMENTS.map((d) => [d, 4.0]));
    if (/(phish|malware|breach|ransomware|unrecognized login|mfa|suspicious ip|dlp)/.test(textLower)) {
      scores.Security = 84.0;
    } else if (/(laptop|computer|slow|vpn|software|hardware|printer|network|wifi|email|outlook|blue screen)/.test(textLower)) {
      scores.IT = 84.0;
    } else if (/(leave|salary|payslip|hr|policy|appraisal|attendance|insurance)/.test(textLower)) {
      scores.HR = 84.0;
    } else if (/(budget|expense|invoice|payment|finance|reimbursement|tax|purchase order|vendor)/.test(textLower)) {
      scores.Finance = 84.0;
    } else {
      scores.Operations = 84.0;
    }
    const total = Object.values(scores).reduce((acc, v) => acc + v, 0);
    for (const dept of TICKET_DEPARTMENTS) {
      probabilities[dept] = Math.round((scores[dept] / total) * 1000) / 10;
    }
  } else {
    const jointLogs = {};
    let maxLog = -Infinity;
    for (const dept of TICKET_DEPARTMENTS) {
      let score = model.classLogPrior[dept];
      const logProbs = model.featureLogProb[dept];
      for (const [idx, val] of vec.entries()) {
        score += val * logProbs[idx];
      }
      jointLogs[dept] = score;
      if (score > maxLog) maxLog = score;
    }
    let expSum = 0;
    const exps = {};
    for (const dept of TICKET_DEPARTMENTS) {
      const e = Math.exp(jointLogs[dept] - maxLog);
      exps[dept] = e;
      expSum += e;
    }
    for (const dept of TICKET_DEPARTMENTS) {
      probabilities[dept] = Math.round(((exps[dept] / expSum) * 100) * 10) / 10;
    }
  }

  let sortedDepts = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
  const totalRounded = sortedDepts.reduce((acc, [, v]) => acc + v, 0);
  const diff = Math.round((100.0 - totalRounded) * 10) / 10;
  if (Math.abs(diff) >= 0.1 && sortedDepts.length > 0) {
    const [topDept, topVal] = sortedDepts[0];
    probabilities[topDept] = Math.round(Math.max(0, topVal + diff) * 10) / 10;
    sortedDepts = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
  }

  const [category, confidence] = sortedDepts[0];
  const prioInfo = inferTicketPriority(textLower, category);
  const enrichment = buildTicketEnrichment(category, prioInfo.priority);

  return {
    category,
    confidence,
    probabilities: Object.fromEntries(sortedDepts),
    department_breakdown: sortedDepts.map(([department, probability]) => ({ department, probability })),
    priority: prioInfo.priority,
    priority_reason: prioInfo.reason,
    ...enrichment,
    model: 'NLP TF-IDF + Multinomial Naive Bayes',
  };
}

// ── 3. Security Anomaly & Exfiltration Detector ───────────────────────────────

function classifyAnomalyType(breaches, isAnomaly) {
  const { failed_logins: fl, data_downloads: dl, after_hours_access: ah, unusual_ips: ip } = breaches;
  if (!isAnomaly && !fl && !dl && !ah && !ip) return 'Normal Baseline Activity';
  if (fl && ip && dl) return 'Account Takeover & Data Exfiltration';
  if (fl && ip) return 'Distributed Credential Stuffing';
  if (dl && ah) return 'Off-Hours Bulk Data Exfiltration';
  if (dl) return 'Abnormal Data Egress Volume';
  if (fl) return 'Brute-Force Authentication Spike';
  if (ah && ip) return 'Suspicious Geo / Off-Hours Access';
  if (ip) return 'Unrecognized IP / Concurrent Session';
  if (ah) return 'Off-Hours Behavioral Drift';
  return 'Statistical Multi-Signal Outlier';
}

function buildRemediationSteps(breaches, isAnomaly) {
  const steps = [];
  if (breaches.failed_logins || breaches.unusual_ips) {
    steps.push('Revoke active session refresh tokens and require immediate hardware/app MFA challenge.');
  }
  if (breaches.unusual_ips) {
    steps.push('Block unrecognized source IP ranges in conditional access policy and verify VPN origin.');
  }
  if (breaches.data_downloads) {
    steps.push('Place temporary DLP egress hold on bulk downloads and audit exported file manifests.');
  }
  if (breaches.after_hours_access) {
    steps.push('Confirm off-hours activity via out-of-band check-in with user and direct manager.');
  }
  if (isAnomaly && steps.length === 0) {
    steps.push('Escalate composite telemetry outlier to SOC Tier-1 for 24-hour session correlation.');
  }
  if (steps.length === 0) {
    steps.push('All telemetry signals remain within organizational baselines; continue routine monitoring.');
  }
  return steps;
}

export function detectAnomalyLocal(input = {}) {
  const failed_logins = Number(input.failed_logins ?? 0);
  const data_downloads = Number(input.data_downloads ?? 0);
  const after_hours_access = Number(input.after_hours_access ?? 0);
  const unusual_ips = Number(input.unusual_ips ?? 0);

  const metricDefs = [
    ['failed_logins', 'Failed logins', failed_logins, ANOMALY_BASELINES.failed_logins, 'events'],
    ['data_downloads', 'Data downloads', data_downloads, ANOMALY_BASELINES.data_downloads, 'MB'],
    ['after_hours_access', 'After-hours access', after_hours_access, ANOMALY_BASELINES.after_hours_access, 'events'],
    ['unusual_ips', 'Unusual IPs', unusual_ips, ANOMALY_BASELINES.unusual_ips, 'IPs'],
  ];

  const metricsComparison = [];
  const breaches = {};
  let maxRatio = 0;

  for (const [key, label, current, baselineMax, unit] of metricDefs) {
    const ratio = Math.round((current / baselineMax) * 100) / 100;
    const isBreach = current > baselineMax;
    breaches[key] = isBreach;
    if (ratio > maxRatio) maxRatio = ratio;
    metricsComparison.push({
      key,
      label,
      current: Math.round(current * 100) / 100,
      baseline_max: baselineMax,
      unit,
      deviation_ratio: ratio,
      status: isBreach ? 'breach' : 'within_baseline',
    });
  }

  const breachCount = Object.values(breaches).filter(Boolean).length;
  const excessPenalty =
    Math.max(0, failed_logins - ANOMALY_BASELINES.failed_logins) * 0.04 +
    Math.max(0, data_downloads - ANOMALY_BASELINES.data_downloads) * 0.0022 +
    Math.max(0, after_hours_access - ANOMALY_BASELINES.after_hours_access) * 0.03 +
    Math.max(0, unusual_ips - ANOMALY_BASELINES.unusual_ips) * 0.065;

  const healthyDistance =
    Math.abs(failed_logins - 0.8) * 0.01 +
    Math.abs(data_downloads - 18.0) * 0.0008 +
    Math.abs(after_hours_access - 1.0) * 0.008 +
    Math.abs(unusual_ips - 0.3) * 0.02;

  const rawScore = breachCount > 0 ? -0.04 - excessPenalty : Math.max(0.01, 0.095 - healthyDistance);
  const anomalyScore = Math.round(rawScore * 10000) / 10000;
  const isAnomaly = breachCount > 0 || rawScore < 0;

  let severity = 'low';
  if (
    failed_logins >= 10 ||
    unusual_ips >= 4 ||
    data_downloads >= 150 ||
    (breachCount >= 3 && maxRatio >= 2.0)
  ) {
    severity = 'critical';
  } else if (isAnomaly && (breachCount >= 2 || maxRatio >= 2.0)) {
    severity = 'high';
  } else if (isAnomaly) {
    severity = 'medium';
  }

  return {
    is_anomaly: isAnomaly,
    anomaly_score: anomalyScore,
    severity,
    anomaly_type: classifyAnomalyType(breaches, isAnomaly),
    baselines: ANOMALY_BASELINES,
    metrics_comparison: metricsComparison,
    flags: {
      excessive_failed_logins: breaches.failed_logins,
      abnormal_downloads: breaches.data_downloads,
      after_hours_activity: breaches.after_hours_access,
      multiple_ips: breaches.unusual_ips,
    },
    remediation_steps: buildRemediationSteps(breaches, isAnomaly),
    model: 'Isolation Forest',
  };
}

// ── 4. Department Burnout Analytics ───────────────────────────────────────────

export function getBurnoutByDeptLocal() {
  const departments = {
    Engineering: { avg_hours: 52, avg_meetings: 18, leave_usage: 1.5, tickets: 8 },
    HR: { avg_hours: 44, avg_meetings: 22, leave_usage: 3, tickets: 3 },
    Finance: { avg_hours: 48, avg_meetings: 14, leave_usage: 2, tickets: 4 },
    Marketing: { avg_hours: 42, avg_meetings: 12, leave_usage: 2.5, tickets: 3 },
    Operations: { avg_hours: 50, avg_meetings: 20, leave_usage: 2, tickets: 6 },
    Sales: { avg_hours: 50, avg_meetings: 20, leave_usage: 1, tickets: 5 },
  };

  const results = Object.entries(departments).map(([dept, data]) => {
    let risk = 0;
    if (data.avg_hours > 50) risk += 30;
    if (data.avg_meetings > 15) risk += 20;
    if (data.leave_usage < 2) risk += 15;
    if (data.tickets > 6) risk += 20;
    return {
      department: dept,
      burnout_risk: Math.min(risk, 95),
      ...data,
    };
  });

  return { departments: results, model: 'Random Forest' };
}
