import {
  AUTH_KEY,
  createSession,
  derivePbkdf2Hex,
  json,
  timingSafeEqualHex
} from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!env.PEPS_CMS) {
    return json({ ok: false, error: "Stockage KV PEPS_CMS non configuré." }, 500);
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
    return json({ ok: false, error: "Identifiant ou mot de passe incorrect." }, 401);
  }

  const cookie = await createSession(env, creds.username, request);
  return json(
    { ok: true, user: creds.username },
    200,
    { "Set-Cookie": cookie }
  );
}
