import React, { useState } from 'react';
import { Sun, Monitor, Briefcase, Layers, Palette, ChevronDown } from 'lucide-react';
import { THEMES, useThemeStore } from '../../context/themeStore';

const ICONS = {
  sun: <Sun size={16} strokeWidth={1.5} />,
  briefcase: <Briefcase size={16} strokeWidth={1.5} />,
  monitor: <Monitor size={16} strokeWidth={1.5} />,
  layers: <Layers size={16} strokeWidth={1.5} />,
  palette: <Palette size={16} strokeWidth={1.5} />,
};

export default function ThemeSwitcher() {
  const { theme, setTheme } = useThemeStore();
  const [open, setOpen] = useState(false);
  const current = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <div style={{ position: 'relative', marginBottom: 4 }}>
      <button onClick={() => setOpen(!open)} style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 12px', borderRadius: 8, border: '1px solid var(--b)',
        background: 'var(--card)', color: 'var(--t2)', cursor: 'pointer',
        fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 500,
      }}>
        <span style={{ display: 'inline-flex', color: 'var(--t3)' }}>{ICONS[current.iconKey]}</span>
        <span>{current.name}</span>
        <ChevronDown size={14} strokeWidth={1.5} style={{ marginLeft: 'auto', color: 'var(--t3)' }} />
      </button>
      {open && (
        <div style={{
          position: 'absolute', bottom: '110%', left: 0, right: 0,
          background: 'var(--bg2)', border: '1px solid var(--bh)',
          borderRadius: 10, overflow: 'hidden', zIndex: 200,
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        }}>
          {THEMES.map((t) => (
            <button key={t.id} onClick={() => { setTheme(t.id); setOpen(false); }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 12px', border: 'none', cursor: 'pointer',
                background: theme === t.id ? 'var(--card-h)' : 'transparent',
                color: theme === t.id ? 'var(--t)' : 'var(--t2)',
                fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 500,
                borderLeft: theme === t.id ? '2px solid var(--a)' : '2px solid transparent',
              }}>
              <span style={{ display: 'inline-flex', color: 'var(--t3)' }}>{ICONS[t.iconKey]}</span>
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
