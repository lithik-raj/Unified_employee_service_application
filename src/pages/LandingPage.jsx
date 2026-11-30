import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Cpu, Users, BarChart3, Mic, Eye, ArrowRight } from 'lucide-react';

const features = [
  { icon: <Shield size={18} strokeWidth={1.5}/>, title: 'Biometric verification', desc: 'Face recognition and WebAuthn fingerprint authentication for workplace sign-in' },
  { icon: <Cpu size={18} strokeWidth={1.5}/>, title: 'Service desk copilot', desc: 'Natural language workplace assistant to open IT tickets, leave requests, and queries' },
  { icon: <Eye size={18} strokeWidth={1.5}/>, title: 'Wellness telemetry', desc: 'Optional camera affect inference for workplace stress and fatigue check-ins' },
  { icon: <BarChart3 size={18} strokeWidth={1.5}/>, title: 'Integrated ML Services', desc: 'Built-in burnout advisor with what-if simulation, 5-class ticket router, and security anomaly detector' },
  { icon: <Users size={18} strokeWidth={1.5}/>, title: 'Employee directory', desc: 'Searchable organization roster indexed by department, role, and active skills' },
  { icon: <Mic size={18} strokeWidth={1.5}/>, title: 'Voice navigation', desc: 'Hands-free route switching and assistant prompts over the Web Speech API' },
];

export default function LandingPage() {
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'arctic');
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa', color: '#171717', fontFamily: "'Inter', system-ui, sans-serif" }}>
      <header style={{
        height: 60, borderBottom: '1px solid rgba(23,23,23,0.08)', background: '#ffffff',
        padding: '0 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 7, background: '#171717', color: '#fafafa',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 500, fontSize: 13,
          }}>N</div>
          <span style={{ fontSize: 16, fontWeight: 500, letterSpacing: '-0.01em' }}>Nexus Workplace</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button onClick={() => navigate('/login')} style={{
            background: 'none', border: 'none', color: '#525252', fontSize: 14, fontWeight: 500, cursor: 'pointer',
          }}>Sign in</button>
          <button onClick={() => navigate('/signup')} style={{
            height: 36, padding: '0 16px', borderRadius: 8, background: '#171717', color: '#ffffff',
            border: 'none', fontSize: 14, fontWeight: 500, cursor: 'pointer',
          }}>Open workspace</button>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: '0 auto', padding: '56px 32px 72px' }}>
        <section style={{
          display: 'grid', gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 0.95fr)',
          gap: 48, alignItems: 'center', paddingBottom: 56, borderBottom: '1px solid rgba(23,23,23,0.08)',
        }}>
          <div>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#2563eb', marginBottom: 12,
            }}>Enterprise HR, IT Helpdesk &amp; Biometric Operations</div>
            <h1 style={{
              fontSize: 'clamp(36px, 4.2vw, 52px)', fontWeight: 500, lineHeight: 1.06,
              letterSpacing: '-0.025em', color: '#171717', marginBottom: 16,
            }}>Unified employee service desk and ML operations</h1>
            <p style={{ fontSize: 16, lineHeight: 1.6, color: '#525252', maxWidth: 520, marginBottom: 28 }}>
              Manage leave approvals, IT service tickets, directory lookups, biometric login, and workforce risk scoring from one workplace portal.
            </p>
            <div style={{ display: 'flex', gap: 12, marginBottom: 28, flexWrap: 'wrap' }}>
              <button onClick={() => navigate('/signup')} style={{
                height: 44, padding: '0 20px', borderRadius: 8, background: '#171717', color: '#ffffff',
                border: 'none', fontSize: 14, fontWeight: 500, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8,
              }}>
                <span>Create employee account</span>
                <ArrowRight size={15} strokeWidth={1.5} />
              </button>
              <button onClick={() => navigate('/login')} style={{
                height: 44, padding: '0 20px', borderRadius: 8, background: '#ffffff', color: '#171717',
                border: '1px solid rgba(23,23,23,0.16)', fontSize: 14, fontWeight: 500, cursor: 'pointer',
              }}>Sign in with demo credentials</button>
            </div>

            <div style={{
              padding: '14px 16px', background: '#ffffff', border: '1px solid rgba(23,23,23,0.08)',
              borderRadius: 10, fontFamily: "'JetBrains Mono', monospace", fontSize: 12.5, color: '#525252',
            }}>
              <div style={{ marginBottom: 6, color: '#737373' }}>Quick-Fill demo accounts (on Sign In)</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' }}>
                <div>Employee: john@nexus.ai</div>
                <div>Pass: Pass@123</div>
                <div>HR Manager: priya@nexus.ai</div>
                <div>Pass: Pass@123</div>
                <div>IT Admin: admin@nexus.ai</div>
                <div>Pass: Admin@123</div>
              </div>
            </div>
          </div>

          <div style={{
            background: '#ffffff', border: '1px solid rgba(23,23,23,0.10)', borderRadius: 14,
            padding: 24, boxShadow: '0 4px 16px rgba(0,0,0,0.05)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottom: '1px solid rgba(23,23,23,0.08)', marginBottom: 16 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>Live module telemetry</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#16a34a' }}>Operational</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                { label: 'Face auth latency', val: '0.78 s', note: '128-D cosine match' },
                { label: 'Recognition match', val: '99.7%', note: 'Euclidean threshold 0.45' },
                { label: 'Security checks', val: '5 stages', note: 'JWT + WebAuthn + Face' },
                { label: 'Inference engine', val: 'Built-in ML', note: 'Burnout, triage & anomaly' },
              ].map((m, idx) => (
                <div key={idx} style={{ background: '#f4f4f5', borderRadius: 10, padding: '14px 16px', border: '1px solid rgba(23,23,23,0.06)' }}>
                  <div style={{ fontSize: 12, color: '#737373', marginBottom: 4 }}>{m.label}</div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 22, fontWeight: 500, color: '#171717', fontVariantNumeric: 'tabular-nums' }}>{m.val}</div>
                  <div style={{ fontSize: 11.5, color: '#525252', marginTop: 4 }}>{m.note}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section style={{ paddingTop: 44 }}>
          <h2 style={{ fontSize: 22, fontWeight: 500, letterSpacing: '-0.015em', marginBottom: 20 }}>Workplace modules</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
            {features.map((f, i) => (
              <div key={i} style={{
                background: '#ffffff', border: '1px solid rgba(23,23,23,0.08)', borderRadius: 12, padding: 20,
              }}>
                <div style={{ color: '#2563eb', marginBottom: 12 }}>{f.icon}</div>
                <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 6, color: '#171717' }}>{f.title}</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#525252' }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer style={{
        borderTop: '1px solid rgba(23,23,23,0.08)', padding: '20px 32px', maxWidth: 1180, margin: '0 auto',
        fontSize: 13, color: '#737373', display: 'flex', justifyContent: 'space-between',
      }}>
        <span>Unified Employee Service Application • Lithik Raj</span>
        <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>React + Node.js + Python ML</span>
      </footer>
    </div>
  );
}
