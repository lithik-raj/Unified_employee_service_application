import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const THEMES = [
  { id: 'arctic',    name: 'Daylight Paper', iconKey: 'sun',       desc: 'Crisp light workspace' },
  { id: 'corporate', name: 'Corporate Ink',  iconKey: 'briefcase', desc: 'Deep indigo slate' },
  { id: 'neon',      name: 'Graphite Dark',  iconKey: 'monitor',   desc: 'Balanced dark graphite' },
  { id: 'aurora',    name: 'Steel Ink',      iconKey: 'layers',    desc: 'Cool technical ink' },
  { id: 'cyberpunk', name: 'Warm Charcoal',  iconKey: 'palette',   desc: 'Warm paper charcoal' },
];

export const useThemeStore = create(
  persist(
    (set) => ({
      theme: 'arctic',
      setTheme: (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
        set({ theme });
      }
    }),
    { name: 'nexus-theme-v2' }
  )
);
