/* ==========================================================================
   Studio PEPS — Helpers d'authentification sécurisée (Cloudflare Pages + KV)
   PBKDF2-HMAC-SHA256 (100 000 itérations) + cookie HttpOnly / Secure / SameSite
   ========================================================================== */

export const COOKIE_NAME = "peps_admin_sess";
export const AUTH_KEY = "auth:admin";
export const CONTENT_KEY = "site:content";
export const MESSAGES_KEY = "site:messages";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 jours

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function hexToBytes(hex) {
  const clean = String(hex || "");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(byteCount = 32) {
  const arr = new Uint8Array(byteCount);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

export function timingSafeEqualHex(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length || sa.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

export async function derivePbkdf2Hex(password, saltHex, iterations = 100000) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(password || "")),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(saltHex),
      iterations: Number(iterations) || 100000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function hashNewPassword(password) {
  const salt = randomHex(16);
  const iterations = 100000;
  const hash = await derivePbkdf2Hex(password, salt, iterations);
  return { salt, hash, iterations };
}

export function parseCookie(request, name = COOKIE_NAME) {
  const header = request.headers.get("Cookie") || "";
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function buildSessionCookie(token, maxAge = SESSION_TTL_SECONDS, isHttps = true) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export async function createSession(env, username, request, sessionVersion = 1) {
  const token = randomHex(32);
  const session = {
    user: username,
    v: Number(sessionVersion) || 1,
    createdAt: new Date().toISOString()
  };
  await env.PEPS_CMS.put(`sess:${token}`, JSON.stringify(session), {
    expirationTtl: SESSION_TTL_SECONDS
  });
  const isHttps = new URL(request.url).protocol === "https:";
  return buildSessionCookie(token, SESSION_TTL_SECONDS, isHttps);
}

export async function getSession(env, request) {
  if (!env.PEPS_CMS) return null;
  const token = parseCookie(request);
  if (!token) return null;
  const raw = await env.PEPS_CMS.get(`sess:${token}`);
  if (!raw) return null;
  try {
    const sess = JSON.parse(raw);
    // Vérifie que la session n'a pas été révoquée par un changement de mot de passe
    const rawAuth = await env.PEPS_CMS.get(AUTH_KEY);
    if (rawAuth) {
      const creds = JSON.parse(rawAuth);
      const currentVersion = Number(creds.sessionVersion) || 1;
      if ((Number(sess.v) || 1) !== currentVersion) {
        await env.PEPS_CMS.delete(`sess:${token}`);
        return null;
      }
    }
    return Object.assign({ token }, sess);
  } catch {
    return null;
  }
}

export async function deleteSession(env, request) {
  const token = parseCookie(request);
  if (token && env.PEPS_CMS) {
    await env.PEPS_CMS.delete(`sess:${token}`);
  }
  const isHttps = new URL(request.url).protocol === "https:";
  return buildSessionCookie("", 0, isHttps);
}

export async function requireAuth(env, request) {
  const sess = await getSession(env, request);
  if (!sess) {
    return { ok: false, response: json({ ok: false, error: "Authentification requise." }, 401) };
  }
  return { ok: true, session: sess };
}
