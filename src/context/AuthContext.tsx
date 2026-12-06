import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';
import { loadConfig } from '../lib/config';
import { firebaseConfirmPhoneOtp, firebaseGoogleIdToken, firebaseSendPhoneOtp, firebaseSignOut } from '../lib/firebase';
import type { Address, Integrations, StoreConfig, User } from '../lib/types';

type MeResponse = { user: User | null; integrations: Integrations };

type OtpSendResult = {
  delivery: 'sms' | 'preview';
  notice: string;
  previewCode?: string;
  expiresInSeconds: number;
};

type AuthValue = {
  user: User | null;
  loading: boolean;
  config: StoreConfig | null;
  integrations: Integrations;
  refresh: () => Promise<User | null>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  googleSignIn: () => Promise<User>;
  firebasePhoneSend: (e164: string, containerId: string) => Promise<void>;
  firebasePhoneVerify: (e164: string, code: string) => Promise<User>;
  serverOtpSend: (phone: string, countryCode: string) => Promise<OtpSendResult>;
  serverOtpVerify: (phone: string, countryCode: string, code: string) => Promise<User>;
  saveProfile: (payload: { name?: string; addresses?: Address[] }) => Promise<User>;
};

const AuthContext = createContext<AuthValue | null>(null);

const EMPTY_INTEGRATIONS: Integrations = { firebase: false, razorpay: false, sms: false, adminConfigured: false };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<StoreConfig | null>(null);
  const [integrations, setIntegrations] = useState<Integrations>(EMPTY_INTEGRATIONS);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<MeResponse>('/auth/me');
      setUser(me.user);
      setIntegrations(me.integrations);
      return me.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cfg] = await Promise.all([loadConfig(), refresh()]);
        if (!cancelled) setConfig(cfg);
      } catch {
        /* config failure is surfaced on pages that need it */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ user: User }>('/auth/login', { email, password });
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.post<{ user: User }>('/auth/register', { name, email, password });
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      await firebaseSignOut(config?.firebase || null);
      setUser(null);
    }
  }, [config]);

  const googleSignIn = useCallback(async () => {
    if (!config) throw new ApiError('Store configuration is still loading. Please retry.', 0);
    const idToken = await firebaseGoogleIdToken(config.firebase);
    const res = await api.post<{ user: User }>('/auth/firebase', { idToken });
    setUser(res.user);
    return res.user;
  }, [config]);

  const firebasePhoneSend = useCallback(
    async (e164: string, containerId: string) => {
      if (!config) throw new ApiError('Store configuration is still loading. Please retry.', 0);
      await firebaseSendPhoneOtp(config.firebase, e164, containerId);
    },
    [config],
  );

  const firebasePhoneVerify = useCallback(
    async (e164: string, code: string) => {
      if (!config) throw new ApiError('Store configuration is still loading. Please retry.', 0);
      const idToken = await firebaseConfirmPhoneOtp(config.firebase, e164, code);
      const res = await api.post<{ user: User }>('/auth/firebase', { idToken });
      setUser(res.user);
      return res.user;
    },
    [config],
  );

  const serverOtpSend = useCallback(async (phone: string, countryCode: string) => {
    const res = await api.post<OtpSendResult & { sent: boolean }>('/auth/otp/send', { phone, countryCode });
    return {
      delivery: res.delivery,
      notice: res.notice,
      previewCode: res.previewCode,
      expiresInSeconds: res.expiresInSeconds,
    };
  }, []);

  const serverOtpVerify = useCallback(async (phone: string, countryCode: string, code: string) => {
    const res = await api.post<{ user: User }>('/auth/otp/verify', { phone, countryCode, code });
    setUser(res.user);
    return res.user;
  }, []);

  const saveProfile = useCallback(async (payload: { name?: string; addresses?: Address[] }) => {
    const res = await api.patch<{ user: User }>('/auth/profile', payload);
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      config,
      integrations,
      refresh,
      login,
      register,
      logout,
      googleSignIn,
      firebasePhoneSend,
      firebasePhoneVerify,
      serverOtpSend,
      serverOtpVerify,
      saveProfile,
    }),
    [
      user,
      loading,
      config,
      integrations,
      refresh,
      login,
      register,
      logout,
      googleSignIn,
      firebasePhoneSend,
      firebasePhoneVerify,
      serverOtpSend,
      serverOtpVerify,
      saveProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
