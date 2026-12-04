// A card is a sheet of white paper standing in the forest: picture, title, a few words. Its height follows its content.
import * as THREE from 'three';
import { height, lakeNear, waterAt } from './world.js';

const CW = 1.9, TW = 720, PAD = 44;
export const fdate = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
const FONT = 'Assistant, sans-serif', heb = s => /[֐-׿]/.test(s);
function wrap(g, text, w, max) {
  const out = []; let line = '';
  for (let word of String(text).split(/\s+/)) {
    while (g.measureText(word).width > w) { let n = word.length; while (n > 1 && g.measureText(word.slice(0, n)).width > w) n--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n); if (out.length > max) break; }
    const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line); if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{1,2}$/, '') + '…'; } return out;
}
function draw(it, img) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = TW - PAD * 2; c.width = TW;
  const T = '600 46px ' + FONT, N = '400 32px ' + FONT, F = '400 26px ' + FONT;
  g.font = T; const tl = wrap(g, it.title, W, 3); g.font = N; const nl = it.note ? wrap(g, it.note, W, 4) : [];
  const ih = img ? Math.round(W * Math.max(.45, Math.min(1.2, img.height / img.width))) : 0;
  c.height = PAD + (ih ? ih + 26 : 0) + tl.length * 54 + (nl.length ? 12 + nl.length * 42 : 0) + 34 + 30 + PAD - 8;
  g.fillStyle = '#fff'; g.fillRect(0, 0, TW, c.height); let y = PAD;
  if (img) { const s = Math.max(W / img.width, ih / img.height), w = W / s, h = ih / s; g.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, PAD, y, W, ih); y += ih + 26; }
  const side = s => { const r = heb(s); g.direction = r ? 'rtl' : 'ltr'; g.textAlign = r ? 'right' : 'left'; return r ? TW - PAD : PAD; };
  g.textBaseline = 'top'; g.fillStyle = '#111'; g.font = T; let x = side(it.title); for (const l of tl) { g.fillText(l, x, y); y += 54; }
  if (nl.length) { y += 12; g.font = N; g.fillStyle = '#444'; x = side(it.note); for (const l of nl) { g.fillText(l, x, y); y += 42; } }
  y += 34; g.font = F; g.fillStyle = '#777'; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(it.topic ? it.name + '  ·  ' + it.topic : it.name, TW - PAD, y); g.textAlign = 'left'; g.direction = 'ltr'; g.fillText(fdate(it.date), PAD, y);
  return c;
}
// thoughts: a flat yellow blob whose outline keeps changing; its size follows the text. It floats above the card's left half, tied by a thin black line to the corner
const TS = CW / TW, GAP = .2, INNER = .88, time = { value: 0 };
// the text is set in rows that follow an ellipse; rows are added until everything fits
function drawThoughts(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), n = text.length, fs = n > 320 ? 31 : n > 140 ? 32 : 34, LH = Math.round(fs * 1.34), F = `400 ${fs}px ${FONT}`, R = 1.5; g.font = F;
  const words = text.replace(/\n+/g, ' \n ').split(/ +/).filter(Boolean).flatMap(w => { const o = []; while (w.length > 24) { o.push(w.slice(0, 24)); w = w.slice(24); } o.push(w); return o; }); let rows, a, b;
  for (let k = 1; k < 40; k++) {
    b = k * LH / 2 + fs * (.75 + k * .02); a = b * 1.12 + fs * .6; rows = []; let w = 0;
    for (let i = 0; i < k; i++) { const y = Math.max(Math.abs(i - k / 2), Math.abs(i + 1 - k / 2)) * LH, room = 2 * a * Math.sqrt(Math.max(0, 1 - y * y / b / b)) - fs * .5; let l = ''; while (w < words.length) { if (words[w] === '\n') { w++; if (l) break; continue; } const t = l ? l + ' ' + words[w] : words[w]; if (g.measureText(t).width > room) break; l = t; w++; } rows.push(l); }
    if (w >= words.length) break;
  }
  while (rows.length && !rows[rows.length - 1]) rows.pop(); while (rows.length && !rows[0]) rows.shift();
  a /= INNER; b /= INNER; const W = Math.ceil(a * 2.3), H = Math.ceil(b * 2.3); c.width = W * R; c.height = H * R; g.scale(R, R); g.fillStyle = '#f9e9a0'; g.fillRect(0, 0, W, H); g.font = F; g.fillStyle = '#1b1a14'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.direction = heb(text) ? 'rtl' : 'ltr'; rows.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (rows.length - 1) / 2) * LH));
  return { c, w: a * 2 * TS, h: b * 2 * TS, tw: W * TS, th: H * TS };
}
// the gap above the card differs from card to card (1 to 3 times GAP), and stays the same on every visit
const gapOf = it => { let h = 7; for (const ch of String(it.id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return GAP * (1 + 2 * ((h >>> 0) / 4294967296)); };
const disc = new THREE.CircleGeometry(1, 120);
function blobMat(T, ph) {
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(T.c), side: THREE.DoubleSide }); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8;
  m.onBeforeCompile = s => { s.uniforms.uT = time; s.uniforms.uPh = { value: ph }; s.uniforms.uS = { value: new THREE.Vector2(T.w / 2 / (T.tw / 2), T.h / 2 / (T.th / 2)) };
    s.vertexShader = 'uniform float uT,uPh; uniform vec2 uS;\n' + s.vertexShader.replace('#include <uv_vertex>', `float an=dot(position.xy,position.xy)<.01?0.:atan(position.y,position.x), wb=1.+.06*sin(an*2.+uPh+uT*.55)+.045*sin(an*3.+uPh*2.-uT*.43)+.015*sin(an*5.-uPh+uT*.7);
      vec2 bp=position.xy*wb; vMapUv=bp*uS*.5+.5;`).replace('#include <begin_vertex>', 'vec3 transformed=vec3(bp,position.z);');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if(gl_FrontFacing){\n#include <map_fragment>\n} else diffuseColor.rgb=vec3(.78,.65,.28);').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = fF;'); };
  return m;
}
const own = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = fF;'); }; return m; };   // alpha tells the grade to leave it alone, except for mist
const thread = own(new THREE.MeshBasicMaterial({ color: 0x000000 })), rod = new THREE.CylinderGeometry(.0042, .0042, 1, 5), UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
// a red dot in the card's corner edits it (only where this browser may); black dots beside it lead to the previous and next card
const dot = new THREE.CircleGeometry(1, 28), redM = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(.78, .03, .02) })), inkM = own(new THREE.MeshBasicMaterial({ color: 0x000000 })), hitM = new THREE.MeshBasicMaterial({ visible: false });
const RED = .024, INK = .019, spotDot = (c, m, r, hit, data) => { const o = new THREE.Group(), a = new THREE.Mesh(dot, m), h = new THREE.Mesh(dot, hitM); a.scale.setScalar(r); h.scale.setScalar(hit); h.position.z = .012; h.userData = { card: c, ...data }; o.add(a, h); c.g.add(o); return { o, a, h, r, k: 0, key: data.act }; };
const box = new THREE.BoxGeometry(1, 1, .025), plane = new THREE.PlaneGeometry(1, 1), side = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });

export class Cards {
  constructor(scene, world) { this.scene = scene; this.world = world; this.list = []; this.hover = null; this.t = 0; }
  byId(id) { return this.list.find(c => c.it.id === id); }
  spot(x, z) { for (let r = 0; r < 60; r += .9) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * 6.283 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.hypot(px, pz) < 142 && !lakeNear(px, pz, 1.1) && this.list.every(c => Math.hypot(c.it.x - px, c.it.z - pz) > 5) && (this.keepOff || []).every(t => Math.hypot(t.x - px, t.z - pz) > (t.keep || 4.5))) return [px, pz]; } return [x, z]; }
  // a card that would stand on the boulder or a trampoline (cards planted from elsewhere, like the sea) moves to the nearest free place, here only. Over a lake it floats.
  dry(it) { const bad = (x, z) => (this.keepOff || []).some(t => Math.hypot(t.x - x, t.z - z) < (t.keep || 4.5) * .75); if (!bad(it.x, it.z)) return it; const [x, z] = this.spot(it.x, it.z); return { ...it, x, z }; }
  add(it, fresh) {
    it = this.dry(it);
    const g = new THREE.Group(); g.position.set(it.x, Math.max(height(it.x, it.z), waterAt(it.x, it.z) + .12), it.z); g.rotation.y = it.rot || 0;
    const card = new THREE.Group(), paper = new THREE.Mesh(box, side), fm = own(new THREE.MeshBasicMaterial({ color: 0xffffff })), front = new THREE.Mesh(plane, fm);
    front.position.z = .0145; paper.castShadow = true; card.add(paper, front); g.add(card); this.scene.add(g);
    this.world.clear(it.x, it.z, 2); this.world.clear(it.x + Math.sin(g.rotation.y) * 2.8, it.z + Math.cos(g.rotation.y) * 2.8, 2); this.world.solids.push({ x: it.x, z: it.z, r: .6, card: it.id });
    if (it.thoughts) { const s = Math.sin(g.rotation.y), k = Math.cos(g.rotation.y); this.world.clear(it.x - k * 1.5, it.z + s * 1.5, 1.5); this.world.clear(it.x + s * 4.4, it.z + k * 4.4, 1.8); }
    const c = { it, g, card, fm, dots: null, th: null, h: CW * .9, tex: null, grow: fresh ? 0 : 1, hv: 0 }; paper.userData.card = front.userData.card = c; this.size(c); this.list.push(c); return c;
  }
  size(c) { c.card.scale.set(CW, c.h, 1); }
  note(c) {
    const T = drawThoughts(c.it.thoughts), m = blobMat(T, c.it.x * 1.7 + c.it.z);
    const o = new THREE.Group(), a = new THREE.Mesh(disc, m), line = new THREE.Mesh(rod, thread); a.userData.card = c; a.scale.set(T.w / 2, T.h / 2, 1); const sheet = new THREE.Group(); sheet.add(a); o.add(sheet, line); c.g.add(o); c.th = { o, sheet, line, m, gap: gapOf(c.it), w: T.w, h: T.h };
  }
  dots(c) { c.dots = [spotDot(c, inkM, INK, .17, { act: 'prev' }), spotDot(c, inkM, INK, .17, { act: 'next' }), spotDot(c, redM, RED, .075, { act: 'edit' })]; }
  // one closed walk through all the cards, by closeness (a short loop, so next and previous always undo each other)
  tour() {
    const key = this.list.map(c => c.it.id).join(); if (this.tourKey === key) return this.loop; const left = [...this.list].sort((a, b) => String(a.it.id) < String(b.it.id) ? -1 : 1), L = left.splice(0, 1), D = (a, b) => Math.hypot(a.it.x - b.it.x, a.it.z - b.it.z);
    while (left.length) { const e = L[L.length - 1]; let b = 0; left.forEach((c, i) => { if (D(c, e) < D(left[b], e)) b = i; }); L.push(left.splice(b, 1)[0]); }
    for (let again = true, n = 0; again && n < 30; n++) { again = false; for (let i = 0; i < L.length - 1; i++) for (let j = i + 2; j < L.length; j++) { const a = L[i], b = L[i + 1], c = L[j], d = L[(j + 1) % L.length]; if (a !== d && D(a, c) + D(b, d) < D(a, b) + D(c, d) - 1e-6) { L.splice(i + 1, j - i, ...L.slice(i + 1, j + 1).reverse()); again = true; } } }
    this.tourKey = key; return this.loop = L;
  }
  beside(c, k) { const L = this.tour(), i = L.indexOf(c); return L.length > 1 ? L[(i + k + L.length) % L.length] : null; }
  change(it) { const c = this.byId(it.id); if (!c) return; this.unload(c); c.it = { ...it, x: c.it.x, z: c.it.z }; this.load(c); }
  // where to stand so that the card (and its thoughts) fit in view
  stand(c) { if (!c.it.thoughts) return { d: 4.2, p: .02 }; if (!c.th) { this.load(c); } const top = Math.max(c.h, c.it.img ? 1.75 : 0) + .55 + gapOf(c.it) + c.th.h, d = Math.min(6.4, Math.max(4.4, top * 1.22)); return { d, p: Math.max(0, Math.atan((top * .52 - 1.65) / d)) }; }
  remove(id) { const c = this.byId(id); if (!c) return; this.unload(c); this.scene.remove(c.g); this.list = this.list.filter(x => x !== c); this.world.solids = this.world.solids.filter(s => s.card !== id); }
  paint(c, img) { const cv = draw(c.it, img); if (c.tex) c.tex.dispose(); const t = c.tex = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; c.fm.map = t; c.fm.needsUpdate = true; c.h = CW * cv.height / TW; this.size(c); }
  load(c) { this.paint(c); if (c.it.thoughts && !c.th) this.note(c); if (c.it.img) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (c.tex) this.paint(c, im); }; im.src = c.it.img; } }
  unload(c) { if (!c.tex) return; if (c.th) { c.g.remove(c.th.o); c.th.m.map.dispose(); c.th.m.dispose(); c.th = null; } c.tex.dispose(); c.tex = c.fm.map = null; c.fm.needsUpdate = true; }
  pick(ray) { const o = []; for (const c of this.list) if (c.tex) o.push(...c.card.children, ...(c.th ? c.th.sheet.children : []), ...(c.dots ? c.dots.filter(q => q.o.visible).map(q => q.h) : [])); const h = ray.intersectObjects(o, false)[0]; return h ? { card: h.object.userData.card, d: h.distance, act: h.object.userData.act } : null; }
  nearest(p, max) { let b = null, bd = max; for (const c of this.list) { const d = Math.hypot(c.it.x - p.x, c.it.z - p.z); if (d < bd) { bd = d; b = c; } } return b; }
  update(dt, p) {
    this.t += dt; time.value = this.t;
    for (const c of this.list) {
      const dx = p.x - c.it.x, dz = p.z - c.it.z, d = Math.hypot(dx, dz); if (d < 50 && !c.tex) this.load(c); else if (d > 75) this.unload(c);
      c.grow = Math.min(1, c.grow + dt * .4); const e = 1 - Math.pow(1 - c.grow, 3); c.hv += ((c === this.hover ? 1 : 0) - c.hv) * Math.min(1, dt * 8);
      c.card.position.y = c.h / 2 + .55 - (1 - e) * (c.h + .7) + Math.sin(this.t * .6 + c.it.x) * .02 + c.hv * .05;
      let w = 0; if (d < 10) { w = Math.atan2(dx, dz) - c.g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)) * (1 - Math.max(0, d - 4) / 6) * .9; } let q = w - c.card.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); c.card.rotation.y += q * Math.min(1, dt * 1.6);
      const near = d < 9 && c.tex; if (near && !c.dots) this.dots(c);
      if (c.dots) { const ed = near && this.canEdit && this.canEdit(c.it), more = near && this.list.length > 1, r = c.card.rotation.y, s = Math.sin(r), k = Math.cos(r), cy = c.card.position.y, grow = Math.min(1, (9 - d) / 2.5); c.dots.forEach((q, i) => { q.o.visible = !!(i === 2 ? ed : more); if (!q.o.visible) return; q.k += ((c === this.hover && this.hoverAct === q.key ? 1 : 0) - q.k) * Math.min(1, dt * 10); q.a.scale.setScalar(q.r * grow * (1 + q.k * .55));
        const x = i === 2 ? CW / 2 - .058 : (i ? 1 : -1) * (CW / 2 + .17), z = i === 2 ? .018 : .01; q.o.rotation.y = r; q.o.position.set(k * x + s * z, i === 2 ? cy + c.h / 2 - .058 : cy + Math.sin(this.t * .8 + c.it.z + i * 2) * .012, -s * x + k * z); }); }
      if (c.th) { const T = c.th, b = Math.sin(this.t * .8 + c.it.z) * .035, x = -T.w / 2, y = c.h / 2 + T.gap + T.h / 2 + b; T.o.position.y = c.card.position.y; T.o.rotation.y = c.card.rotation.y; T.sheet.position.set(x, y, .07); T.sheet.rotation.z = Math.sin(this.t * .55 + c.it.x) * .012;
        v1.set(-CW / 2 + .012, c.h / 2 - .012, .016); { const dx = v1.x - x, dy = v1.y - y, k = .8 / Math.hypot(dx / (T.w / 2), dy / (T.h / 2)); v2.set(x + dx * k, y + dy * k, .06); } const L = v1.distanceTo(v2); T.line.position.copy(v1).add(v2).multiplyScalar(.5); T.line.scale.set(1, L, 1); T.line.quaternion.setFromUnitVectors(UP, v2.sub(v1).normalize()); }
    }
  }
}
