import { deleteSession, json } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const clearCookie = await deleteSession(env, request);
  return json({ ok: true }, 200, { "Set-Cookie": clearCookie });
}
