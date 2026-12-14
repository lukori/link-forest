// The only file that knows where cards are kept: Supabase when config.js is filled, otherwise the local server.
import { SUPABASE_URL as BASE, SUPABASE_KEY as KEY } from './config.js';
import { firstPage } from './cover.js';

const local = {
  readOnly: false, canEdit: () => false,
  async list() { try { const r = await fetch('api/items'); if (!r.ok) throw 0; return await r.json(); } catch { this.readOnly = true; try { return await (await fetch('data/items.json')).json(); } catch { return []; } } },
  async add(item) { if (item.file) item = { ...item, file: await dataURL(item.file) }; const r = await fetch('api/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'לא הצלחתי לשמור'); return d; },
  async remove(id) { const r = await fetch('api/items/' + id, { method: 'DELETE' }); if (!r.ok) throw new Error('לא הצלחתי למחוק'); },
};
const dataURL = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('לא הצלחתי לקרוא את הקובץ')); r.readAsDataURL(f); });

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'application/pdf': 'pdf', 'audio/mpeg': 'mp3' };
const head = { apikey: KEY, ...(KEY.startsWith('ey') ? { Authorization: 'Bearer ' + KEY } : {}) }, json = { ...head, 'Content-Type': 'application/json' };
const pub = n => n && !/^https?:/.test(n) ? `${BASE}/storage/v1/object/public/files/${n}` : n;
const fix = c => ({ ...c, file: pub(c.file), img: pub(c.img) });
const keys = () => JSON.parse(localStorage.getItem('forest-keys') || '{}');       // secrets of the cards planted from this browser
async function call(path, body) { const r = await fetch(BASE + path, { method: 'POST', headers: json, body: JSON.stringify(body) }), d = await r.json().catch(() => null); if (!r.ok) throw new Error(/not yours/.test(d?.message) ? 'אין הרשאה לערוך את הכרטיס הזה' : /too many/.test(d?.message) ? 'יותר מדי כרטיסים ברגע אחד. אפשר לנסות שוב עוד כמה דקות.' : 'לא הצלחתי לשמור'); return d; }
{ const o = /^#owner=([\w-]{20,100})$/.exec(location.hash); if (o) { localStorage.setItem('forest-owner', o[1]); history.replaceState(null, '', location.pathname + location.search); } }   // the owner's private link, opened once per browser
const owner = () => localStorage.getItem('forest-owner') || '', keyOf = id => owner() || keys()[id] || '';
function cleanURL(u) { let url = (u || '').trim(); if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url; if (url) { try { if (!/^https?:$/.test(new URL(url).protocol)) throw 0; } catch { throw new Error('הקישור לא תקין'); } } return url; }
async function upload(f) { const ext = EXT[f.type]; if (!ext) throw new Error(/^video/.test(f.type) ? 'סרטונים רק כקישור' : 'סוג הקובץ לא נתמך'); const file = `${crypto.randomUUID()}.${ext}`, r = await fetch(`${BASE}/storage/v1/object/files/${file}`, { method: 'POST', headers: { ...head, 'Content-Type': f.type }, body: f }); if (!r.ok) throw new Error('הקובץ לא עלה'); return file; }
// the card's cover: the picture chosen for it, or else the first page of a PDF (a card is fine without one)
async function coverFor(item) { if (item.cover) return upload(item.cover); if (item.file && item.file.type === 'application/pdf') { try { return await upload(await firstPage(item.file)); } catch { } } return ''; }
const preview = async url => { try { return await call('/functions/v1/preview', { url }); } catch { return {}; } };   // a card without a preview is fine
const cloud = {
  readOnly: false, canEdit: () => true,   // anyone with the link may edit and delete (the database keeps the old versions)
  async list() { const r = await fetch(`${BASE}/rest/v1/cards?select=*&order=date.desc&limit=1000`, { headers: head }); if (!r.ok) throw new Error('המאגר לא עונה'); return (await r.json()).map(fix); },
  async add(item) {
    const url = cleanURL(item.url); let file = '', img = '', title = (item.title || '').trim();
    if (item.file) { file = await upload(item.file); if (item.file.type.startsWith('image/')) img = file; title = title || (item.fileName || '').replace(/\.[^.]+$/, ''); }
    img = await coverFor(item) || img;
    if (url) { const p = await preview(url); title = title || p.title; img = img || p.img || ''; title = title || new URL(url).hostname; }
    const key = crypto.randomUUID() + crypto.randomUUID(), c = await call('/rest/v1/rpc/add_card', { p: { name: item.name, topic: item.topic || '', note: item.note || '', thoughts: item.thoughts || '', title: (title || 'ללא שם').slice(0, 120), url, file, img, x: item.x, z: item.z, rot: item.rot }, p_key: key });
    localStorage.setItem('forest-keys', JSON.stringify({ ...keys(), [c.id]: key })); return fix(c);
  },
  async update(it, item) {
    const p = { name: item.name, title: item.title, topic: item.topic, note: item.note, thoughts: item.thoughts, url: cleanURL(item.url) };
    if (item.file) { p.file = await upload(item.file); p.img = item.file.type.startsWith('image/') ? p.file : ''; }
    { const c = await coverFor(item); if (c) p.img = c; }
    if (p.url && p.url !== it.url) { const q = await preview(p.url); if (item.title === it.title && q.title) p.title = q.title; if (!p.img && !it.file && !item.file) p.img = q.img || ''; }   // a new link brings its own title and picture
    return fix(await call('/rest/v1/rpc/update_card', { p_id: it.id, p, p_key: keyOf(it.id) }));
  },
  async remove(id) { if (await call('/rest/v1/rpc/remove_card', { p_id: id, p_key: keyOf(id) }) !== true) throw new Error('לא הצלחתי למחוק'); const k = keys(); delete k[id]; localStorage.setItem('forest-keys', JSON.stringify(k)); },
};
export const store = BASE && KEY ? cloud : local;
