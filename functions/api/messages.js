import { MESSAGES_KEY, json, randomHex, requireAuth } from "../_lib/auth.js";

async function readList(env) {
  const raw = await env.PEPS_CMS.get(MESSAGES_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAuth(env, request);
  if (!auth.ok) return auth.response;
  const messages = await readList(env);
  return json({ ok: true, messages });
}

export async function onRequestPost({ request, env }) {
  if (!env.PEPS_CMS) {
    return json({ ok: false, error: "Stockage KV non disponible." }, 500);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }

  const name = String(body.name || "").trim().slice(0, 120);
  const email = String(body.email || "").trim().slice(0, 160);
  const phone = String(body.phone || "").trim().slice(0, 40);
  const course = String(body.course || "Renseignement général").trim().slice(0, 120);
  const message = String(body.message || "").trim().slice(0, 3000);

  if (!name || !email || !message) {
    return json({ ok: false, error: "Nom, e-mail et message obligatoires." }, 400);
  }

  const list = await readList(env);
  const item = {
    id: `msg-${Date.now()}-${randomHex(3)}`,
    date: new Date().toISOString(),
    read: false,
    name,
    email,
    phone,
    course,
    message
  };
  list.unshift(item);
  // Garde les 200 messages les plus récents
  await env.PEPS_CMS.put(MESSAGES_KEY, JSON.stringify(list.slice(0, 200)));
  return json({ ok: true, message: item }, 201);
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAuth(env, request);
  if (!auth.ok) return auth.response;
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  await env.PEPS_CMS.put(MESSAGES_KEY, JSON.stringify(messages.slice(0, 200)));
  return json({ ok: true, messages });
}
