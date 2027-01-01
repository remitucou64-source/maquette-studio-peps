import {
  AUTH_KEY,
  createSession,
  deleteSession,
  derivePbkdf2Hex,
  hashNewPassword,
  json,
  requireAuth,
  timingSafeEqualHex
} from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const auth = await requireAuth(env, request);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }

  const currentPassword = String(body.currentPassword || "");
  const newUsername = String(body.newUsername || "").trim();
  const newPassword = String(body.newPassword || "");

  if (newUsername.length < 4 || newPassword.length < 8) {
    return json(
      { ok: false, error: "Identifiant (4 car. min.) et mot de passe (8 car. min.) requis." },
      400
    );
  }

  const rawAuth = await env.PEPS_CMS.get(AUTH_KEY);
  const creds = rawAuth ? JSON.parse(rawAuth) : null;
  if (!creds) {
    return json({ ok: false, error: "Compte introuvable." }, 500);
  }

  const currentHash = await derivePbkdf2Hex(currentPassword, creds.salt, creds.iterations || 100000);
  if (!timingSafeEqualHex(currentHash, creds.hash)) {
    return json({ ok: false, error: "Le mot de passe actuel est incorrect." }, 401);
  }

  const next = await hashNewPassword(newPassword);
  const newSessionVersion = Date.now();
  await env.PEPS_CMS.put(AUTH_KEY, JSON.stringify({
    username: newUsername,
    salt: next.salt,
    hash: next.hash,
    iterations: next.iterations,
    sessionVersion: newSessionVersion,
    updatedAt: new Date().toISOString()
  }));

  // Révoque l'ancienne session et émet une nouvelle session propre pour cet appareil
  await deleteSession(env, request);
  const freshCookie = await createSession(env, newUsername, request, newSessionVersion);

  return json(
    { ok: true, user: newUsername },
    200,
    { "Set-Cookie": freshCookie }
  );
}
