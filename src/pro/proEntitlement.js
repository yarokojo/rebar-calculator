import * as SecureStore from "expo-secure-store";
import { ed25519 } from "@noble/curves/ed25519.js";

export const ENTITLEMENT_STORAGE_KEY = "rebar_pro_entitlement_v1";

// Replace with the 64-character hex public key printed by gen-ed25519.js
export const ENTITLEMENT_PUBLIC_KEY_HEX = "2afe71c991a14d5914379b78b004e6f640c598d5c9df99b8439e427cfa533b7a";

function base64UrlToBytes(b64url) {
  const normalized = String(b64url || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToBytes(hex) {
  const clean = String(hex || "").trim();
  const pairs = clean.match(/.{1,2}/g);
  if (!pairs || pairs.length !== 32) {
    throw new Error("ENTITLEMENT_PUBLIC_KEY_HEX must be a 64-character hex string");
  }
  return Uint8Array.from(pairs.map((byte) => parseInt(byte, 16)));
}

export function verifyEntitlementToken(token, expectedEmail) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  try {
    const payloadBytes = new TextEncoder().encode(payloadB64);
    const sigBytes = base64UrlToBytes(sigB64);
    const pubBytes = hexToBytes(ENTITLEMENT_PUBLIC_KEY_HEX);

    if (!ed25519.verify(sigBytes, payloadBytes, pubBytes)) {
      return false;
    }

    const jsonStr = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== "object") return false;
    if (parsed.app !== "rebar-calculator" || parsed.isPro !== true) return false;

    if (expectedEmail && typeof expectedEmail === "string" && expectedEmail.trim()) {
      const tokenEmail = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
      if (tokenEmail !== expectedEmail.trim().toLowerCase()) return false;
    }

    return true;
  } catch (_) {
    return false;
  }
}

export async function loadStoredProState(expectedEmail) {
  try {
    const token = await SecureStore.getItemAsync(ENTITLEMENT_STORAGE_KEY);
    if (!token) return false;

    const isValid = verifyEntitlementToken(token, expectedEmail);
    if (!isValid) {
      await SecureStore.deleteItemAsync(ENTITLEMENT_STORAGE_KEY);
      return false;
    }
    return true;
  } catch (_) {
    return false;
  }
}

export async function saveVerifiedProToken(token, expectedEmail) {
  if (!verifyEntitlementToken(token, expectedEmail)) {
    throw new Error("Invalid entitlement token");
  }
  await SecureStore.setItemAsync(ENTITLEMENT_STORAGE_KEY, token);
  return true;
}

export async function clearProToken() {
  await SecureStore.deleteItemAsync(ENTITLEMENT_STORAGE_KEY);
}
