export async function onRequestGet({ params, env }) {
  if (!env.PEPS_CMS) {
    return new Response("Not found", { status: 404 });
  }
  const key = String(params.key || "");
  if (!key || key.includes("/") || key.includes("..")) {
    return new Response("Bad key", { status: 400 });
  }
  const { value, metadata } = await env.PEPS_CMS.getWithMetadata(`media:${key}`, "arrayBuffer");
  if (!value) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(value, {
    status: 200,
    headers: {
      "Content-Type": (metadata && metadata.contentType) || "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable"
    }
  });
}
