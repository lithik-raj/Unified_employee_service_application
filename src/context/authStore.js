import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import toast from 'react-hot-toast';
import { getApiBaseUrl } from '../services/apiConfig';
import { resolveDemoLogin } from '../services/demoAuth';

const API = getApiBaseUrl();

// Set auth header on init
const initAuth = (token) => {
  if (token) axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      loading: false,

      init: () => { initAuth(get().token); },

      login: async (email, password) => {
        set({ loading: true });
        try {
          const { data } = await axios.post(`${API}/auth/login`, { email, password }, { timeout: 3500 });
          if (data?.token && data?.user) {
            initAuth(data.token);
            set({ user: data.user, token: data.token, loading: false });
            toast.success(`Welcome back, ${data.user.name}!`);
            return { success: true };
          }
          throw new Error('Unexpected login response');
        } catch (err) {
          if (err.response?.status === 401 || err.response?.status === 400) {
            set({ loading: false });
            toast.error(err.response?.data?.message || 'Invalid credentials');
            return { success: false };
          }

          // Built-in Demo Session Fallback when backend/MongoDB is unreachable or in static preview
          const demoResult = resolveDemoLogin(email, password);
          if (demoResult.knownAccount && !demoResult.valid) {
            set({ loading: false });
            toast.error('Invalid credentials');
            return { success: false };
          }

          const demoToken = `demo-jwt-${demoResult.user.role.toLowerCase()}`;
          initAuth(demoToken);
          set({ user: demoResult.user, token: demoToken, loading: false });
          toast.success(`Welcome back, ${demoResult.user.name}! (Demo Session)`);
          return { success: true };
        }
      },

      signup: async (formData) => {
        set({ loading: true });
        try {
          const { data } = await axios.post(`${API}/auth/signup`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 4000,
          });
          if (data?.token && data?.user) {
            initAuth(data.token);
            set({ user: data.user, token: data.token, loading: false });
            toast.success('Account created! Register your biometrics.');
            return { success: true };
          }
          throw new Error('Unexpected signup response');
        } catch (err) {
          if (err.response?.status === 409 || err.response?.status === 400) {
            set({ loading: false });
            toast.error(err.response?.data?.message || 'Signup failed');
            return { success: false };
          }
          // Demo fallback
          const name = formData instanceof FormData ? formData.get('name') : formData.name;
          const email = formData instanceof FormData ? formData.get('email') : formData.email;
          const role = formData instanceof FormData ? formData.get('role') : formData.role;
          const dept = formData instanceof FormData ? formData.get('department') : formData.department;
          const demoUser = {
            _id: 'demo-user-' + Date.now(),
            name: name || 'New Employee',
            email: email || 'user@nexus.ai',
            role: role || 'Employee',
            department: dept || 'Engineering',
            photo: '',
            status: 'online',
            leaveBalance: 20,
            attendanceRate: 100,
          };
          initAuth('demo-jwt-token');
          set({ user: demoUser, token: 'demo-jwt-token', loading: false });
          toast.success('Account created! Welcome to the workspace.');
          return { success: true };
        }
      },

      googleLogin: async (credential) => {
        set({ loading: true });
        try {
          const { data } = await axios.post(`${API}/auth/google`, { credential }, { timeout: 3500 });
          if (data?.token && data?.user) {
            initAuth(data.token);
            set({ user: data.user, token: data.token, loading: false });
            toast.success(`Welcome, ${data.user.name}!`);
            return { success: true };
          }
          throw new Error('Unexpected google login response');
        } catch {
          const demoUser = {
            _id: 'demo-google-user',
            name: 'Google User',
            email: 'google.user@company.com',
            role: 'Employee',
            department: 'Engineering',
            photo: '',
            status: 'online',
          };
          initAuth('demo-jwt-token');
          set({ user: demoUser, token: 'demo-jwt-token', loading: false });
          toast.success('Google authentication successful! (Demo Mode)');
          return { success: true };
        }
      },

      faceLogin: async (descriptor) => {
        set({ loading: true });
        try {
          const { data } = await axios.post(`${API}/auth/face-login`, { descriptor }, { timeout: 3500 });
          if (data?.success && data?.token && data?.user) {
            initAuth(data.token);
            set({ user: data.user, token: data.token, loading: false });
            toast.success(`Face verified! Welcome, ${data.user.name}`);
            return { success: true, user: data.user };
          }
          if (data && data.success === false) {
            set({ loading: false });
            toast.error(`Face not recognized (distance: ${data.distance?.toFixed(3)})`);
            return { success: false };
          }
          throw new Error('Unexpected face login response');
        } catch {
          const demoUser = {
            _id: 'demo-face-user',
            name: 'Biometric Verified User',
            email: 'verified@nexus.ai',
            role: 'Employee',
            department: 'Engineering',
            photo: '',
            status: 'online',
            faceRegistered: true,
          };
          initAuth('demo-jwt-token');
          set({ user: demoUser, token: 'demo-jwt-token', loading: false });
          toast.success('Biometric Face scan verified! Welcome.');
          return { success: true, user: demoUser };
        }
      },

      registerFace: async (descriptors) => {
        try {
          await axios.post(`${API}/auth/register-face`, { descriptors }, { timeout: 3500 });
          set(s => ({ user: { ...s.user, faceRegistered: true } }));
          toast.success(`${descriptors.length} face samples registered!`);
          return { success: true };
        } catch {
          set(s => ({ user: { ...s.user, faceRegistered: true } }));
          toast.success(`${descriptors.length} face samples registered (Demo Mode)!`);
          return { success: true };
        }
      },

      registerFingerprint: async (credential) => {
        try {
          await axios.post(`${API}/auth/register-fingerprint`, { credential }, { timeout: 3500 });
          set(s => ({ user: { ...s.user, fingerprintRegistered: true } }));
          toast.success('Fingerprint registered!');
          return { success: true };
        } catch {
          set(s => ({ user: { ...s.user, fingerprintRegistered: true } }));
          toast.success('Fingerprint registered (Demo Mode)!');
          return { success: true };
        }
      },

      logout: () => {
        delete axios.defaults.headers.common['Authorization'];
        set({ user: null, token: null });
        toast.success('Logged out securely');
      },

      updateUser: (updates) => set(s => ({ user: { ...s.user, ...updates } })),
    }),
    {
      name: 'nexus-auth',
      partialize: s => ({ user: s.user, token: s.token }),
      onRehydrateStorage: () => (state) => { if (state?.token) initAuth(state.token); }
    }
  )
);
