import {
  AUTH_KEY,
  createSession,
  derivePbkdf2Hex,
  json,
  timingSafeEqualHex
} from "../../_lib/auth.js";

const MAX_FAILED_ATTEMPTS = 2;
const LOCKOUT_SECONDS = 30 * 60; // 30 minutes de blocage après 2 erreurs

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}

export async function onRequestPost({ request, env }) {
  if (!env.PEPS_CMS) {
    return json({ ok: false, error: "Stockage KV PEPS_CMS non configuré." }, 500);
  }

  const ip = getClientIp(request);
  const rlKey = `rl:login:${ip}`;
  const now = Date.now();

  // Vérification blocage actif avant tout calcul
  const rawRl = await env.PEPS_CMS.get(rlKey);
  let rl = { count: 0, lockedUntil: 0 };
  if (rawRl) {
    try { rl = JSON.parse(rawRl); } catch {}
  }

  if (rl.lockedUntil && rl.lockedUntil > now) {
    const mins = Math.max(1, Math.ceil((rl.lockedUntil - now) / 60000));
    return json(
      { ok: false, error: `Accès bloqué après ${MAX_FAILED_ATTEMPTS} erreurs. Réessayez dans ${mins} min.` },
      429
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }

  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) {
    return json({ ok: false, error: "Identifiant et mot de passe requis." }, 400);
  }

  const rawAuth = await env.PEPS_CMS.get(AUTH_KEY);
  if (!rawAuth) {
    return json({ ok: false, error: "Compte administrateur non initialisé." }, 500);
  }
  const creds = JSON.parse(rawAuth);

  const userOk = timingSafeEqualHex(username, creds.username);
  const candidateHash = await derivePbkdf2Hex(password, creds.salt, creds.iterations || 100000);
  const passOk = timingSafeEqualHex(candidateHash, creds.hash);

  if (!userOk || !passOk) {
    const nextCount = (rl.count || 0) + 1;
    if (nextCount >= MAX_FAILED_ATTEMPTS) {
      const lockedUntil = now + LOCKOUT_SECONDS * 1000;
      await env.PEPS_CMS.put(
        rlKey,
        JSON.stringify({ count: nextCount, lockedUntil }),
        { expirationTtl: LOCKOUT_SECONDS }
      );
      return json(
        { ok: false, error: `Trop d'erreurs (${MAX_FAILED_ATTEMPTS} max). Accès bloqué pendant 30 minutes.` },
        429
      );
    }
    await env.PEPS_CMS.put(
      rlKey,
      JSON.stringify({ count: nextCount, lockedUntil: 0 }),
      { expirationTtl: LOCKOUT_SECONDS }
    );
    const remaining = MAX_FAILED_ATTEMPTS - nextCount;
    return json(
      { ok: false, error: `Identifiant ou mot de passe incorrect. (${remaining} essai restant)` },
      401
    );
  }

  // Connexion réussie : remise à zéro du compteur d'erreurs
  if (rawRl) {
    await env.PEPS_CMS.delete(rlKey);
  }

  const cookie = await createSession(env, creds.username, request, Number(creds.sessionVersion) || 1);
  return json(
    { ok: true, user: creds.username },
    200,
    { "Set-Cookie": cookie }
  );
}
