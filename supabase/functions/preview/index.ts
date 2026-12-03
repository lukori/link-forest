// Title and picture of a linked page (og: tags). The picture is copied into the bucket, so cards never depend on other sites.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const badIp = (ip: string) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\./.test(ip) || /^(::1?$|::ffff:|f[cd]|fe[89ab])/i.test(ip);
async function check(u: URL) {
  if (!/^https?:$/.test(u.protocol) || (u.port && !["80", "443"].includes(u.port)) || u.hostname.startsWith("[")) throw new Error("blocked");
  if (/^[\d.]+$/.test(u.hostname)) { if (badIp(u.hostname)) throw new Error("blocked"); return; }
  if (/(^|\.)(localhost|internal|local)$/.test(u.hostname)) throw new Error("blocked");
  const ips = (await Promise.all((["A", "AAAA"] as const).map((t) => Deno.resolveDns(u.hostname, t).catch(() => [] as string[])))).flat();
  if (!ips.length || ips.some(badIp)) throw new Error("blocked");
}
async function get(url: string, limit: number): Promise<[Uint8Array, string, string]> {
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(url); await check(u);
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(7000), headers: { "User-Agent": "Mozilla/5.0 (compatible; link preview)", Accept: "text/html,image/*;q=0.9,*/*;q=0.5" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { await r.body?.cancel(); url = new URL(r.headers.get("location")!, u).href; continue; }
    if (!r.ok || !r.body) throw new Error("status " + r.status);
    const parts: Uint8Array[] = []; let n = 0; const rd = r.body.getReader();
    while (n < limit) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; }
    await rd.cancel().catch(() => {}); const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return [out, (r.headers.get("content-type") || "").split(";")[0].trim(), u.href];
  }
  throw new Error("redirects");
}
const un = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (m, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " } as Record<string, string>)[e.toLowerCase()] ?? (() => { try { return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)); } catch { return m; } })());
async function keep(bytes: Uint8Array, mime: string) {
  if (!EXT[mime] || bytes.length > 6e6) return "";
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), name = crypto.randomUUID() + "." + EXT[mime];
  if ((await db.rpc("room_left")).data !== true) return "";
  const { error } = await db.storage.from("files").upload(name, bytes, { contentType: mime }); return error ? "" : name;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const key = req.headers.get("apikey") || "", known = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}")).concat(Deno.env.get("SUPABASE_ANON_KEY") || []);
  if (!key || !known.includes(key)) return new Response("{}", { status: 401, headers: cors });
  let title = "", img = "";
  try {
    const { url } = await req.json(); const [raw, mime, final] = await get(String(url).slice(0, 2000), 6e6 + 1);
    if (EXT[mime]) img = await keep(raw, mime);
    else {
      const page = new TextDecoder().decode(raw.slice(0, 900000)), metas: Record<string, string> = {};
      for (const [tag] of page.matchAll(/<meta\b[^>]*>/gi)) { const k = /(?:property|name)\s*=\s*["']([^"']+)/i.exec(tag), v = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag); if (k && v) metas[k[1].toLowerCase()] ??= un(v[1] ?? v[2] ?? ""); }
      title = (metas["og:title"] || un(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(page)?.[1] || "")).replace(/\s+/g, " ").trim().slice(0, 120);
      const src = metas["og:image"] || metas["twitter:image"]; if (src) { const [b, m] = await get(new URL(src, final).href, 6e6 + 1); img = await keep(b, m); }
    }
  } catch (e) { console.log("preview failed", String(e)); }
  return new Response(JSON.stringify({ title, img }), { headers: { ...cors, "Content-Type": "application/json" } });
});
