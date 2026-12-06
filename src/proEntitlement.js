import * as SecureStore from "expo-secure-store";
import { ed25519 } from "@noble/curves/ed25519";

const ENTITLEMENT_STORAGE_KEY = "rebar_pro_entitlement_v1";

// Replace with the 64-character hex public key printed by gen-ed25519.js
export const ENTITLEMENT_PUBLIC_KEY_HEX =
  "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";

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

export function verifyEntitlementToken(token, expectedEmail) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  try {
    const payloadBytes = new TextEncoder().encode(payloadB64);
    const sigBytes = base64UrlToBytes(sigB64);
    const pubBytes = Uint8Array.from(
      ENTITLEMENT_PUBLIC_KEY_HEX.match(/.{1,2}/g).map((byte) => parseInt(byte, 16))
    );

    const validSig = ed25519.verify(sigBytes, payloadBytes, pubBytes);
    if (!validSig) return false;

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
