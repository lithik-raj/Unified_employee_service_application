import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleLogin } from '@react-oauth/google';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader,
  Camera,
  Fingerprint,
  Globe,
  KeyRound,
  UserCheck,
  Shield,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../context/authStore';
import FaceScanner from '../components/biometric/FaceScanner';
import FingerprintAuth from '../components/biometric/FingerprintAuth';
import { QUICK_FILL_ACCOUNTS } from '../services/demoAuth';
import toast from 'react-hot-toast';

const METHODS = [
  { id: 'password', label: 'Password', Icon: KeyRound },
  { id: 'face', label: 'Face ID', Icon: Camera },
  { id: 'fingerprint', label: 'Fingerprint', Icon: Fingerprint },
  { id: 'google', label: 'Google', Icon: Globe },
];

const ROLE_ICONS = {
  employee: UserCheck,
  hr: Users,
  admin: Shield,
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, faceLogin, googleLogin, loading } = useAuthStore();
  const [method, setMethod] = useState('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [selectedQuickFill, setSelectedQuickFill] = useState(null);

  const handleQuickFill = (account) => {
    setMethod('password');
    setEmail(account.email);
    setPassword(account.password);
    setSelectedQuickFill(account.id);
    toast.success(`Filled ${account.label} credentials`);
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    const res = await login(email, password);
    if (res.success) navigate('/dashboard');
  };

  const handleFaceDescriptor = async (descriptor) => {
    const res = await faceLogin(descriptor);
    if (res.success) navigate('/dashboard');
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    const res = await googleLogin(credentialResponse.credential);
    if (res.success) navigate('/dashboard');
  };

  const handleFingerprintSuccess = async () => {
    toast.success('Fingerprint verified! Logging in...');
    setTimeout(() => navigate('/dashboard'), 800);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass"
        style={{ width: '100%', maxWidth: 480, padding: '36px 32px', position: 'relative' }}
      >
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'var(--a)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'Inter',
              fontSize: 20,
              fontWeight: 600,
              color: 'var(--bg)',
              margin: '0 auto 12px',
            }}
          >
            N
          </div>
          <div style={{ fontFamily: 'Inter', fontSize: 18, fontWeight: 600, color: 'var(--t)', letterSpacing: '-0.01em' }}>
            NEXUS AI Workplace
          </div>
          <div style={{ fontSize: 13, color: 'var(--t3)', fontFamily: 'Inter', marginTop: 4 }}>
            Authenticate to open your employee service workspace
          </div>
        </div>

        {/* Method selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginBottom: 24, background: 'var(--bg2)', padding: 5, borderRadius: 10, border: '1px solid var(--b)' }}>
          {METHODS.map((m) => {
            const Icon = m.Icon;
            const active = method === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                style={{
                  padding: '8px 4px',
                  borderRadius: 7,
                  border: 'none',
                  cursor: 'pointer',
                  background: active ? 'var(--a)' : 'transparent',
                  color: active ? 'var(--bg)' : 'var(--t2)',
                  fontFamily: 'Inter',
                  fontSize: 11.5,
                  fontWeight: 500,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  transition: 'all 0.15s',
                }}
              >
                <Icon size={15} strokeWidth={1.75} />
                {m.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {/* PASSWORD */}
          {method === 'password' && (
            <motion.form
              key="pw"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              onSubmit={handlePasswordLogin}
            >
              {/* Quick-Fill Demo Credentials */}
              <div
                style={{
                  marginBottom: 18,
                  padding: '12px 14px',
                  background: 'var(--bg2)',
                  border: '1px solid var(--b)',
                  borderRadius: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--t)' }}>
                    Quick-Fill Demo Account
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                    1-click populate
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {QUICK_FILL_ACCOUNTS.map((acc) => {
                    const RoleIcon = ROLE_ICONS[acc.id] || UserCheck;
                    const isSelected = selectedQuickFill === acc.id && email === acc.email;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        data-testid={`quick-fill-${acc.id}`}
                        onClick={() => handleQuickFill(acc)}
                        style={{
                          padding: '8px 6px',
                          borderRadius: 8,
                          border: `1px solid ${isSelected ? 'var(--a2)' : 'var(--bh)'}`,
                          background: isSelected ? 'var(--a)' : 'var(--card)',
                          color: isSelected ? 'var(--bg)' : 'var(--t)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 3,
                          fontSize: 12,
                          fontWeight: 500,
                          transition: 'all 140ms ease',
                        }}
                      >
                        <RoleIcon size={14} strokeWidth={1.75} />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedQuickFill && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 8,
                      borderTop: '1px solid var(--b)',
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      color: 'var(--t3)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>{email}</span>
                    <span>Ready to sign in</span>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: 14 }}>
                <label htmlFor="login-email">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--t3)' }} />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setSelectedQuickFill(null);
                    }}
                    placeholder="you@nexus.ai"
                    required
                    style={{ paddingLeft: 38 }}
                  />
                </div>
              </div>
              <div style={{ marginBottom: 22 }}>
                <label htmlFor="login-password">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--t3)' }} />
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setSelectedQuickFill(null);
                    }}
                    placeholder="••••••••"
                    required
                    style={{ paddingLeft: 38, paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPw(!showPw)}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--t3)', cursor: 'pointer' }}
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '12px', fontSize: 14 }} disabled={loading}>
                {loading ? <Loader size={16} style={{ animation: 'spin 1s linear infinite', display: 'inline' }} /> : 'Sign In →'}
              </button>
            </motion.form>
          )}

          {/* FACE */}
          {method === 'face' && (
            <motion.div key="face" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}>
              <div style={{ marginBottom: 16, fontFamily: 'Inter', fontSize: 13, color: 'var(--t2)', textAlign: 'center', lineHeight: 1.6 }}>
                <span style={{ color: 'var(--a2)', fontWeight: 500 }}>ML face recognition</span> — your face embedding is matched against stored vectors
              </div>
              <FaceScanner mode="login" onDescriptor={handleFaceDescriptor} livenessCheck={true} />
            </motion.div>
          )}

          {/* FINGERPRINT */}
          {method === 'fingerprint' && (
            <motion.div key="fp" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}>
              <FingerprintAuth mode="verify" onSuccess={handleFingerprintSuccess} />
            </motion.div>
          )}

          {/* GOOGLE */}
          {method === 'google' && (
            <motion.div
              key="google"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              style={{ textAlign: 'center', padding: '20px 0' }}
            >
              <div style={{ marginBottom: 20, fontFamily: 'Inter', fontSize: 14, color: 'var(--t2)' }}>
                Sign in with your Google Workspace account
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => toast.error('Google login failed')}
                  theme="outline"
                  shape="pill"
                  size="large"
                  text="signin_with"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div style={{ textAlign: 'center', marginTop: 22, fontSize: 13, color: 'var(--t3)', fontFamily: 'Inter' }}>
          No account?{' '}
          <Link to="/signup" style={{ color: 'var(--a2)', textDecoration: 'none', fontWeight: 600 }}>
            Create one →
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
