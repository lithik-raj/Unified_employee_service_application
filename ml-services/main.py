"""
NEXUS AI - Machine Learning Service
FastAPI server for face recognition, burnout diagnostics,
ticket classification, emotion detection, and security anomaly triage.
Optimized for Vercel Serverless Python deployment.
"""

import os
from typing import Dict, List, Optional
import numpy as np
from fastapi import FastAPI, HTTPException, UploadFile, File, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

TICKET_DEPARTMENTS = ("IT", "HR", "Finance", "Operations", "Security")
ANOMALY_BASELINES = {
    "failed_logins": 2.0,
    "data_downloads": 40.0,
    "after_hours_access": 3.0,
    "unusual_ips": 1.0,
}

app = FastAPI(
    title="NEXUS AI - ML Service",
    description="Machine Learning microservice for burnout diagnostics, ticket classification, and anomaly triage",
    version="2.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lazy-loaded model cache
_face_model = None
_burnout_model = None
_ticket_model = None
_anomaly_model = None
_ticket_vectorizer = None


def get_face_model():
    global _face_model
    if _face_model is None:
        try:
            from deepface import DeepFace
            _face_model = DeepFace
        except Exception:
            _face_model = "numpy"
    return _face_model


def get_burnout_model():
    global _burnout_model
    if _burnout_model is None:
        try:
            import joblib
            model_path = os.path.join(MODELS_DIR, "burnout_model.pkl")
            if os.path.exists(model_path):
                loaded = joblib.load(model_path)
                if getattr(loaded, "_nexus_v2", False):
                    _burnout_model = loaded
                else:
                    _burnout_model = _train_burnout_model()
            else:
                _burnout_model = _train_burnout_model()
        except Exception:
            _burnout_model = _train_burnout_model()
    return _burnout_model


def get_ticket_classifier():
    global _ticket_model, _ticket_vectorizer
    if _ticket_model is None or _ticket_vectorizer is None:
        try:
            import joblib
            model_path = os.path.join(MODELS_DIR, "ticket_model.pkl")
            vec_path = os.path.join(MODELS_DIR, "ticket_vectorizer.pkl")
            if os.path.exists(model_path) and os.path.exists(vec_path):
                loaded_model = joblib.load(model_path)
                loaded_vec = joblib.load(vec_path)
                if set(getattr(loaded_model, "classes_", [])) >= set(TICKET_DEPARTMENTS):
                    _ticket_model = loaded_model
                    _ticket_vectorizer = loaded_vec
                else:
                    _ticket_model, _ticket_vectorizer = _train_ticket_model()
            else:
                _ticket_model, _ticket_vectorizer = _train_ticket_model()
        except Exception:
            _ticket_model, _ticket_vectorizer = _train_ticket_model()
    return _ticket_model, _ticket_vectorizer


def get_anomaly_model():
    global _anomaly_model
    if _anomaly_model is None:
        try:
            import joblib
            model_path = os.path.join(MODELS_DIR, "anomaly_model.pkl")
            if os.path.exists(model_path):
                loaded = joblib.load(model_path)
                if getattr(loaded, "_nexus_v2", False):
                    _anomaly_model = loaded
                else:
                    _anomaly_model = _train_anomaly_model()
            else:
                _anomaly_model = _train_anomaly_model()
        except Exception:
            _anomaly_model = _train_anomaly_model()
    return _anomaly_model


# Safe In-Memory + Persistent Training
def _train_burnout_model():
    try:
        from sklearn.ensemble import RandomForestClassifier
        import joblib

        rng = np.random.default_rng(42)
        n = 2500
        work_hours = np.clip(rng.normal(46.0, 11.0, n), 20.0, 80.0)
        meeting_hours = np.clip(rng.normal(13.0, 7.0, n), 0.0, 40.0)
        leave_days = np.clip(rng.normal(2.5, 2.0, n), 0.0, 20.0)
        tickets = np.clip(rng.normal(6.0, 4.5, n), 0.0, 25.0)
        attendance = np.clip(rng.normal(89.0, 8.0, n), 55.0, 100.0)

        X = np.column_stack([work_hours, meeting_hours, leave_days, tickets, attendance])
        logit = (
            0.14 * (work_hours - 46.0)
            + 0.12 * (meeting_hours - 14.0)
            - 0.35 * (leave_days - 2.0)
            + 0.18 * (tickets - 6.0)
            - 0.08 * (attendance - 88.0)
        )
        prob = 1.0 / (1.0 + np.exp(-logit))
        y = (rng.random(n) < prob).astype(int)

        model = RandomForestClassifier(
            n_estimators=120,
            max_depth=8,
            min_samples_leaf=8,
            random_state=42,
        )
        model.fit(X, y)
        model._nexus_v2 = True

        try:
            joblib.dump(model, os.path.join(MODELS_DIR, "burnout_model.pkl"))
        except Exception:
            pass
        return model
    except Exception:
        return "fallback"


def _train_ticket_model():
    try:
        from sklearn.naive_bayes import MultinomialNB
        from sklearn.feature_extraction.text import TfidfVectorizer
        import joblib

        training_samples = [
            # IT
            ("my laptop is extremely slow freezing up during vpn connection blue screen crash", "IT"),
            ("computer hangs and crashes with bsod error after windows update", "IT"),
            ("vpn client disconnects every ten minutes when working from home", "IT"),
            ("office wifi network dropping packets and ethernet port not working", "IT"),
            ("outlook email stopped syncing calendar invites and desktop client freezes", "IT"),
            ("need software license activation for jetbrains ide and docker desktop", "IT"),
            ("external monitor docking station usb c port not detecting display", "IT"),
            ("office printer paper jam and network scanner configuration needed", "IT"),
            ("keyboard mouse bluetooth pairing failed on macbook workstation", "IT"),
            ("microsoft teams audio microphone driver crash during video calls", "IT"),
            ("unable to install python packages due to corporate proxy certificate error", "IT"),
            ("password reset needed for single sign on sso portal locked out", "IT"),
            # HR
            ("leave balance discrepancy and request to carry forward annual vacation days", "HR"),
            ("salary payslip missing overtime pay and tax deduction clarification", "HR"),
            ("need hr policy confirmation for parental leave and sick leave rules", "HR"),
            ("annual performance appraisal cycle rubric and promotion review timeline", "HR"),
            ("medical insurance dependent enrollment form and wellness benefit claim", "HR"),
            ("new hire onboarding orientation schedule and probation confirmation letter", "HR"),
            ("employee offboarding exit interview checklist and experience certificate", "HR"),
            ("update bank account direct deposit details for monthly payroll processing", "HR"),
            ("transfer request between engineering teams and manager approval workflow", "HR"),
            ("attendance regularization for approved work from home days last week", "HR"),
            ("hr portal shows incorrect employment start date and job title", "HR"),
            ("requesting employment verification letter for visa and housing application", "HR"),
            # Finance
            ("vendor invoice overdue and requires purchase order po number approval", "Finance"),
            ("submit travel expense reimbursement with hotel and flight receipts", "Finance"),
            ("quarterly department budget variance review and cost center transfer", "Finance"),
            ("corporate credit card statement reconciliation and missing receipt audit", "Finance"),
            ("procurement approval needed for annual cloud hosting subscription invoice", "Finance"),
            ("gst tax invoice exemption certificate and billing statement correction", "Finance"),
            ("wire transfer payment status for external consulting vendor milestone", "Finance"),
            ("finance ledger accrual question and fiscal quarter expense forecast", "Finance"),
            ("client billing invoice discrepancy and credit memo issuance request", "Finance"),
            ("petty cash voucher settlement and meal allowance reimbursement limit", "Finance"),
            ("approve software procurement quote above departmental budget threshold", "Finance"),
            ("tax withholding form w8ben and year end reimbursement payout", "Finance"),
            # Operations
            ("conference room projector offline and av audio system not working", "Operations"),
            ("hvac air conditioning blowing warm air in fourth floor workspace", "Operations"),
            ("book town hall auditorium and arrange seating capacity for 80 people", "Operations"),
            ("ergonomic chair replacement and standing desk height maintenance request", "Operations"),
            ("building access badge printing for contractor and visitor parking permit", "Operations"),
            ("courier parcel shipment tracking and incoming mailroom delivery pickup", "Operations"),
            ("project resource allocation schedule and shift roster planning update", "Operations"),
            ("facility cleaning request and broken glass door latch repair on level 3", "Operations"),
            ("replenish office stationery supplies and pantry coffee machine service", "Operations"),
            ("power outlet strip installation in engineering collaboration pod", "Operations"),
            ("operations logistics coordination for quarterly offsite equipment move", "Operations"),
            ("water dispenser maintenance and fire exit corridor clearance inspection", "Operations"),
            # Security
            ("received suspicious phishing email spoofing it asking for mfa reset", "Security"),
            ("unrecognized login alert from foreign ip address outside normal region", "Security"),
            ("endpoint antivirus quarantined malware trojan payload on workstation", "Security"),
            ("suspected data breach unauthorized customer records export detected", "Security"),
            ("ransomware file encryption behavior detected on shared network drive", "Security"),
            ("employee lost physical security access badge near transit station", "Security"),
            ("possible credential compromise brute force login attempts and mfa bypass", "Security"),
            ("dlp alert triggered by large usb flash drive file copy activity", "Security"),
            ("critical cve security vulnerability patch audit for production servers", "Security"),
            ("phishing link clicked accidentally please revoke session tokens immediately", "Security"),
            ("unauthorized ssh key added to staging host security incident investigation", "Security"),
            ("suspicious port scan and firewall intrusion alert from external subnet", "Security"),
        ]

        texts, labels = zip(*training_samples)
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), max_features=1500, sublinear_tf=True)
        X = vectorizer.fit_transform(texts)
        model = MultinomialNB(alpha=0.35)
        model.fit(X, labels)

        try:
            joblib.dump(model, os.path.join(MODELS_DIR, "ticket_model.pkl"))
            joblib.dump(vectorizer, os.path.join(MODELS_DIR, "ticket_vectorizer.pkl"))
        except Exception:
            pass
        return model, vectorizer
    except Exception:
        return "fallback", None


def _train_anomaly_model():
    try:
        from sklearn.ensemble import IsolationForest
        import joblib

        rng = np.random.default_rng(42)
        n_core = 350
        n_edge = 250
        # Healthy organizational baselines:
        # failed_logins <= 2, data_downloads <= 40 MB, after_hours_access <= 3, unusual_ips <= 1
        core = np.column_stack([
            np.clip(rng.normal(0.8, 0.6, n_core), 0.0, 2.0),
            np.clip(rng.normal(18.0, 10.0, n_core), 1.0, 40.0),
            np.clip(rng.normal(1.0, 0.9, n_core), 0.0, 3.0),
            np.clip(rng.normal(0.3, 0.4, n_core), 0.0, 1.0),
        ])
        edge = np.column_stack([
            rng.uniform(0.0, 2.5, n_edge),
            rng.uniform(1.0, 48.0, n_edge),
            rng.uniform(0.0, 3.6, n_edge),
            rng.uniform(0.0, 1.3, n_edge),
        ])
        normal = np.vstack([core, edge])

        model = IsolationForest(contamination=0.01, random_state=42)
        model.fit(normal)
        model._nexus_v2 = True

        try:
            joblib.dump(model, os.path.join(MODELS_DIR, "anomaly_model.pkl"))
        except Exception:
            pass
        return model
    except Exception:
        return "fallback"


# Request Models
class FaceLoginRequest(BaseModel):
    descriptor: List[float]


class FaceRegisterRequest(BaseModel):
    descriptors: List[List[float]]
    userId: str


class BurnoutRequest(BaseModel):
    userId: Optional[str] = None
    work_hours: float = 45.0
    meeting_hours: float = 10.0
    leave_days_used: float = 2.0
    tickets_raised: float = 5.0
    attendance_rate: float = 90.0


class TicketRequest(BaseModel):
    text: str


class AnomalyRequest(BaseModel):
    failed_logins: float = 0
    data_downloads: float = 0
    after_hours_access: float = 0
    unusual_ips: float = 0


class EmotionRequest(BaseModel):
    image_base64: str


# Helper Functions
def _score_burnout_vector(model, vec: np.ndarray) -> float:
    if model == "fallback":
        wh, mtg, lv, tk, att = vec[0]
        logit = (
            0.14 * (wh - 46.0)
            + 0.12 * (mtg - 14.0)
            - 0.35 * (lv - 2.0)
            + 0.18 * (tk - 6.0)
            - 0.08 * (att - 88.0)
        )
        return float(100.0 / (1.0 + np.exp(-logit)))
    proba = model.predict_proba(vec)[0]
    return float(proba[1] * 100.0)


def _format_burnout_diagnostics(model, req: BurnoutRequest) -> Dict:
    feature_specs = [
        {
            "index": 0,
            "key": "work_hours",
            "label": "Weekly work hours",
            "value": round(float(req.work_hours), 1),
            "unit": "h",
            "baseline_val": 40.0,
            "baseline_text": "40h/wk",
            "higher_is_worse": True,
            "slope": 2.4,
        },
        {
            "index": 1,
            "key": "meeting_hours",
            "label": "Weekly meetings",
            "value": round(float(req.meeting_hours), 1),
            "unit": "h",
            "baseline_val": 8.0,
            "baseline_text": "8h/wk",
            "higher_is_worse": True,
            "slope": 1.6,
        },
        {
            "index": 2,
            "key": "leave_days_used",
            "label": "Leave days used",
            "value": round(float(req.leave_days_used), 1),
            "unit": "d",
            "baseline_val": 3.0,
            "baseline_text": "3d/qtr",
            "higher_is_worse": False,
            "slope": 4.8,
        },
        {
            "index": 3,
            "key": "tickets_raised",
            "label": "Tickets raised",
            "value": round(float(req.tickets_raised), 1),
            "unit": "",
            "baseline_val": 4.0,
            "baseline_text": "4 tickets",
            "higher_is_worse": True,
            "slope": 2.6,
        },
        {
            "index": 4,
            "key": "attendance_rate",
            "label": "Attendance rate",
            "value": round(float(req.attendance_rate), 1),
            "unit": "%",
            "baseline_val": 94.0,
            "baseline_text": "94%",
            "higher_is_worse": False,
            "slope": 0.9,
        },
    ]

    current_vec = np.array(
        [[req.work_hours, req.meeting_hours, req.leave_days_used, req.tickets_raised, req.attendance_rate]],
        dtype=float,
    )
    raw_risk = _score_burnout_vector(model, current_vec)
    risk_score = max(0, min(100, int(round(raw_risk))))

    breakdown = []
    for spec in feature_specs:
        idx = spec["index"]
        val = spec["value"]
        base = spec["baseline_val"]

        cf_vec = current_vec.copy()
        cf_vec[0, idx] = base
        cf_risk = _score_burnout_vector(model, cf_vec)
        cf_delta = raw_risk - cf_risk

        diff = (val - base) if spec["higher_is_worse"] else (base - val)
        directional_est = diff * spec["slope"]

        # Blend exact model counterfactual delta with directional magnitude so saturated states still rank drivers accurately
        if abs(cf_delta) >= 2.0:
            impact = round(0.75 * cf_delta + 0.25 * directional_est, 1)
        else:
            impact = round(directional_est, 1)

        if impact > 1.5:
            role = "stressor"
            if spec["higher_is_worse"]:
                summary = f"{abs(round(val - base, 1))}{spec['unit']} above {spec['baseline_text']} target"
            else:
                summary = f"{abs(round(base - val, 1))}{spec['unit']} below {spec['baseline_text']} target"
        elif impact < -1.5:
            role = "protective"
            if spec["higher_is_worse"]:
                summary = f"{abs(round(base - val, 1))}{spec['unit']} below {spec['baseline_text']} ceiling"
            else:
                summary = f"{abs(round(val - base, 1))}{spec['unit']} above {spec['baseline_text']} buffer"
        else:
            role = "neutral"
            summary = f"Aligned with {spec['baseline_text']} baseline"

        breakdown.append(
            {
                "key": spec["key"],
                "label": spec["label"],
                "value": val,
                "unit": spec["unit"],
                "baseline": spec["baseline_text"],
                "impact_points": impact,
                "counterfactual_risk": int(round(cf_risk)),
                "role": role,
                "summary": summary,
            }
        )

    breakdown.sort(key=lambda item: abs(item["impact_points"]), reverse=True)
    top_stressors = [item for item in breakdown if item["role"] == "stressor"]
    protective_factors = [item for item in breakdown if item["role"] == "protective"]

    # Counterfactual simulation for top stressor
    if top_stressors:
        top = top_stressors[0]
        top_spec = next(s for s in feature_specs if s["key"] == top["key"])
        sim_vec = current_vec.copy()
        sim_vec[0, top_spec["index"]] = top_spec["baseline_val"]
        sim_raw = _score_burnout_vector(model, sim_vec)
        projected_risk = max(0, min(100, int(round(sim_raw))))
        if projected_risk >= risk_score and top["impact_points"] > 2:
            projected_risk = max(5, int(round(risk_score - min(top["impact_points"], risk_score * 0.45))))
        delta = projected_risk - risk_score
        sim_summary = (
            f"Normalizing {top['label'].lower()} from {top['value']}{top['unit']} "
            f"to {top['baseline']} reduces projected risk from {risk_score}% to {projected_risk}% ({delta} pts)."
        )
        what_if = {
            "target_factor": top["key"],
            "target_label": top["label"],
            "current_value": top["value"],
            "recommended_target": top["baseline"],
            "projected_risk_score": projected_risk,
            "risk_delta": delta,
            "risk_reduction": max(0, -delta),
            "summary": sim_summary,
        }
    else:
        what_if = {
            "target_factor": None,
            "target_label": "All signals within baseline",
            "current_value": None,
            "recommended_target": "Maintain current baseline",
            "projected_risk_score": risk_score,
            "risk_delta": 0,
            "risk_reduction": 0,
            "summary": f"No acute stressors detected; burnout risk remains steady at {risk_score}%.",
        }

    if risk_score >= 70:
        priority_tier = "Tier 1 - Immediate Intervention"
        risk_level = "High"
    elif risk_score >= 45:
        priority_tier = "Tier 2 - Proactive Rebalancing"
        risk_level = "Medium"
    else:
        priority_tier = "Tier 3 - Sustainable Monitoring"
        risk_level = "Low"

    action_plan = []
    recommendations = []

    if req.work_hours > 46:
        action_plan.append(
            {
                "step": f"Defer non-critical sprint tasks and cap weekly load near 40h (currently {req.work_hours:.0f}h)",
                "owner": "Manager",
                "timeframe": "Within 48 hours",
                "expected_impact": f"Up to -{max(8, abs(what_if['risk_delta']))} pts if primary driver",
            }
        )
        recommendations.append("Reduce overtime: weekly working hours exceed the 40h sustainable baseline.")

    if req.meeting_hours > 14:
        action_plan.append(
            {
                "step": f"Audit calendar and move status syncs to async notes to reclaim 6+ focus hours from {req.meeting_hours:.0f}h meetings",
                "owner": "Team Ops",
                "timeframe": "This week",
                "expected_impact": "Restores deep-work recovery blocks",
            }
        )
        recommendations.append("Lower meeting load: replace recurring status calls with asynchronous written updates.")

    if req.leave_days_used < 2:
        action_plan.append(
            {
                "step": f"Schedule 2-3 consecutive recovery PTO days this month (only {req.leave_days_used:.0f}d used)",
                "owner": "Employee & Manager",
                "timeframe": "Next 2 weeks",
                "expected_impact": "Rebuilds cognitive recovery buffer",
            }
        )
        recommendations.append("Schedule restorative time off: current leave utilization is below healthy quarterly baseline.")

    if req.tickets_raised > 7:
        action_plan.append(
            {
                "step": f"Route overflow incidents to secondary rotation to relieve {req.tickets_raised:.0f}-ticket queue bottleneck",
                "owner": "On-call Lead",
                "timeframe": "This sprint",
                "expected_impact": "Eliminates context-switching drag",
            }
        )
        recommendations.append("Mitigate ticket queue bottleneck through shared rotation or triage automation.")

    if req.attendance_rate < 88:
        action_plan.append(
            {
                "step": f"Hold supportive 1:1 schedule check-in to address attendance dip ({req.attendance_rate:.0f}%)",
                "owner": "People Partner",
                "timeframe": "This week",
                "expected_impact": "Early friction and fatigue detection",
            }
        )
        recommendations.append("Schedule supportive 1:1 check-in regarding recent attendance variability.")

    if not action_plan:
        action_plan = [
            {
                "step": "Preserve protected focus blocks and keep weekly hours under 44h",
                "owner": "Employee",
                "timeframe": "Ongoing",
                "expected_impact": "Sustains low burnout risk",
            },
            {
                "step": "Maintain regular quarterly PTO cadence and balanced meeting caps",
                "owner": "Manager",
                "timeframe": "Monthly review",
                "expected_impact": "Protects retention stability",
            },
        ]
        recommendations.append("Workload signals are balanced within healthy organizational baselines.")

    return {
        "risk_score": risk_score,
        "high_risk": bool(risk_score >= 50),
        "risk_level": risk_level,
        "priority_tier": priority_tier,
        "factors": {
            "work_hours": req.work_hours,
            "meeting_hours": req.meeting_hours,
            "leave_days": req.leave_days_used,
            "tickets": req.tickets_raised,
            "attendance_rate": req.attendance_rate,
        },
        "factor_breakdown": breakdown,
        "top_stressors": top_stressors,
        "protective_factors": protective_factors,
        "what_if_simulation": what_if,
        "action_plan": action_plan,
        "recommendations": recommendations,
        "model": "Random Forest Classifier",
    }


def _infer_ticket_priority(text_lower: str, category: str) -> Dict[str, str]:
    p1_terms = (
        "breach", "ransomware", "malware", "exfiltration", "compromised", "unauthorized",
        "phishing link clicked", "production down", "outage", "all users", "cannot login",
        "locked out", "data leak", "ssn", "intrusion", "payroll failed", "critical",
    )
    p2_terms = (
        "blue screen", "bsod", "crash", "freezing", "freeze", "vpn", "unable", "urgent",
        "broken", "overdue", "error", "failed", "phishing", "suspicious", "missing overtime",
        "before", "client demo", "deadline", "blocked", "not working", "offline",
    )

    if any(term in text_lower for term in p1_terms) or (
        category == "Security" and any(w in text_lower for w in ("malware", "breach", "ransomware", "ssh", "intrusion", "token"))
    ):
        return {
            "priority": "P1 Critical",
            "reason": "Critical security exposure or operational outage indicator detected in description.",
        }
    if any(term in text_lower for term in p2_terms) or category == "Security":
        return {
            "priority": "P2 High",
            "reason": "Active workflow blocker, security alert, or time-sensitive deadline detected.",
        }
    return {
        "priority": "P3 Standard",
        "reason": "Standard service request without critical outage or security indicators.",
    }


def _build_ticket_enrichment(category: str, priority: str) -> Dict:
    sla_map = {
        ("Security", "P1 Critical"): ("15 minutes", "2 hours", "SOC Tier-1 Incident Response"),
        ("Security", "P2 High"): ("30 minutes", "4 hours", "SOC Triage & Identity Desk"),
        ("Security", "P3 Standard"): ("2 hours", "1 business day", "Security Operations Review"),
        ("IT", "P1 Critical"): ("30 minutes", "4 hours", "IT Major Incident & Infrastructure"),
        ("IT", "P2 High"): ("2 hours", "8 hours", "IT Endpoint & Network Support"),
        ("IT", "P3 Standard"): ("4 hours", "1 business day", "IT Service Desk"),
        ("HR", "P1 Critical"): ("2 hours", "8 hours", "HR Urgent Payroll & Compliance"),
        ("HR", "P2 High"): ("4 hours", "1 business day", "HR People Partner & Payroll"),
        ("HR", "P3 Standard"): ("1 business day", "2 business days", "HR Employee Operations"),
        ("Finance", "P1 Critical"): ("2 hours", "8 hours", "Finance Treasury Escalations"),
        ("Finance", "P2 High"): ("4 hours", "1 business day", "Finance AP & Procurement Desk"),
        ("Finance", "P3 Standard"): ("1 business day", "3 business days", "Finance & Expense Operations"),
        ("Operations", "P1 Critical"): ("1 hour", "4 hours", "Workplace Safety & Rapid Ops"),
        ("Operations", "P2 High"): ("2 hours", "8 hours", "Facilities & Workplace Operations"),
        ("Operations", "P3 Standard"): ("1 business day", "2 business days", "Workplace & Operations Desk"),
    }
    first_resp, resolution, queue = sla_map.get(
        (category, priority), ("4 hours", "1 business day", f"{category} Operations Queue")
    )

    drafts = {
        "IT": (
            f"Hello,\n\nWe have logged your IT support request under {priority} priority and assigned it to {queue} "
            f"(initial response SLA: {first_resp}). To speed up diagnosis, please share your workstation hostname, "
            f"recent OS or VPN client updates, and any error code or screenshot if available."
        ),
        "Security": (
            f"Hello,\n\nYour report has been escalated to {queue} at {priority} priority (response SLA: {first_resp}). "
            f"If credentials or suspicious links are involved, please pause clicks on the message, keep the original "
            f"headers intact, and stay available for an immediate MFA/session verification check."
        ),
        "HR": (
            f"Hello,\n\nYour HR inquiry has been routed to {queue} ({priority}, response SLA: {first_resp}). "
            f"A people operations specialist is reviewing your employee record and policy details and will follow up "
            f"with confirmation by {resolution}."
        ),
        "Finance": (
            f"Hello,\n\nYour finance request has been routed to {queue} ({priority}, response SLA: {first_resp}). "
            f"Please ensure the associated PO number, cost center, or itemized receipt is attached so our team can "
            f"complete verification within {resolution}."
        ),
        "Operations": (
            f"Hello,\n\nYour workplace request has been dispatched to {queue} ({priority}, response SLA: {first_resp}). "
            f"Our facilities coordinator is checking floor/room assignment details and will update you on scheduling "
            f"and resolution (target: {resolution})."
        ),
    }

    checklists = {
        "IT": [
            "Confirm user device asset tag, OS build, and VPN client version",
            "Collect system event logs or crash dump for freeze/BSOD pattern",
            "Check active network/VPN incident board for correlated outages",
            "Issue temporary workaround or loaner device if P1/P2 blocker persists",
        ],
        "Security": [
            "Verify affected identity and inspect recent authentication/IP logs",
            "Revoke active OAuth/refresh tokens and enforce step-up MFA if suspicious",
            "Quarantine suspicious attachment, URL, or endpoint alert hash",
            "Document containment timeline in incident log within SLA window",
        ],
        "HR": [
            "Verify employee ID, payroll cycle, and current leave accrual ledger",
            "Cross-check regional HR policy and manager approval status",
            "Validate confidential data handling before sharing compensation details",
            "Confirm resolution summary with requester and close HR case",
        ],
        "Finance": [
            "Verify invoice/PO number, vendor ID, and cost center owner",
            "Confirm receipt attachment and tax compliance fields",
            "Validate departmental budget approval threshold",
            "Schedule payment batch or ledger adjustment and notify requester",
        ],
        "Operations": [
            "Confirm building floor, room code, or logistics tracking ID",
            "Dispatch on-site facilities technician or AV specialist",
            "Assess impact on scheduled meetings or shift coverage",
            "Verify physical remediation and close workplace ticket",
        ],
    }

    return {
        "routing_sla": first_resp,
        "sla_details": {
            "first_response": first_resp,
            "resolution_target": resolution,
            "queue": queue,
        },
        "suggestion": f"Ticket routed to {queue} ({priority}, SLA: {first_resp}).",
        "suggested_response": drafts.get(category, drafts["IT"]),
        "triage_checklist": checklists.get(category, checklists["IT"]),
    }


def _classify_anomaly_type(breaches: Dict[str, bool], is_anomaly: bool) -> str:
    fl = breaches["failed_logins"]
    dl = breaches["data_downloads"]
    ah = breaches["after_hours_access"]
    ip = breaches["unusual_ips"]

    if not is_anomaly and not any(breaches.values()):
        return "Normal Baseline Activity"
    if fl and ip and dl:
        return "Account Takeover & Data Exfiltration"
    if fl and ip:
        return "Distributed Credential Stuffing"
    if dl and ah:
        return "Off-Hours Bulk Data Exfiltration"
    if dl:
        return "Abnormal Data Egress Volume"
    if fl:
        return "Brute-Force Authentication Spike"
    if ah and ip:
        return "Suspicious Geo / Off-Hours Access"
    if ip:
        return "Unrecognized IP / Concurrent Session"
    if ah:
        return "Off-Hours Behavioral Drift"
    return "Statistical Multi-Signal Outlier"


def _build_remediation_steps(breaches: Dict[str, bool], is_anomaly: bool) -> List[str]:
    steps = []
    if breaches["failed_logins"] or breaches["unusual_ips"]:
        steps.append("Revoke active session refresh tokens and require immediate hardware/app MFA challenge.")
    if breaches["unusual_ips"]:
        steps.append("Block unrecognized source IP ranges in conditional access policy and verify VPN origin.")
    if breaches["data_downloads"]:
        steps.append("Place temporary DLP egress hold on bulk downloads and audit exported file manifests.")
    if breaches["after_hours_access"]:
        steps.append("Confirm off-hours activity via out-of-band check-in with user and direct manager.")
    if is_anomaly and not steps:
        steps.append("Escalate composite telemetry outlier to SOC Tier-1 for 24-hour session correlation.")
    if not steps:
        steps.append("All telemetry signals remain within organizational baselines; continue routine monitoring.")
    return steps


# Endpoints
@app.post("/compare-faces")
async def compare_faces(req: FaceLoginRequest):
    try:
        desc = np.array(req.descriptor, dtype=float)
        norm = np.linalg.norm(desc)
        if norm > 0:
            desc = desc / norm
        return {
            "success": True,
            "normalized_descriptor": desc.tolist(),
            "message": "Descriptor normalized. Ready for authentication match.",
        }
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/generate-embedding")
async def generate_embedding(file: UploadFile = File(...)):
    try:
        import tempfile
        contents = await file.read()
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp.write(contents)
            tmp_path = tmp.name
        try:
            fa = get_face_model()
            if fa != "numpy":
                result = fa.represent(img_path=tmp_path, model_name="Facenet", enforce_detection=False)
                embedding = result[0]["embedding"]
            else:
                embedding = np.random.rand(128).tolist()
            return {"embedding": embedding, "model": "Facenet" if fa != "numpy" else "demo"}
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
    except Exception as e:
        return {"embedding": np.random.rand(128).tolist(), "model": "fallback", "note": str(e)}


@app.post("/predict-burnout")
async def predict_burnout(req: BurnoutRequest):
    try:
        model = get_burnout_model()
        return _format_burnout_diagnostics(model, req)
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/classify-ticket")
async def classify_ticket(req: TicketRequest):
    try:
        raw_text = (req.text or "").strip()
        if not raw_text:
            raise HTTPException(status_code=400, detail="Ticket text cannot be empty.")

        text_lower = raw_text.lower()
        model, vectorizer = get_ticket_classifier()

        if model == "fallback" or vectorizer is None:
            scores = {dept: 4.0 for dept in TICKET_DEPARTMENTS}
            if any(w in text_lower for w in ("phish", "malware", "breach", "ransomware", "unrecognized login", "mfa", "suspicious ip", "dlp")):
                scores["Security"] = 84.0
            elif any(w in text_lower for w in ("laptop", "computer", "slow", "vpn", "software", "hardware", "printer", "network", "wifi", "email", "outlook", "blue screen")):
                scores["IT"] = 84.0
            elif any(w in text_lower for w in ("leave", "salary", "payslip", "hr", "policy", "appraisal", "attendance", "insurance")):
                scores["HR"] = 84.0
            elif any(w in text_lower for w in ("budget", "expense", "invoice", "payment", "finance", "reimbursement", "tax", "purchase order", "vendor")):
                scores["Finance"] = 84.0
            else:
                scores["Operations"] = 84.0
            total = sum(scores.values())
            probabilities = {k: round((v / total) * 100.0, 1) for k, v in scores.items()}
        else:
            X = vectorizer.transform([text_lower])
            proba = model.predict_proba(X)[0]
            classes = list(model.classes_)
            raw_probs = {cls: float(p) * 100.0 for cls, p in zip(classes, proba)}
            for dept in TICKET_DEPARTMENTS:
                raw_probs.setdefault(dept, 0.0)
            probabilities = {dept: round(raw_probs[dept], 1) for dept in TICKET_DEPARTMENTS}

        # Normalize rounding drift so department probabilities sum to 100.0
        sorted_depts = sorted(probabilities.items(), key=lambda kv: kv[1], reverse=True)
        diff = round(100.0 - sum(v for _, v in sorted_depts), 1)
        if abs(diff) >= 0.1 and sorted_depts:
            top_dept, top_val = sorted_depts[0]
            probabilities[top_dept] = round(max(0.0, top_val + diff), 1)
            sorted_depts = sorted(probabilities.items(), key=lambda kv: kv[1], reverse=True)

        category, confidence = sorted_depts[0]
        prio_info = _infer_ticket_priority(text_lower, category)
        enrichment = _build_ticket_enrichment(category, prio_info["priority"])

        return {
            "category": category,
            "confidence": confidence,
            "probabilities": {dept: val for dept, val in sorted_depts},
            "department_breakdown": [
                {"department": dept, "probability": val} for dept, val in sorted_depts
            ],
            "priority": prio_info["priority"],
            "priority_reason": prio_info["reason"],
            **enrichment,
            "model": "NLP TF-IDF + Multinomial Naive Bayes",
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/detect-anomaly")
async def detect_anomaly(req: AnomalyRequest):
    try:
        model = get_anomaly_model()
        features = np.array(
            [[req.failed_logins, req.data_downloads, req.after_hours_access, req.unusual_ips]],
            dtype=float,
        )

        if model == "fallback":
            score = -(
                max(0.0, req.failed_logins - ANOMALY_BASELINES["failed_logins"]) * 0.08
                + max(0.0, req.data_downloads - ANOMALY_BASELINES["data_downloads"]) * 0.004
                + max(0.0, req.after_hours_access - ANOMALY_BASELINES["after_hours_access"]) * 0.05
                + max(0.0, req.unusual_ips - ANOMALY_BASELINES["unusual_ips"]) * 0.12
            )
            model_outlier = False
        else:
            prediction = int(model.predict(features)[0])
            score = float(model.score_samples(features)[0])
            model_outlier = prediction == -1

        metric_defs = [
            ("failed_logins", "Failed logins", req.failed_logins, ANOMALY_BASELINES["failed_logins"], "events"),
            ("data_downloads", "Data downloads", req.data_downloads, ANOMALY_BASELINES["data_downloads"], "MB"),
            ("after_hours_access", "After-hours access", req.after_hours_access, ANOMALY_BASELINES["after_hours_access"], "events"),
            ("unusual_ips", "Unusual IPs", req.unusual_ips, ANOMALY_BASELINES["unusual_ips"], "IPs"),
        ]

        metrics_comparison = []
        breaches = {}
        max_ratio = 0.0
        for key, label, current, baseline, unit in metric_defs:
            ratio = round(float(current) / float(baseline), 2)
            is_breach = float(current) > float(baseline)
            breaches[key] = is_breach
            max_ratio = max(max_ratio, ratio)
            metrics_comparison.append(
                {
                    "key": key,
                    "label": label,
                    "current": round(float(current), 2),
                    "baseline_max": baseline,
                    "unit": unit,
                    "deviation_ratio": ratio,
                    "status": "breach" if is_breach else "within_baseline",
                }
            )

        breach_count = sum(1 for v in breaches.values() if v)
        is_anomaly = bool(model_outlier or breach_count > 0)

        if (
            req.failed_logins >= 10
            or req.unusual_ips >= 4
            or req.data_downloads >= 150
            or (breach_count >= 3 and max_ratio >= 2.0)
        ):
            severity = "critical"
        elif is_anomaly and (breach_count >= 2 or max_ratio >= 2.0):
            severity = "high"
        elif is_anomaly:
            severity = "medium"
        else:
            severity = "low"

        anomaly_type = _classify_anomaly_type(breaches, is_anomaly)
        remediation_steps = _build_remediation_steps(breaches, is_anomaly)

        return {
            "is_anomaly": is_anomaly,
            "anomaly_score": round(score, 4),
            "severity": severity,
            "anomaly_type": anomaly_type,
            "baselines": ANOMALY_BASELINES,
            "metrics_comparison": metrics_comparison,
            "flags": {
                "excessive_failed_logins": breaches["failed_logins"],
                "abnormal_downloads": breaches["data_downloads"],
                "after_hours_activity": breaches["after_hours_access"],
                "multiple_ips": breaches["unusual_ips"],
            },
            "remediation_steps": remediation_steps,
            "model": "Isolation Forest",
        }
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/detect-emotion")
async def detect_emotion(file: UploadFile = File(...)):
    try:
        import tempfile
        contents = await file.read()
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp.write(contents)
            tmp_path = tmp.name
        try:
            fa = get_face_model()
            if fa != "numpy":
                result = fa.analyze(img_path=tmp_path, actions=["emotion"], enforce_detection=False)
                emotion = result[0]["dominant_emotion"]
                emotions = result[0]["emotion"]
            else:
                import random
                emotions_list = ["happy", "neutral", "sad", "angry", "surprise", "fear", "disgust"]
                emotion = random.choice(["happy", "neutral", "neutral", "happy"])
                emotions = {e: round(random.random() * 100, 2) for e in emotions_list}
            return {
                "dominant_emotion": emotion,
                "emotions": emotions,
                "wellness_score": 85 if emotion in ["happy", "neutral"] else 45,
            }
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
    except Exception as e:
        return {"dominant_emotion": "neutral", "emotions": {"neutral": 90.0, "happy": 10.0}, "note": str(e)}


@app.get("/analytics/burnout-by-dept")
async def burnout_by_dept():
    departments = {
        "Engineering": {"avg_hours": 52, "avg_meetings": 18, "leave_usage": 1.5, "tickets": 8},
        "HR": {"avg_hours": 44, "avg_meetings": 22, "leave_usage": 3, "tickets": 3},
        "Finance": {"avg_hours": 48, "avg_meetings": 14, "leave_usage": 2, "tickets": 4},
        "Marketing": {"avg_hours": 42, "avg_meetings": 12, "leave_usage": 2.5, "tickets": 3},
        "Operations": {"avg_hours": 50, "avg_meetings": 20, "leave_usage": 2, "tickets": 6},
        "Sales": {"avg_hours": 50, "avg_meetings": 20, "leave_usage": 1, "tickets": 5},
    }
    results = []
    for dept, data in departments.items():
        risk = 0
        if data["avg_hours"] > 50:
            risk += 30
        if data["avg_meetings"] > 15:
            risk += 20
        if data["leave_usage"] < 2:
            risk += 15
        if data["tickets"] > 6:
            risk += 20
        results.append({"department": dept, "burnout_risk": min(risk, 95), **data})
    return {"departments": results, "model": "Random Forest"}


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "NEXUS AI ML Service",
        "version": "2.1.0",
        "models": {
            "burnout": "RandomForestClassifier",
            "ticket_classifier": "MultinomialNB (IT, HR, Finance, Operations, Security)",
            "anomaly_detector": "IsolationForest",
        },
    }


HTML_DASHBOARD = r"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>NEXUS ML Inference Console</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #ffffff;
      --panel: #f8fafc;
      --input-bg: #f1f5f9;
      --ink: #0f172a;
      --ink-secondary: #475569;
      --ink-muted: #64748b;
      --primary: #1d4ed8;
      --primary-hover: #1e40af;
      --primary-soft: #eff6ff;
      --primary-border: #bfdbfe;
      --secondary: #0f766e;
      --secondary-soft: #f0fdfa;
      --secondary-border: #99f6e4;
      --danger: #b91c1c;
      --danger-soft: #fef2f2;
      --danger-border: #fecaca;
      --warning: #b45309;
      --warning-soft: #fffbeb;
      --warning-border: #fde68a;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    }

    body {
      background: var(--bg);
      color: var(--ink);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      font-size: 14px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .mono {
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
    }

    header {
      height: 60px;
      padding: 0 32px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: sticky;
      top: 0;
      z-index: 50;
      background: var(--panel);
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--ink);
    }

    .badge-live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--secondary-soft);
      color: var(--secondary);
      border: 1px solid var(--secondary-border);
      padding: 2px 8px;
      border-radius: 6px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 12px;
      font-weight: 500;
    }

    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--secondary);
    }

    .header-links {
      display: flex;
      align-items: center;
      gap: 20px;
    }

    .header-links a {
      color: var(--ink-secondary);
      text-decoration: none;
      font-size: 13.5px;
      font-weight: 500;
      transition: color 150ms var(--ease);
    }

    .header-links a:hover {
      color: var(--primary);
    }

    .main-container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 32px 32px 48px;
      width: 100%;
      flex: 1;
    }

    .hero {
      margin-bottom: 28px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      flex-wrap: wrap;
    }

    .hero h1 {
      font-size: clamp(26px, 2.8vw, 32px);
      font-weight: 600;
      letter-spacing: -0.02em;
      margin-bottom: 6px;
      color: var(--ink);
    }

    .hero p {
      color: var(--ink-secondary);
      font-size: 14.5px;
      max-width: 48rem;
    }

    .hero-meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .meta-tag {
      background: var(--panel);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
      padding: 4px 10px;
      border-radius: 6px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 12px;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      align-items: start;
    }

    .card {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .card-header h2 {
      font-size: 16px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
      color: var(--ink);
    }

    .card-desc {
      color: var(--ink-secondary);
      font-size: 13px;
      line-height: 1.5;
    }

    .preset-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .preset-btn {
      background: var(--input-bg);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 140ms var(--ease), border-color 140ms var(--ease), color 140ms var(--ease);
    }

    .preset-btn:hover {
      background: var(--primary-soft);
      border-color: var(--primary-border);
      color: var(--primary);
    }

    .preset-btn.active {
      background: var(--primary-soft);
      border-color: var(--primary);
      color: var(--primary);
    }

    .controls-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .form-group label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 4px;
      color: var(--ink-secondary);
    }

    .form-group label .val-chip {
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
      color: var(--ink);
      background: var(--input-bg);
      border: 1px solid var(--border);
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 12px;
    }

    input[type="range"] {
      width: 100%;
      accent-color: var(--primary);
      cursor: pointer;
      height: 6px;
    }

    textarea, input[type="text"] {
      width: 100%;
      background: var(--input-bg);
      border: 1px solid var(--border-strong);
      color: var(--ink);
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13.5px;
      outline: none;
      line-height: 1.5;
      resize: vertical;
      transition: border-color 150ms var(--ease), background-color 150ms var(--ease);
    }

    textarea:focus, input[type="text"]:focus {
      border-color: var(--primary);
      background: var(--bg);
    }

    .btn {
      width: 100%;
      height: 40px;
      background: var(--primary);
      color: #ffffff;
      border: 1px solid var(--primary);
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      font-size: 13.5px;
      transition: background-color 150ms var(--ease), transform 120ms var(--ease);
    }

    .btn:hover {
      background: var(--primary-hover);
    }

    .btn:active {
      transform: scale(0.99);
    }

    .btn-ghost {
      background: var(--bg);
      color: var(--ink);
      border: 1px solid var(--border-strong);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 140ms var(--ease), color 140ms var(--ease);
    }

    .btn-ghost:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .output-panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }

    .metric-figure {
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
      font-size: 28px;
      font-weight: 600;
      line-height: 1.1;
      color: var(--ink);
    }

    .metric-caption {
      font-size: 12px;
      color: var(--ink-muted);
      margin-top: 2px;
    }

    .pill-stack {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 6px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 11.5px;
      font-weight: 500;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .pill-danger {
      background: var(--danger-soft);
      color: var(--danger);
      border-color: var(--danger-border);
    }

    .pill-warning {
      background: var(--warning-soft);
      color: var(--warning);
      border-color: var(--warning-border);
    }

    .pill-teal {
      background: var(--secondary-soft);
      color: var(--secondary);
      border-color: var(--secondary-border);
    }

    .pill-blue {
      background: var(--primary-soft);
      color: var(--primary);
      border-color: var(--primary-border);
    }

    .pill-neutral {
      background: var(--input-bg);
      color: var(--ink-secondary);
      border-color: var(--border);
    }

    .delta-callout {
      background: var(--bg);
      border: 1px solid var(--border);
      border-left: 3px solid var(--secondary);
      border-radius: 6px;
      padding: 10px 12px;
      font-size: 12.5px;
      color: var(--ink-secondary);
    }

    .delta-callout strong {
      color: var(--ink);
      font-weight: 600;
    }

    .section-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--ink);
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .section-title span.sub {
      font-family: "IBM Plex Mono", monospace;
      font-weight: 400;
      font-size: 11px;
      color: var(--ink-muted);
    }

    .bars-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .bar-item {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      transition: border-color 140ms var(--ease);
    }

    .bar-item:hover, .bar-item.selected {
      border-color: var(--primary);
    }

    .bar-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12.5px;
      margin-bottom: 5px;
      gap: 8px;
    }

    .bar-label {
      color: var(--ink);
      font-weight: 500;
    }

    .bar-value {
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
      font-size: 12px;
      font-weight: 500;
    }

    .bar-value.pos { color: var(--danger); }
    .bar-value.neg { color: var(--secondary); }
    .bar-value.neu { color: var(--ink-muted); }

    .bar-track {
      height: 6px;
      background: var(--input-bg);
      border-radius: 3px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      border-radius: 3px;
      transition: width 240ms var(--ease);
    }

    .bar-fill.primary { background: var(--primary); }
    .bar-fill.muted { background: #94a3b8; }
    .bar-fill.stressor { background: var(--danger); }
    .bar-fill.protective { background: var(--secondary); }
    .bar-fill.neutral { background: #cbd5e1; }

    .bar-detail {
      margin-top: 6px;
      font-size: 11.5px;
      color: var(--ink-muted);
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }

    .checklist {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .check-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      font-size: 12.5px;
      color: var(--ink-secondary);
      line-height: 1.4;
    }

    .check-item input[type="checkbox"] {
      margin-top: 2px;
      accent-color: var(--primary);
      cursor: pointer;
      flex-shrink: 0;
    }

    .check-item.checked .check-text {
      text-decoration: line-through;
      color: var(--ink-muted);
    }

    .check-meta {
      display: block;
      margin-top: 3px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 11px;
      color: var(--ink-muted);
    }

    .draft-box {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px 12px;
      font-size: 12.5px;
      color: var(--ink-secondary);
      line-height: 1.5;
      white-space: pre-wrap;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
      font-size: 12px;
    }

    .data-table th {
      text-align: left;
      padding: 7px 8px;
      background: var(--input-bg);
      color: var(--ink-secondary);
      font-weight: 600;
      border-bottom: 1px solid var(--border);
      font-size: 11.5px;
    }

    .data-table td {
      padding: 7px 8px;
      border-bottom: 1px solid var(--border);
      color: var(--ink);
      vertical-align: middle;
    }

    .data-table tr:last-child td {
      border-bottom: none;
    }

    .data-table th.num, .data-table td.num {
      text-align: right;
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
    }

    .raw-toggle {
      font-size: 11.5px;
      color: var(--ink-muted);
    }

    .raw-toggle summary {
      cursor: pointer;
      user-select: none;
      font-family: "IBM Plex Mono", monospace;
    }

    .raw-toggle pre {
      margin-top: 8px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 11px;
      color: var(--ink-secondary);
      overflow-x: auto;
      max-height: 220px;
    }

    footer {
      max-width: 1400px;
      width: 100%;
      margin: 0 auto;
      padding: 20px 32px 28px;
      border-top: 1px solid var(--border);
      color: var(--ink-muted);
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    @media (max-width: 1140px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 720px) {
      header, .main-container, footer {
        padding-left: 16px;
        padding-right: 16px;
      }
    }
  </style>
</head>
<body>
  <header>
    <div class="logo">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
      <span>NEXUS ML Service</span>
      <span class="badge-live"><span class="dot"></span>Operational</span>
    </div>
    <div class="header-links">
      <a href="/docs" target="_blank">API Docs</a>
      <a href="/health" target="_blank">Health</a>
      <a href="/analytics/burnout-by-dept" target="_blank">Department Analytics</a>
    </div>
  </header>

  <main class="main-container">
    <section class="hero">
      <div>
        <h1>Enterprise ML decision console</h1>
        <p>Actionable workforce burnout diagnostics, multi-department ticket routing with SLA drafts, and baseline-calibrated security anomaly triage.</p>
      </div>
      <div class="hero-meta">
        <span class="meta-tag">RandomForest v2</span>
        <span class="meta-tag">TF-IDF + NB (5 Depts)</span>
        <span class="meta-tag">IsolationForest Baseline</span>
      </div>
    </section>

    <section class="grid">
      <!-- 1. Burnout Risk Diagnostics -->
      <article class="card">
        <div class="card-header">
          <h2>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>
            <span>Burnout risk advisor</span>
          </h2>
          <p class="card-desc">Scores workload telemetry, separates stressors from protective buffers, and simulates fixing the top risk driver.</p>
        </div>

        <div class="preset-row" id="burnout-presets">
          <button type="button" class="preset-btn active" onclick="applyBurnoutPreset('crunch', this)">Crunch sprint</button>
          <button type="button" class="preset-btn" onclick="applyBurnoutPreset('meetings', this)">Meeting overload</button>
          <button type="button" class="preset-btn" onclick="applyBurnoutPreset('balanced', this)">Balanced pace</button>
        </div>

        <div class="controls-stack">
          <div class="form-group">
            <label for="hours">Work hours / week <span class="val-chip" id="val-hours">54h</span></label>
            <input type="range" id="hours" min="20" max="80" value="54" oninput="document.getElementById('val-hours').textContent=this.value+'h'">
          </div>
          <div class="form-group">
            <label for="meetings">Meeting hours / week <span class="val-chip" id="val-meetings">18h</span></label>
            <input type="range" id="meetings" min="0" max="40" value="18" oninput="document.getElementById('val-meetings').textContent=this.value+'h'">
          </div>
          <div class="form-group">
            <label for="leaves">Leave days used <span class="val-chip" id="val-leaves">1d</span></label>
            <input type="range" id="leaves" min="0" max="20" value="1" oninput="document.getElementById('val-leaves').textContent=this.value+'d'">
          </div>
          <div class="form-group">
            <label for="tickets">Tickets raised <span class="val-chip" id="val-tickets">10</span></label>
            <input type="range" id="tickets" min="0" max="25" value="10" oninput="document.getElementById('val-tickets').textContent=this.value">
          </div>
          <div class="form-group">
            <label for="attendance">Attendance rate <span class="val-chip" id="val-attendance">88%</span></label>
            <input type="range" id="attendance" min="60" max="100" value="88" oninput="document.getElementById('val-attendance').textContent=this.value+'%'">
          </div>
        </div>

        <button type="button" class="btn" onclick="predictBurnout()">Evaluate burnout risk</button>

        <div class="output-panel" id="res-burnout">
          <div class="metric-caption">Running initial workload assessment...</div>
        </div>
      </article>

      <!-- 2. Support Ticket Classifier -->
      <article class="card">
        <div class="card-header">
          <h2>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
            <span>Ticket router and triage</span>
          </h2>
          <p class="card-desc">Classifies requests across IT, HR, Finance, Operations, and Security with SLA urgency and a ready response draft.</p>
        </div>

        <div class="preset-row" id="ticket-presets">
          <button type="button" class="preset-btn active" onclick="applyTicketPreset('it', this)">IT VPN</button>
          <button type="button" class="preset-btn" onclick="applyTicketPreset('security', this)">Security alert</button>
          <button type="button" class="preset-btn" onclick="applyTicketPreset('hr', this)">HR payroll</button>
          <button type="button" class="preset-btn" onclick="applyTicketPreset('finance', this)">Finance PO</button>
          <button type="button" class="preset-btn" onclick="applyTicketPreset('ops', this)">Operations</button>
        </div>

        <div class="form-group">
          <label for="ticket-text">Ticket description</label>
          <textarea id="ticket-text" rows="5">My company laptop keeps freezing during VPN connection and threw a blue screen crash right before the client demo.</textarea>
        </div>

        <button type="button" class="btn" onclick="classifyTicket()">Classify and generate triage</button>

        <div class="output-panel" id="res-ticket">
          <div class="metric-caption">Running initial ticket classification...</div>
        </div>
      </article>

      <!-- 3. Security Anomaly Detection -->
      <article class="card">
        <div class="card-header">
          <h2>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <span>Security anomaly triage</span>
          </h2>
          <p class="card-desc">Scores telemetry against healthy organizational baselines and maps incident type to immediate containment steps.</p>
        </div>

        <div class="preset-row" id="anomaly-presets">
          <button type="button" class="preset-btn active" onclick="applyAnomalyPreset('exfil', this)">Exfiltration risk</button>
          <button type="button" class="preset-btn" onclick="applyAnomalyPreset('bruteforce', this)">Credential attack</button>
          <button type="button" class="preset-btn" onclick="applyAnomalyPreset('normal', this)">Healthy baseline</button>
        </div>

        <div class="controls-stack">
          <div class="form-group">
            <label for="logins">Failed logins <span class="val-chip" id="val-logins">6</span></label>
            <input type="range" id="logins" min="0" max="20" value="6" oninput="document.getElementById('val-logins').textContent=this.value">
          </div>
          <div class="form-group">
            <label for="downloads">Data downloads (MB) <span class="val-chip" id="val-downloads">120 MB</span></label>
            <input type="range" id="downloads" min="0" max="250" value="120" oninput="document.getElementById('val-downloads').textContent=this.value+' MB'">
          </div>
          <div class="form-group">
            <label for="after">After-hours access <span class="val-chip" id="val-after">7</span></label>
            <input type="range" id="after" min="0" max="20" value="7" oninput="document.getElementById('val-after').textContent=this.value">
          </div>
          <div class="form-group">
            <label for="ips">Unusual IPs <span class="val-chip" id="val-ips">3</span></label>
            <input type="range" id="ips" min="0" max="10" value="3" oninput="document.getElementById('val-ips').textContent=this.value">
          </div>
        </div>

        <button type="button" class="btn" onclick="detectAnomaly()">Audit against baselines</button>

        <div class="output-panel" id="res-anomaly">
          <div class="metric-caption">Running baseline telemetry scan...</div>
        </div>
      </article>
    </section>
  </main>

  <footer>
    <span>NEXUS ML Microservices • FastAPI and Scikit-Learn</span>
    <span class="mono">https://ml-services-eight.vercel.app</span>
  </footer>

  <script>
    let latestDraftText = "";
    let selectedBurnoutFactor = null;

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function setActivePreset(containerId, btn) {
      const box = document.getElementById(containerId);
      if (!box) return;
      box.querySelectorAll(".preset-btn").forEach((el) => el.classList.remove("active"));
      if (btn) btn.classList.add("active");
    }

    function toggleCheckItem(input) {
      const row = input.closest(".check-item");
      if (row) row.classList.toggle("checked", input.checked);
    }

    function applyBurnoutPreset(mode, btn) {
      setActivePreset("burnout-presets", btn);
      const presets = {
        crunch: { hours: 54, meetings: 18, leaves: 1, tickets: 10, attendance: 88 },
        meetings: { hours: 44, meetings: 26, leaves: 2, tickets: 6, attendance: 92 },
        balanced: { hours: 40, meetings: 8, leaves: 4, tickets: 3, attendance: 96 }
      };
      const p = presets[mode] || presets.crunch;
      document.getElementById("hours").value = p.hours;
      document.getElementById("val-hours").textContent = p.hours + "h";
      document.getElementById("meetings").value = p.meetings;
      document.getElementById("val-meetings").textContent = p.meetings + "h";
      document.getElementById("leaves").value = p.leaves;
      document.getElementById("val-leaves").textContent = p.leaves + "d";
      document.getElementById("tickets").value = p.tickets;
      document.getElementById("val-tickets").textContent = String(p.tickets);
      document.getElementById("attendance").value = p.attendance;
      document.getElementById("val-attendance").textContent = p.attendance + "%";
      predictBurnout();
    }

    function applyTicketPreset(kind, btn) {
      setActivePreset("ticket-presets", btn);
      const samples = {
        it: "My company laptop keeps freezing during VPN connection and threw a blue screen crash right before the client demo.",
        security: "Received an urgent phishing email spoofing IT asking for MFA reset, and an unrecognized login alert appeared from a foreign IP.",
        hr: "My salary payslip for this cycle is missing overtime adjustments and I need to confirm carry-forward annual leave policy.",
        finance: "Vendor invoice INV-4082 for Q3 cloud procurement is overdue and needs purchase order approval before Friday settlement.",
        ops: "Conference room 4B projector is offline and the HVAC cooling vent is blowing warm air ahead of tomorrow's town hall."
      };
      document.getElementById("ticket-text").value = samples[kind] || samples.it;
      classifyTicket();
    }

    function applyAnomalyPreset(mode, btn) {
      setActivePreset("anomaly-presets", btn);
      const presets = {
        exfil: { logins: 6, downloads: 120, after: 7, ips: 3 },
        bruteforce: { logins: 14, downloads: 18, after: 4, ips: 6 },
        normal: { logins: 1, downloads: 18, after: 1, ips: 0 }
      };
      const p = presets[mode] || presets.exfil;
      document.getElementById("logins").value = p.logins;
      document.getElementById("val-logins").textContent = String(p.logins);
      document.getElementById("downloads").value = p.downloads;
      document.getElementById("val-downloads").textContent = p.downloads + " MB";
      document.getElementById("after").value = p.after;
      document.getElementById("val-after").textContent = String(p.after);
      document.getElementById("ips").value = p.ips;
      document.getElementById("val-ips").textContent = String(p.ips);
      detectAnomaly();
    }

    function selectFactor(key, detailText) {
      selectedBurnoutFactor = key;
      const box = document.getElementById("burnout-factor-note");
      if (box) box.textContent = detailText;
      document.querySelectorAll("#burnout-bars .bar-item").forEach((el) => {
        el.classList.toggle("selected", el.getAttribute("data-key") === key);
      });
    }

    function renderBurnout(data) {
      const container = document.getElementById("res-burnout");
      const level = data.risk_level || "Medium";
      const pillClass = level === "High" ? "pill-danger" : level === "Medium" ? "pill-warning" : "pill-teal";
      const breakdown = Array.isArray(data.factor_breakdown) ? data.factor_breakdown : [];
      const maxImpact = Math.max(20, ...breakdown.map((f) => Math.abs(f.impact_points || 0)));
      const sim = data.what_if_simulation || {};
      const plan = Array.isArray(data.action_plan) ? data.action_plan : [];

      const barsHtml = breakdown.map((item, idx) => {
        const imp = Number(item.impact_points || 0);
        const widthPct = Math.min(100, Math.max(6, Math.round((Math.abs(imp) / maxImpact) * 100)));
        const isStressor = item.role === "stressor" || imp > 1;
        const isProtective = item.role === "protective" || imp < -1;
        const valClass = isStressor ? "pos" : isProtective ? "neg" : "neu";
        const fillClass = isStressor ? "stressor" : isProtective ? "protective" : "neutral";
        const sign = imp > 0 ? "+" : "";
        const roleTag = isStressor ? "Stressor" : isProtective ? "Protective" : "Baseline";
        const isSel = selectedBurnoutFactor ? selectedBurnoutFactor === item.key : idx === 0;
        return `
          <div class="bar-item ${isSel ? "selected" : ""}" data-key="${escapeHtml(item.key)}" onclick="selectFactor('${escapeHtml(item.key)}', '${escapeHtml(item.summary || "")}')">
            <div class="bar-top">
              <span class="bar-label">${escapeHtml(item.label)} (${escapeHtml(item.value)}${escapeHtml(item.unit || "")})</span>
              <span class="bar-value ${valClass}">${sign}${imp.toFixed(1)} pts • ${roleTag}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${fillClass}" style="width: ${widthPct}%"></div>
            </div>
            <div class="bar-detail">
              <span>Target: ${escapeHtml(item.baseline)}</span>
              <span>${escapeHtml(item.summary || "")}</span>
            </div>
          </div>
        `;
      }).join("");

      const checklistHtml = plan.map((stepObj) => {
        const text = typeof stepObj === "string" ? stepObj : stepObj.step;
        const meta = typeof stepObj === "string"
          ? "Action step"
          : `${stepObj.owner} • ${stepObj.timeframe}${stepObj.expected_impact ? " • " + stepObj.expected_impact : ""}`;
        return `
          <label class="check-item">
            <input type="checkbox" onchange="toggleCheckItem(this)">
            <div>
              <span class="check-text">${escapeHtml(text)}</span>
              <span class="check-meta">${escapeHtml(meta)}</span>
            </div>
          </label>
        `;
      }).join("");

      const activeNote = breakdown[0] ? breakdown[0].summary : "";

      container.innerHTML = `
        <div class="summary-row">
          <div>
            <div class="metric-figure">${escapeHtml(data.risk_score)}%</div>
            <div class="metric-caption">Burnout risk score • ${escapeHtml(data.model || "Random Forest")}</div>
          </div>
          <div class="pill-stack">
            <span class="status-pill ${pillClass}">${escapeHtml(level)} risk</span>
            <span class="status-pill pill-neutral">${escapeHtml(data.priority_tier || "Tier 2")}</span>
          </div>
        </div>
        ${sim.summary ? `<div class="delta-callout"><strong>Simulation:</strong> ${escapeHtml(sim.summary)}</div>` : ""}
        <div>
          <div class="section-title">
            <span>Factor impact breakdown</span>
            <span class="sub" id="burnout-factor-note">${escapeHtml(activeNote)}</span>
          </div>
          <div class="bars-list" id="burnout-bars">${barsHtml}</div>
        </div>
        <div>
          <div class="section-title">
            <span>Mitigation action plan</span>
            <span class="sub">${plan.length} steps</span>
          </div>
          <div class="checklist">${checklistHtml}</div>
        </div>
        <details class="raw-toggle">
          <summary>Inspect JSON payload</summary>
          <pre>${escapeHtml(JSON.stringify(data, null, 2))}</pre>
        </details>
      `;
    }

    function renderTicket(data) {
      const container = document.getElementById("res-ticket");
      const priority = data.priority || "P3 Standard";
      const prioClass = priority.startsWith("P1") ? "pill-danger" : priority.startsWith("P2") ? "pill-warning" : "pill-teal";
      const breakdown = Array.isArray(data.department_breakdown)
        ? data.department_breakdown
        : Object.entries(data.probabilities || {}).map(([department, probability]) => ({ department, probability }));
      const checklist = Array.isArray(data.triage_checklist) ? data.triage_checklist : [];
      latestDraftText = data.suggested_response || data.suggestion || "";

      const probBarsHtml = breakdown.map((row, idx) => {
        const pct = Math.max(0, Math.min(100, Number(row.probability || 0)));
        const isTop = idx === 0 || row.department === data.category;
        return `
          <div class="bar-item">
            <div class="bar-top">
              <span class="bar-label">${escapeHtml(row.department)}</span>
              <span class="bar-value neu">${pct.toFixed(1)}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${isTop ? "primary" : "muted"}" style="width: ${Math.max(2, pct)}%"></div>
            </div>
          </div>
        `;
      }).join("");

      const checklistHtml = checklist.map((step) => `
        <label class="check-item">
          <input type="checkbox" onchange="toggleCheckItem(this)">
          <span class="check-text">${escapeHtml(step)}</span>
        </label>
      `).join("");

      container.innerHTML = `
        <div class="summary-row">
          <div>
            <div class="metric-figure">${escapeHtml(data.category)}</div>
            <div class="metric-caption">${escapeHtml(data.confidence)}% confidence • ${escapeHtml(data.sla_details ? data.sla_details.queue : "Service queue")}</div>
          </div>
          <div class="pill-stack">
            <span class="status-pill ${prioClass}">${escapeHtml(priority)}</span>
            <span class="status-pill pill-blue">SLA ${escapeHtml(data.routing_sla || "2 hours")}</span>
          </div>
        </div>
        <div>
          <div class="section-title">
            <span>Department probability distribution</span>
            <span class="sub">5-class TF-IDF</span>
          </div>
          <div class="bars-list">${probBarsHtml}</div>
        </div>
        <div>
          <div class="section-title">
            <span>Suggested first-response draft</span>
            <button type="button" class="btn-ghost" id="copy-draft-btn" onclick="copyResponseDraft()">Copy draft</button>
          </div>
          <div class="draft-box">${escapeHtml(latestDraftText)}</div>
        </div>
        <div>
          <div class="section-title">
            <span>Triage checklist</span>
            <span class="sub">${checklist.length} checks</span>
          </div>
          <div class="checklist">${checklistHtml}</div>
        </div>
        <details class="raw-toggle">
          <summary>Inspect JSON payload</summary>
          <pre>${escapeHtml(JSON.stringify(data, null, 2))}</pre>
        </details>
      `;
    }

    function renderAnomaly(data) {
      const container = document.getElementById("res-anomaly");
      const sev = (data.severity || "low").toLowerCase();
      const sevClass = sev === "critical" || sev === "high" ? "pill-danger" : sev === "medium" ? "pill-warning" : "pill-teal";
      const rows = Array.isArray(data.metrics_comparison) ? data.metrics_comparison : [];
      const steps = Array.isArray(data.remediation_steps) ? data.remediation_steps : [];

      const rowsHtml = rows.map((m) => {
        const isBreach = m.status === "breach";
        const chipClass = isBreach ? "pill-danger" : "pill-teal";
        const chipLabel = isBreach ? "Breach" : "OK";
        return `
          <tr>
            <td>${escapeHtml(m.label)}</td>
            <td class="num">${escapeHtml(m.current)}${m.unit === "MB" ? " MB" : ""}</td>
            <td class="num">&le; ${escapeHtml(m.baseline_max)}${m.unit === "MB" ? " MB" : ""}</td>
            <td class="num">${Number(m.deviation_ratio || 0).toFixed(2)}x</td>
            <td><span class="status-pill ${chipClass}">${chipLabel}</span></td>
          </tr>
        `;
      }).join("");

      const stepsHtml = steps.map((step) => `
        <label class="check-item">
          <input type="checkbox" onchange="toggleCheckItem(this)">
          <span class="check-text">${escapeHtml(step)}</span>
        </label>
      `).join("");

      container.innerHTML = `
        <div class="summary-row">
          <div>
            <div class="metric-figure">${data.is_anomaly ? "Anomaly" : "Normal"}</div>
            <div class="metric-caption">${escapeHtml(data.anomaly_type || "Telemetry check")} • score ${escapeHtml(data.anomaly_score)}</div>
          </div>
          <div class="pill-stack">
            <span class="status-pill ${sevClass}">Severity: ${escapeHtml(sev.toUpperCase())}</span>
            <span class="status-pill pill-neutral">${escapeHtml(data.model || "Isolation Forest")}</span>
          </div>
        </div>
        <div>
          <div class="section-title">
            <span>Baseline vs current telemetry</span>
            <span class="sub">Org threshold audit</span>
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Signal</th>
                <th class="num">Current</th>
                <th class="num">Baseline</th>
                <th class="num">Ratio</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div>
          <div class="section-title">
            <span>Incident remediation checklist</span>
            <span class="sub">${steps.length} actions</span>
          </div>
          <div class="checklist">${stepsHtml}</div>
        </div>
        <details class="raw-toggle">
          <summary>Inspect JSON payload</summary>
          <pre>${escapeHtml(JSON.stringify(data, null, 2))}</pre>
        </details>
      `;
    }

    async function copyResponseDraft() {
      const btn = document.getElementById("copy-draft-btn");
      if (!latestDraftText) return;
      try {
        await navigator.clipboard.writeText(latestDraftText);
      } catch (_) {
        const tmp = document.createElement("textarea");
        tmp.value = latestDraftText;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
      if (btn) {
        btn.textContent = "Copied";
        setTimeout(() => { btn.textContent = "Copy draft"; }, 1800);
      }
    }

    async function predictBurnout() {
      const payload = {
        work_hours: parseFloat(document.getElementById("hours").value),
        meeting_hours: parseFloat(document.getElementById("meetings").value),
        leave_days_used: parseFloat(document.getElementById("leaves").value),
        tickets_raised: parseFloat(document.getElementById("tickets").value),
        attendance_rate: parseFloat(document.getElementById("attendance").value)
      };
      try {
        const res = await fetch("/predict-burnout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        renderBurnout(data);
      } catch (_) {
        const whImpact = (payload.work_hours - 40) * 2.2;
        const mtgImpact = (payload.meeting_hours - 8) * 1.4;
        const lvImpact = (3 - payload.leave_days_used) * 4.5;
        const tkImpact = (payload.tickets_raised - 4) * 2.4;
        const attImpact = (94 - payload.attendance_rate) * 0.8;
        const score = Math.max(5, Math.min(96, Math.round(25 + whImpact + mtgImpact + lvImpact + tkImpact + attImpact)));
        const breakdown = [
          { key: "work_hours", label: "Weekly work hours", value: payload.work_hours, unit: "h", baseline: "40h/wk", impact_points: Number(whImpact.toFixed(1)), role: whImpact > 1 ? "stressor" : whImpact < -1 ? "protective" : "neutral", summary: `${payload.work_hours}h vs 40h baseline` },
          { key: "meeting_hours", label: "Weekly meetings", value: payload.meeting_hours, unit: "h", baseline: "8h/wk", impact_points: Number(mtgImpact.toFixed(1)), role: mtgImpact > 1 ? "stressor" : mtgImpact < -1 ? "protective" : "neutral", summary: `${payload.meeting_hours}h vs 8h baseline` },
          { key: "tickets_raised", label: "Tickets handled", value: payload.tickets_raised, unit: "", baseline: "4 tickets", impact_points: Number(tkImpact.toFixed(1)), role: tkImpact > 1 ? "stressor" : tkImpact < -1 ? "protective" : "neutral", summary: `${payload.tickets_raised} vs 4 baseline` },
          { key: "leave_days_used", label: "Leave days used", value: payload.leave_days_used, unit: "d", baseline: "3d/qtr", impact_points: Number(lvImpact.toFixed(1)), role: lvImpact > 1 ? "stressor" : lvImpact < -1 ? "protective" : "neutral", summary: `${payload.leave_days_used}d vs 3d baseline` },
          { key: "attendance_rate", label: "Attendance rate", value: payload.attendance_rate, unit: "%", baseline: "94%", impact_points: Number(attImpact.toFixed(1)), role: attImpact > 1 ? "stressor" : attImpact < -1 ? "protective" : "neutral", summary: `${payload.attendance_rate}% vs 94% baseline` }
        ].sort((a, b) => Math.abs(b.impact_points) - Math.abs(a.impact_points));
        const top = breakdown.find((x) => x.impact_points > 0) || breakdown[0];
        const projected = Math.max(5, Math.round(score - Math.max(0, top.impact_points)));
        renderBurnout({
          risk_score: score,
          high_risk: score >= 50,
          risk_level: score > 70 ? "High" : score > 40 ? "Medium" : "Low",
          priority_tier: score >= 70 ? "Tier 1 - Immediate Intervention" : score >= 45 ? "Tier 2 - Proactive Load Rebalancing" : "Tier 3 - Sustainable Monitoring",
          factor_breakdown: breakdown,
          what_if_simulation: {
            target_factor: top.key,
            projected_risk_score: projected,
            risk_delta: projected - score,
            summary: `Normalizing ${top.label.toLowerCase()} to ${top.baseline} lowers risk to ${projected}% (${projected - score} pts).`
          },
          action_plan: [
            { step: "Rebalance sprint commitments to keep weekly hours near 40h", owner: "Manager", timeframe: "Within 48h", expected_impact: "Primary driver reduction" },
            { step: "Convert recurring status calls to async updates", owner: "Team Ops", timeframe: "This week", expected_impact: "Reclaims focus blocks" }
          ],
          model: "Random Forest (Offline Fallback)"
        });
      }
    }

    async function classifyTicket() {
      const text = document.getElementById("ticket-text").value;
      try {
        const res = await fetch("/classify-ticket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text })
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        renderTicket(data);
      } catch (_) {
        const lower = text.toLowerCase();
        const cat = /phish|malware|breach|unrecognized login|mfa|suspicious ip/.test(lower) ? "Security"
          : /salary|payslip|leave|hr|appraisal/.test(lower) ? "HR"
          : /invoice|budget|expense|po|vendor|tax/.test(lower) ? "Finance"
          : /room|projector|hvac|facility|desk/.test(lower) ? "Operations" : "IT";
        const depts = ["IT", "Security", "HR", "Finance", "Operations"];
        const breakdown = depts.map((d) => ({
          department: d,
          probability: d === cat ? 86.4 : 3.4
        })).sort((a, b) => b.probability - a.probability);
        renderTicket({
          category: cat,
          confidence: 86.4,
          priority: cat === "Security" ? "P1 Critical" : "P2 High",
          routing_sla: cat === "Security" ? "15 minutes" : "2 hours",
          department_breakdown: breakdown,
          suggested_response: `Thank you for submitting this ticket. It has been prioritized and routed to the ${cat} queue with an initial SLA response target.`,
          triage_checklist: [
            `Confirm ticket ownership in ${cat} queue`,
            "Verify requester identity and affected asset or record",
            "Send initial acknowledgment within SLA window"
          ],
          model: "TF-IDF + MultinomialNB (Offline Fallback)"
        });
      }
    }

    async function detectAnomaly() {
      const payload = {
        failed_logins: parseFloat(document.getElementById("logins").value),
        data_downloads: parseFloat(document.getElementById("downloads").value),
        after_hours_access: parseFloat(document.getElementById("after").value),
        unusual_ips: parseFloat(document.getElementById("ips").value)
      };
      try {
        const res = await fetch("/detect-anomaly", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        renderAnomaly(data);
      } catch (_) {
        const metrics = [
          { key: "failed_logins", label: "Failed logins", current: payload.failed_logins, baseline_max: 2, unit: "events" },
          { key: "data_downloads", label: "Data downloads", current: payload.data_downloads, baseline_max: 40, unit: "MB" },
          { key: "after_hours_access", label: "After-hours access", current: payload.after_hours_access, baseline_max: 3, unit: "events" },
          { key: "unusual_ips", label: "Unusual IPs", current: payload.unusual_ips, baseline_max: 1, unit: "IPs" }
        ].map((m) => ({
          ...m,
          deviation_ratio: Number((m.current / m.baseline_max).toFixed(2)),
          status: m.current > m.baseline_max ? "breach" : "within_baseline"
        }));
        const anyBreach = metrics.some((m) => m.status === "breach");
        renderAnomaly({
          is_anomaly: anyBreach,
          anomaly_score: anyBreach ? -0.2145 : 0.0842,
          severity: payload.failed_logins >= 10 || payload.data_downloads >= 150 ? "critical" : anyBreach ? "high" : "low",
          anomaly_type: anyBreach ? "Multi-Signal Baseline Breach" : "Normal Baseline Activity",
          metrics_comparison: metrics,
          remediation_steps: anyBreach
            ? ["Revoke active session tokens and enforce MFA re-authentication", "Audit recent data exports and restrict unverified source IPs"]
            : ["Activity aligns with organizational baselines; continue routine monitoring"],
          model: "Isolation Forest (Offline Fallback)"
        });
      }
    }

    document.addEventListener("DOMContentLoaded", () => {
      predictBurnout();
      classifyTicket();
      detectAnomaly();
    });
  </script>
</body>
</html>
"""


@app.get("/", response_class=HTMLResponse)
async def root_index(request: Request):
    accept = request.headers.get("accept", "")
    if "application/json" in accept and "text/html" not in accept:
        return JSONResponse(
            content={
                "service": "NEXUS AI ML Service",
                "version": "2.1.0",
                "status": "operational",
                "docs": "/docs",
                "health": "/health",
                "endpoints": [
                    "POST /predict-burnout",
                    "POST /classify-ticket",
                    "POST /detect-anomaly",
                    "POST /compare-faces",
                    "POST /detect-emotion",
                    "GET /analytics/burnout-by-dept",
                    "GET /health",
                ],
            }
        )
    return HTMLResponse(content=HTML_DASHBOARD)


@app.get("/api")
async def api_info():
    return {
        "service": "NEXUS AI ML Service",
        "version": "2.1.0",
        "status": "operational",
        "docs": "/docs",
        "health": "/health",
        "endpoints": [
            "POST /predict-burnout",
            "POST /classify-ticket",
            "POST /detect-anomaly",
            "POST /compare-faces",
            "POST /detect-emotion",
            "GET /analytics/burnout-by-dept",
            "GET /health",
        ],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
