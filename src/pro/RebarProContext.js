import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { verifyEntitlementToken } from './proEntitlement';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE || 'http://localhost:3000';
const STORAGE_KEY = 'rebar_calc_pro_entitlement_v1';

const RebarProContext = createContext(null);

async function readJsonSafe(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Expected JSON (HTTP ${res.status}), got: ${text.slice(0, 120)}`);
  }
}

export function RebarProProvider({ children }) {
  const [isPro, setIsPro] = useState(false);
  const [proEmail, setProEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadCachedPro = useCallback(async () => {
    try {
      setLoading(true);
      const raw = await SecureStore.getItemAsync(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (verifyEntitlementToken(parsed?.token, parsed?.email)) {
          setIsPro(true);
          setProEmail(parsed.email || '');
          return;
        }
      }
        await SecureStore.deleteItemAsync(STORAGE_KEY);
        setIsPro(false);
        setProEmail('');
    } catch (_) {
      setIsPro(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCachedPro();
  }, [loadCachedPro]);

  const saveEntitlement = async ({ email, token }) => {
    const normalized = String(email || '').trim().toLowerCase();
    if (!verifyEntitlementToken(token, normalized)) {
      throw new Error('Invalid entitlement signature');
    }
    await SecureStore.setItemAsync(
      STORAGE_KEY,
      JSON.stringify({
        isPro: true,
        email: normalized,
        token,
        savedAt: Date.now(),
      })
    );
    setIsPro(true);
    setProEmail(normalized);
  };

  const unlockWithPaystack = async (email, amountInPesewas = 5000) => {
    const normalized = String(email || '').trim().toLowerCase();
    setBusy(true);
    try {
      const initRes = await fetch(`${API_BASE}/api/rebar/pro/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalized,
          amountInPesewas,
          currency: 'GHS',
        }),
      });
      const initData = await readJsonSafe(initRes);
      if (!initRes.ok || !initData.authorization_url) {
        throw new Error(initData.error || 'Could not start Paystack checkout');
      }

      await WebBrowser.openBrowserAsync(initData.authorization_url);

      const verifyRes = await fetch(
        `${API_BASE}/api/rebar/pro/verify/${encodeURIComponent(initData.reference)}`
      );
      const verifyData = await readJsonSafe(verifyRes);

      if (verifyData.isPro && verifyData.token) {
        await saveEntitlement({
          email: verifyData.email || normalized,
          token: verifyData.token,
        });
        return { unlocked: true };
      }

      return {
        unlocked: false,
        message: 'Payment not confirmed yet. Tap Restore Pro once MoMo finishes.',
      };
    } finally {
      setBusy(false);
    }
  };

  const restorePro = async (email) => {
    const normalized = String(email || '').trim().toLowerCase();
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/rebar/pro/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const data = await readJsonSafe(res);

      if (data.isPro && data.token) {
        await saveEntitlement({
          email: data.email || normalized,
          token: data.token,
        });
        return { restored: true };
      }

      return { restored: false, message: 'No Pro purchase found for that email.' };
    } finally {
      setBusy(false);
    }
  };

  return (
    <RebarProContext.Provider
      value={{
        isPro,
        proEmail,
        loading,
        busy,
        unlockWithPaystack,
        restorePro,
        reloadOfflinePro: loadCachedPro,
      }}
    >
      {children}
    </RebarProContext.Provider>
  );
}

export function useRebarPro() {
  const ctx = useContext(RebarProContext);
  if (!ctx) {
    throw new Error('useRebarPro must be used inside RebarProProvider');
  }
  return ctx;
}
