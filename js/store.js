// The only file that knows where cards are kept: Supabase when config.js is filled, otherwise the local server.
import { SUPABASE_URL as BASE, SUPABASE_KEY as KEY } from './config.js';

const local = {
  readOnly: false, canRemove: () => true,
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
async function call(path, body) { const r = await fetch(BASE + path, { method: 'POST', headers: json, body: JSON.stringify(body) }), d = await r.json().catch(() => null); if (!r.ok) throw new Error(/too many/.test(d?.message) ? 'יותר מדי כרטיסים ברגע אחד. אפשר לנסות שוב עוד כמה דקות.' : 'לא הצלחתי לשמור'); return d; }
const cloud = {
  readOnly: false, canRemove: id => !!keys()[id],
  async list() { const r = await fetch(`${BASE}/rest/v1/cards?select=*&order=date.desc&limit=1000`, { headers: head }); if (!r.ok) throw new Error('המאגר לא עונה'); return (await r.json()).map(fix); },
  async add(item) {
    let url = (item.url || '').trim(), file = '', img = '', title = ''; if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    if (url) { try { if (!/^https?:$/.test(new URL(url).protocol)) throw 0; } catch { throw new Error('הקישור לא תקין'); } }
    if (item.file) {
      const ext = EXT[item.file.type]; if (!ext) throw new Error(/^video/.test(item.file.type) ? 'סרטונים רק כקישור' : 'סוג הקובץ לא נתמך'); file = `${crypto.randomUUID()}.${ext}`;
      const r = await fetch(`${BASE}/storage/v1/object/files/${file}`, { method: 'POST', headers: { ...head, 'Content-Type': item.file.type }, body: item.file }); if (!r.ok) throw new Error('הקובץ לא עלה');
      if (item.file.type.startsWith('image/')) img = file; title = (item.fileName || '').replace(/\.[^.]+$/, '');
    }
    if (url) { try { const p = await call('/functions/v1/preview', { url }); title = title || p.title; img = img || p.img; } catch { /* a card without a preview is fine */ } title = title || new URL(url).hostname; }
    const key = crypto.randomUUID() + crypto.randomUUID(), c = await call('/rest/v1/rpc/add_card', { p: { name: item.name, topic: item.topic || '', note: item.note || '', thoughts: item.thoughts || '', title: (title || 'ללא שם').slice(0, 120), url, file, img, x: item.x, z: item.z, rot: item.rot }, p_key: key });
    localStorage.setItem('forest-keys', JSON.stringify({ ...keys(), [c.id]: key })); return fix(c);
  },
  async remove(id) { if (await call('/rest/v1/rpc/remove_card', { p_id: id, p_key: keys()[id] || '' }) !== true) throw new Error('אפשר למחוק רק כרטיס שהוספת מהדפדפן הזה'); const k = keys(); delete k[id]; localStorage.setItem('forest-keys', JSON.stringify(k)); },
};
export const store = BASE && KEY ? cloud : local;
