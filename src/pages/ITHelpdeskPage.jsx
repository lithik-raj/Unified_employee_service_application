import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Bot, Search, Ticket, Cpu } from 'lucide-react';
import axios from 'axios';
import Sidebar from '../components/layout/Sidebar';
import { getApiBaseUrl } from '../services/apiConfig';
import { classifySupportTicket } from '../services/mlClient';
import toast from 'react-hot-toast';

const API = getApiBaseUrl();
const CATEGORIES = ['IT', 'HR', 'Finance', 'Operations', 'Security', 'General'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const DEMO_TICKETS = [
  { _id: 'TK-001', title: 'Laptop starts very slowly', category: 'IT', priority: 'High', status: 'In Progress', createdAt: '2024-12-10', aiSuggestion: 'Ticket routed to IT Endpoint & Network Support (P2 High, SLA: 2 hours).' },
  { _id: 'TK-002', title: 'VPN keeps disconnecting', category: 'IT', priority: 'Medium', status: 'Open', createdAt: '2024-12-09', aiSuggestion: 'Ticket routed to IT Service Desk (P2 High, SLA: 2 hours).' },
  { _id: 'TK-003', title: 'Cannot access shared drive', category: 'IT', priority: 'High', status: 'Resolved', createdAt: '2024-12-05', aiSuggestion: 'Resolved: Mapped network drive credentials were expired' },
];

export default function ITHelpdeskPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState(DEMO_TICKETS);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ title: '', description: '', category: 'IT', priority: 'Medium' });
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [screenshot, setScreenshot] = useState(null);

  useEffect(() => {
    const draftDesc = searchParams.get('draftDesc');
    const draftCat = searchParams.get('category');
    const draftPrio = searchParams.get('priority');
    if (draftDesc) {
      setShowForm(true);
      setForm((prev) => ({
        ...prev,
        title: draftDesc.slice(0, 72),
        description: draftDesc,
        category: CATEGORIES.includes(draftCat) ? draftCat : prev.category,
        priority: PRIORITIES.includes(draftPrio) ? draftPrio : prev.priority,
      }));
      getAISuggestion(draftDesc);
    }
  }, [searchParams]);

  const getAISuggestion = async (text) => {
    const clean = String(text || '').trim();
    if (clean.length < 10) return;
    setLoadingAI(true);
    try {
      const result = await classifySupportTicket(clean);
      setAiAnalysis(result);
      if (CATEGORIES.includes(result.category)) {
        const mappedPriority = result.priority?.startsWith('P1')
          ? 'Critical'
          : result.priority?.startsWith('P2')
          ? 'High'
          : 'Medium';
        setForm((prev) => ({
          ...prev,
          category: result.category,
          priority: mappedPriority,
        }));
      }
    } catch {
      setAiAnalysis(null);
    } finally {
      setLoadingAI(false);
    }
  };

  const submitTicket = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (screenshot) fd.append('screenshot', screenshot);
    const suggestionText = aiAnalysis?.suggestion || 'A specialist will review this ticket within SLA.';
    try {
      const { data } = await axios.post(`${API}/tickets`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 3500,
      });
      if (data?.ticket) {
        setTickets((prev) => [data.ticket, ...prev]);
        toast.success('Ticket created! AI assigned category: ' + (data.category || form.category));
      } else {
        throw new Error('Invalid response');
      }
    } catch {
      const newTicket = {
        _id: `TK-00${tickets.length + 1}`,
        ...form,
        status: 'Open',
        createdAt: new Date().toISOString().split('T')[0],
        aiSuggestion: suggestionText,
      };
      setTickets((prev) => [newTicket, ...prev]);
      toast.success(`Ticket ${newTicket._id} created! AI: ${form.category}`);
    }
    setForm({ title: '', description: '', category: 'IT', priority: 'Medium' });
    setAiAnalysis(null);
    setShowForm(false);
  };

  const filtered = tickets.filter((t) => {
    const matchFilter = filter === 'All' || t.status === filter;
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const statusColor = (s) => (s === 'Open' ? 'var(--warn)' : s === 'In Progress' ? 'var(--a2)' : s === 'Resolved' ? 'var(--ok)' : 'var(--t3)');
  const prioColor = (p) => (p === 'Critical' ? 'var(--danger)' : p === 'High' ? 'var(--warn)' : p === 'Medium' ? 'var(--a2)' : 'var(--t3)');

  return (
    <Sidebar>
      <div style={{ maxWidth: 1100 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'Inter', fontSize: 20, fontWeight: 600, marginBottom: 4 }}>IT HELPDESK</div>
            <div style={{ fontSize: 13, color: 'var(--t3)', fontFamily: 'Inter' }}>
              5-class ML ticket routing across IT, HR, Finance, Operations, and Security
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => navigate('/ml-services?tab=tickets')}
              style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}
            >
              <Cpu size={14} /> ML Ticket Classifier
            </button>
            <button className="btn-primary" onClick={() => setShowForm(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Plus size={14} /> Raise Ticket
            </button>
          </div>
        </div>

        {/* New Ticket Form */}
        <AnimatePresence>
          {showForm && (
            <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="glass" style={{ padding: 28, marginBottom: 24 }}>
              <div style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Ticket size={14} color="var(--a2)" />NEW SUPPORT TICKET
              </div>
              <form onSubmit={submitTicket}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div style={{ gridColumn: '1/-1' }}>
                    <label>Issue Title *</label>
                    <input
                      placeholder="Briefly describe your issue..."
                      value={form.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((p) => ({ ...p, title: val }));
                        getAISuggestion(`${val} ${form.description}`);
                      }}
                      required
                    />
                  </div>
                  <div style={{ gridColumn: '1/-1' }}>
                    <label>Detailed Description *</label>
                    <textarea
                      rows={4}
                      placeholder="Steps to reproduce, error messages, when it started..."
                      value={form.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((p) => ({ ...p, description: val }));
                        getAISuggestion(`${form.title} ${val}`);
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label>Category (ML auto-detects)</label>
                    <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label>Priority</label>
                    <select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}>
                      {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div style={{ gridColumn: '1/-1' }}>
                    <label>Screenshot (optional)</label>
                    <input type="file" accept="image/*" onChange={(e) => setScreenshot(e.target.files[0])} style={{ fontSize: 12 }} />
                  </div>
                </div>

                {/* ML Triage Suggestion */}
                {(aiAnalysis || loadingAI) && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{
                      marginTop: 16,
                      padding: '14px 16px',
                      background: 'var(--bg2)',
                      border: '1px solid var(--bh)',
                      borderLeft: '3px solid var(--a2)',
                      borderRadius: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Bot size={14} color="var(--a2)" />
                        <span style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--a2)' }}>
                          ML TICKET TRIAGE
                        </span>
                      </div>
                      {aiAnalysis && (
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>
                          {aiAnalysis.category} ({aiAnalysis.confidence}%) · {aiAnalysis.priority} · SLA {aiAnalysis.routing_sla}
                        </span>
                      )}
                    </div>
                    {loadingAI ? (
                      <div style={{ fontSize: 13, color: 'var(--t3)', fontFamily: 'Inter' }}>Classifying issue across 5 departments...</div>
                    ) : (
                      <div style={{ fontSize: 13, color: 'var(--t2)', fontFamily: 'Inter', lineHeight: 1.55 }}>
                        <div style={{ marginBottom: 6, color: 'var(--t)', fontWeight: 500 }}>{aiAnalysis.suggestion}</div>
                        {aiAnalysis.suggested_response && (
                          <div style={{ fontSize: 12, color: 'var(--t3)', whiteSpace: 'pre-wrap' }}>{aiAnalysis.suggested_response}</div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}

                <div style={{ display: 'flex', gap: 12, marginTop: 18 }}>
                  <button type="submit" className="btn-primary" style={{ fontSize: 12 }}>Create Ticket</button>
                  <button type="button" className="btn-ghost" style={{ fontSize: 12 }} onClick={() => setShowForm(false)}>Cancel</button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filters & Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 300 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--t3)' }} />
            <input placeholder="Search tickets..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 36, height: 38 }} />
          </div>
          {['All', 'Open', 'In Progress', 'Resolved'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '8px 16px',
                borderRadius: 20,
                border: '1px solid var(--b)',
                cursor: 'pointer',
                fontSize: 12,
                fontFamily: 'Inter',
                fontWeight: 500,
                background: filter === f ? 'var(--a)' : 'var(--card)',
                color: filter === f ? 'var(--bg)' : 'var(--t3)',
                transition: 'all 0.2s',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Tickets */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((t, i) => (
            <motion.div key={t._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="glass" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--t3)' }}>{t._id}</span>
                    <span style={{ fontSize: 11, fontFamily: 'Inter', fontWeight: 500, padding: '2px 10px', borderRadius: 20, background: `${prioColor(t.priority)}18`, color: prioColor(t.priority) }}>{t.priority}</span>
                    <span style={{ fontSize: 11, fontFamily: 'Inter', fontWeight: 500, padding: '2px 10px', borderRadius: 20, background: 'var(--bg2)', color: 'var(--t2)' }}>{t.category}</span>
                  </div>
                  <div style={{ fontFamily: 'Inter', fontSize: 15, fontWeight: 500, color: 'var(--t)', marginBottom: 6 }}>{t.title}</div>
                  {t.description && <div style={{ fontSize: 13, color: 'var(--t3)', fontFamily: 'Inter', marginBottom: 10 }}>{t.description}</div>}
                  {t.aiSuggestion && (
                    <div style={{ padding: '10px 14px', background: 'var(--bg2)', border: '1px solid var(--b)', borderRadius: 8, fontSize: 12, color: 'var(--t2)', fontFamily: 'Inter', lineHeight: 1.5 }}>
                      <span style={{ color: 'var(--a2)', fontFamily: 'Inter', fontWeight: 600, fontSize: 11 }}>ML Triage: </span>{t.aiSuggestion}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ padding: '4px 14px', borderRadius: 20, background: `${statusColor(t.status)}18`, color: statusColor(t.status), fontSize: 11, fontFamily: 'Inter', fontWeight: 500, marginBottom: 8 }}>{t.status}</div>
                  <div style={{ fontSize: 11, color: 'var(--t3)', fontFamily: 'Inter' }}>{t.createdAt}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Sidebar>
  );
}
