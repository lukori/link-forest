// The list, the planting form, the viewer.
import { fdate } from './cards.js';
const $ = id => document.getElementById(id);
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0591-\u05c7\u0300-\u036f"'״׳]/g, '').replace(/\s+/g, ' ').trim();   // ignores case, nikud and quotes
export class UI {
  constructor(app) {
    this.app = app; this.mode = 'all'; $('search').oninput = () => this.refresh(); for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => this.setMode(b.dataset.mode); $('add').onclick = () => this.plant(); $('form-x').onclick = $('view-x').onclick = () => this.closeAll(); $('menu').onclick = () => this.toggle();
    for (const m of ['form-wrap', 'view']) $(m).addEventListener('pointerdown', e => { if (e.target.id === m) this.closeAll(); });
    if (innerWidth < 700) this.toggle(false); this.form();
  }
  modal() { return !$('form-wrap').hidden || !$('view').hidden; }
  closeAll() { if ($('form').contains(document.activeElement)) document.activeElement.blur(); $('form-wrap').hidden = $('view').hidden = true; $('view-body').replaceChildren(); }
  toggle(on) { const closed = document.body.classList.toggle('closed', on === undefined ? undefined : !on); $('menu').setAttribute('aria-expanded', !closed); dispatchEvent(new Event('resize')); }
  ready() { if (this.app.store.readOnly) $('add').hidden = true; }
  say(t) { const e = $('say'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  openItem(it) {
    if (it.url) { window.open(it.url, '_blank', 'noopener'); return; }
    const ext = (it.file || '').split('.').pop(); let m;
    if (/^(mp4|webm|mov)$/.test(ext)) { m = document.createElement('video'); m.controls = m.autoplay = true; } else if (ext === 'mp3') { m = document.createElement('audio'); m.controls = true; } else if (ext === 'pdf') m = document.createElement('iframe'); else { m = document.createElement('img'); m.alt = it.title; }
    m.src = it.file; $('view-body').replaceChildren(m); $('view-cap').textContent = [it.title, it.name, fdate(it.date)].join(' · '); $('view').hidden = false;
  }
  // modes: all (free text over everything), name, topic
  setMode(m) { this.mode = m; $('search').value = ''; for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === m); this.refresh(); }
  match(it) { const q = norm($('search').value), f = { name: it.name, topic: it.topic, all: [it.title, it.name, it.topic, it.note, it.thoughts, it.url, fdate(it.date)].join(' ') }[this.mode]; return !q || q.split(' ').every(w => norm(f).includes(w)); }
  refresh() {
    const all = this.app.cards.list, pick = $('picks'); pick.replaceChildren(); $('topics').replaceChildren(...[...new Set(all.map(c => c.it.topic).filter(Boolean))].sort().map(t => Object.assign(document.createElement('option'), { value: t })));
    if (this.mode !== 'all') { const n = new Map(); for (const c of all) { const v = c.it[this.mode]; if (v) n.set(v, (n.get(v) || 0) + 1); } const cur = $('search').value; for (const [v, k] of [...n].sort((a, b) => b[1] - a[1])) { const b = document.createElement('button'); b.textContent = v; b.setAttribute('aria-pressed', cur === v); b.onclick = () => { $('search').value = cur === v ? '' : v; this.refresh(); }; pick.append(b); } if (!n.size) pick.textContent = this.mode === 'topic' ? 'עוד אין נושאים' : ''; }
    const ul = $('items'), el = (t, c, x) => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; }; ul.replaceChildren();
    for (const c of all.filter(c => this.match(c.it)).sort((a, b) => b.it.date < a.it.date ? -1 : 1)) {
      const it = c.it, li = document.createElement('li'), b = document.createElement('button'), ti = el('span', 't', it.title); b.className = 'go'; ti.dir = 'auto'; b.append(ti, el('span', 'n', it.topic ? it.name + ' · ' + it.topic : it.name)); b.onclick = () => { if (innerWidth < 700) this.toggle(false); this.app.goTo(c); }; li.append(b);
      if (this.canEdit(it)) { const x = el('button', 'del', '✎'); x.setAttribute('aria-label', 'לערוך את ' + it.title); x.onclick = () => this.edit(it); li.append(x); }
      ul.append(li);
    }
    $('none').hidden = !all.length || ul.children.length > 0;
  }
  canEdit(it) { return !this.app.store.readOnly && this.app.store.canEdit(it.id); }
  // the form writes a new card, or changes an existing one
  fill(it) { this.it = it || null; this.file = this.cover = null; $('f-file').value = $('f-cover').value = ''; for (const k of ['url', 'title', 'topic', 'note', 'thoughts']) $('f-' + k).value = it ? it[k] || '' : ''; if (it) $('f-name').value = it.name; $('f-del').hidden = !it; $('f-go').textContent = it ? 'לשמור' : 'להוסיף'; this.unsure(); this.show(); }
  unsure() { clearTimeout(this.sure); this.sure = 0; $('f-del').textContent = 'למחוק'; }
  edit(it) { if (!this.canEdit(it)) return; if (innerWidth < 700) this.toggle(false); this.fill(it); $('f-err').textContent = ''; $('form-wrap').hidden = false; $('form').scrollTop = 0; }
  plant() { if (this.app.store.readOnly) return; if (this.it) { this.fill(null); $('f-name').value = ''; } $('form-wrap').hidden = false; $('f-err').textContent = ''; $('f-name').value ||= localStorage.getItem('forest-writer') || ''; if (matchMedia('(hover:hover)').matches) ($('f-name').value ? $('f-url') : $('f-name')).focus({ preventScroll: true }); }
  form() {
    const form = $('form'), drop = $('drop'), inp = $('f-file'), cin = $('f-cover'); this.file = this.cover = null;
    const show = this.show = () => { $('drop-t').textContent = this.file ? this.file.name : this.it && this.it.file ? 'להחליף את הקובץ' : 'לצרף תמונה, PDF או שמע'; $('drop-x').hidden = !this.file; $('cover-t').textContent = this.cover ? this.cover.name : this.it && this.it.img ? 'להחליף את תמונת השער' : 'תמונת שער (לא חובה)'; $('cover-x').hidden = !this.cover; };
    const take = f => { const bad = /^video\//.test(f.type) || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(f.name) ? 'סרטונים אפשר להוסיף רק כקישור' : !/^(image\/(jpeg|png|webp|gif|avif)|application\/pdf|audio\/mpeg)$/.test(f.type) ? 'סוג הקובץ לא נתמך' : f.size > (/^image\/(jpeg|png|webp)$/.test(f.type) ? 40e6 : 10e6) ? 'הקובץ גדול מ־10 מ״ב, עדיף קישור' : ''; if (bad) { $('f-err').textContent = bad; inp.value = ''; return; } this.file = f; $('f-err').textContent = ''; show(); };
    // the cover picture: any photo; without one a PDF gets its first page
    cin.onchange = () => { const f = cin.files[0]; if (!f) return; if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(f.type)) { $('f-err').textContent = 'תמונת השער צריכה להיות תמונה'; cin.value = ''; return; } if (f.size > 40e6) { $('f-err').textContent = 'התמונה גדולה מדי'; cin.value = ''; return; } this.cover = f; $('f-err').textContent = ''; show(); }; $('cover-x').onclick = e => { e.preventDefault(); this.cover = null; cin.value = ''; show(); };
    show(); inp.onchange = () => inp.files[0] && take(inp.files[0]); $('drop-x').onclick = e => { e.preventDefault(); this.file = null; inp.value = ''; show(); };
    addEventListener('dragover', e => { e.preventDefault(); if ($('form-wrap').hidden) this.plant(); drop.classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('over'); });
    addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); if (this.app.store.readOnly) return; const f = e.dataTransfer.files[0]; if (f) take(f); else { const u = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'); if (u) $('f-url').value = u.trim(); } });
    addEventListener('paste', e => { if (this.app.store.readOnly) return; const f = [...(e.clipboardData?.files || [])][0]; if (f) { if ($('form-wrap').hidden) this.plant(); take(f); return; } const x = (e.clipboardData?.getData('text') || '').trim(); if ($('form-wrap').hidden && /^https?:\/\//.test(x)) { this.plant(); $('f-url').value = x; } });
    $('f-del').onclick = async () => { if (!this.sure) { $('f-del').textContent = 'למחוק לתמיד?'; this.sure = setTimeout(() => this.unsure(), 4000); return; } const it = this.it; $('f-del').disabled = true; try { await this.app.remove(it.id); this.fill(null); $('f-name').value = ''; this.closeAll(); } catch (e) { $('f-err').textContent = e.message; } $('f-del').disabled = false; this.unsure(); };
    form.onsubmit = async e => {
      e.preventDefault(); const name = $('f-name').value.trim(), url = $('f-url').value.trim(), err = $('f-err'); if (!name) { err.textContent = 'חסר השם שלך'; $('f-name').focus(); return; } const cur = this.it; if (cur && !$('f-title').value.trim()) { err.textContent = 'חסרה כותרת'; $('f-title').focus(); return; } if (!url && !this.file && !(cur && cur.file)) { err.textContent = 'צריך קישור או קובץ'; $('f-url').focus(); return; }
      const b = $('f-go'); b.disabled = true; if (!cur) localStorage.setItem('forest-writer', name);
      try { let file, fileName; if (this.file) { fileName = this.file.name; file = await pack(this.file); } const cover = this.cover ? await pack(this.cover) : null; await (cur ? d => this.app.change(cur, d) : this.app.plant)({ name, url, title: $('f-title').value.trim(), topic: $('f-topic').value.trim(), note: $('f-note').value.trim(), thoughts: $('f-thoughts').value.trim(), file, fileName, cover }); this.fill(null); if (cur) $('f-name').value = ''; this.closeAll(); }
      catch (x) { err.textContent = x.message; } b.disabled = false;
    };
  }
}
// photos are scaled down before upload; everything else goes as is
async function pack(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 4e5) return f;
  const b = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * s; c.height = b.height * s; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(x => r(x || f), 'image/jpeg', .84));
}
