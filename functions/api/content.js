import { CONTENT_KEY, json, randomHex, requireAuth } from "../_lib/auth.js";

/* Convertit automatiquement les data:image/... en clés KV servies via /api/media/:key */
async function externalizeImages(env, node) {
  if (typeof node === "string" && node.startsWith("data:image/")) {
    const match = node.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match) {
      const mime = match[1];
      const b64 = match[2];
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
      const key = `${Date.now()}-${randomHex(6)}.${ext}`;
      await env.PEPS_CMS.put(`media:${key}`, bytes, { metadata: { contentType: mime } });
      return `/api/media/${key}`;
    }
    return node;
  }
  if (Array.isArray(node)) {
    const out = [];
    for (const item of node) out.push(await externalizeImages(env, item));
    return out;
  }
  if (node && typeof node === "object") {
    const out = {};
    for (const k of Object.keys(node)) {
      out[k] = await externalizeImages(env, node[k]);
    }
    return out;
  }
  return node;
}

export async function onRequestGet({ env }) {
  if (!env.PEPS_CMS) {
    return json({ ok: true, content: null });
  }
  const raw = await env.PEPS_CMS.get(CONTENT_KEY);
  if (!raw) {
    return json({ ok: true, content: null });
  }
  try {
    return json({ ok: true, content: JSON.parse(raw) });
  } catch {
    return json({ ok: true, content: null });
  }
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAuth(env, request);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "JSON invalide." }, 400);
  }

  const incoming = body && body.content ? body.content : body;
  if (!incoming || typeof incoming !== "object") {
    return json({ ok: false, error: "Contenu manquant." }, 400);
  }

  const cleaned = await externalizeImages(env, incoming);
  cleaned.meta = cleaned.meta || {};
  cleaned.meta.updatedAt = new Date().toISOString().slice(0, 10);

  await env.PEPS_CMS.put(CONTENT_KEY, JSON.stringify(cleaned));
  return json({ ok: true, content: cleaned });
}

export async function onRequestDelete({ request, env }) {
  const auth = await requireAuth(env, request);
  if (!auth.ok) return auth.response;
  await env.PEPS_CMS.delete(CONTENT_KEY);
  return json({ ok: true });
}
