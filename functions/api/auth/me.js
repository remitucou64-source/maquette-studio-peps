import { getSession, json } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const sess = await getSession(env, request);
  if (!sess) {
    return json({ authenticated: false });
  }
  return json({ authenticated: true, user: sess.user });
}
