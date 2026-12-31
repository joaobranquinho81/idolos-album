// Shared copy of a collection, so a family member can see it up to date.
// The owner writes with a secret key; others read with an id derived from it, so a viewer can never write.
// Only card codes and counts are stored: no names, no photos, no accounts.
const CODE = /^[A-Z0-9-]{1,8}$/;
const KEY = /^[A-Za-z0-9_-]{32,64}$/;
const ID = /^[a-f0-9]{24}$/;

function cors() { return {}; }
const json = (req, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req) } });

async function readId(key) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("idolos:" + key));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/v1/")) return env.ASSETS.fetch(req);
    const m = url.pathname.match(/^\/v1\/album\/([^/]+)$/);
    if (!m) return json(req, { error: "not found" }, 404);
    try {
    if (req.method === "PUT" && req.headers.get("Origin") && req.headers.get("Origin") !== url.origin) return json(req, { error: "origin" }, 403);
    const p = m[1];
    if (req.method === "GET") {
      if (!ID.test(p)) return json(req, { error: "bad id" }, 400);
      const row = await env.DB.prepare("SELECT data, updated FROM albums WHERE id = ?").bind(p).first();
      if (!row) return json(req, { error: "not found" }, 404);
      return json(req, { owned: JSON.parse(row.data), updated: row.updated });
    }
    if (req.method === "PUT") {
      if (!KEY.test(p)) return json(req, { error: "bad key" }, 400);
      const text = await req.text();
      if (text.length > 20000) return json(req, { error: "too big" }, 413);
      let body; try { body = JSON.parse(text); } catch (e) { return json(req, { error: "bad json" }, 400); }
      const owned = {};
      for (const [c, n] of Object.entries((body && body.owned) || {})) {
        if (!CODE.test(c) || !Number.isInteger(n) || n < 1 || n > 99) return json(req, { error: "bad card" }, 400);
        owned[c] = n;
      }
      if (Object.keys(owned).length > 1000) return json(req, { error: "too many" }, 400);
      const stopped = !!(body && body.stopped === true);   // "Parar de partilhar": keep a marker instead of an empty album
      const id = await readId(p);
      const updated = new Date().toISOString();
      await env.DB.prepare("INSERT INTO albums (id, data, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated = excluded.updated").bind(id, stopped ? "null" : JSON.stringify(owned), updated).run();
      return json(req, { id, updated });
    }
    return json(req, { error: "method" }, 405);
    } catch (e) { return json(req, { error: "unavailable" }, 503); }   // database trouble: a clean answer, the phones keep their copy
  },
};
