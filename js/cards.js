// A card is a sheet of white paper standing in the forest: picture, title, a few words. Its height follows its content.
import * as THREE from 'three';
import { height, lakeNear } from './world.js';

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
// thoughts: a yellow rounded note whose size follows the text, floating above the card's left half, tied by a thin black line to the corner
const TS = CW / TW, LH = 45, TP = 34, RAD = .13, GAP = .3;
function drawThoughts(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '400 33px ' + FONT, R = 1.5; g.font = F;
  const max = Math.min(640, Math.max(230, Math.sqrt(g.measureText(text).width * LH * 1.7))), ls = text.split(/\n+/).flatMap(p => wrap(g, p.trim(), max, 22)).filter(Boolean).slice(0, 22), w = Math.ceil(Math.max(...ls.map(l => g.measureText(l).width))) + TP * 2, h = ls.length * LH + TP * 2 - 8;
  c.width = w * R; c.height = h * R; g.scale(R, R); g.fillStyle = '#f9ebab'; g.fillRect(0, 0, w, h); g.font = F; g.fillStyle = '#1b1a14'; g.textBaseline = 'top'; const r = heb(text); g.direction = r ? 'rtl' : 'ltr'; g.textAlign = r ? 'right' : 'left'; ls.forEach((l, i) => g.fillText(l, r ? w - TP : TP, TP + i * LH)); return { c, w: w * TS, h: h * TS };
}
function rounded(w, h) {
  const s = new THREE.Shape(), r = Math.min(RAD, h / 2.4), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g;
}
const own = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = fF;'); }; return m; };   // alpha tells the grade to leave it alone, except for mist
const back = own(new THREE.MeshBasicMaterial({ color: 0xe6d692, side: THREE.BackSide })), thread = own(new THREE.MeshBasicMaterial({ color: 0x000000 })), rod = new THREE.CylinderGeometry(.0042, .0042, 1, 5), UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const box = new THREE.BoxGeometry(1, 1, .025), plane = new THREE.PlaneGeometry(1, 1), side = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });

export class Cards {
  constructor(scene, world) { this.scene = scene; this.world = world; this.list = []; this.hover = null; this.t = 0; }
  byId(id) { return this.list.find(c => c.it.id === id); }
  spot(x, z) { for (let r = 0; r < 60; r += .9) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * 6.283 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.hypot(px, pz) < 142 && !lakeNear(px, pz, 1.1) && this.list.every(c => Math.hypot(c.it.x - px, c.it.z - pz) > 5)) return [px, pz]; } return [x, z]; }
  add(it, fresh) {
    const g = new THREE.Group(); g.position.set(it.x, height(it.x, it.z), it.z); g.rotation.y = it.rot || 0;
    const card = new THREE.Group(), paper = new THREE.Mesh(box, side), fm = own(new THREE.MeshBasicMaterial({ color: 0xffffff })), front = new THREE.Mesh(plane, fm);
    front.position.z = .0145; paper.castShadow = true; card.add(paper, front); g.add(card); this.scene.add(g);
    this.world.clear(it.x, it.z, 2); this.world.clear(it.x + Math.sin(g.rotation.y) * 2.8, it.z + Math.cos(g.rotation.y) * 2.8, 2); this.world.solids.push({ x: it.x, z: it.z, r: .6, card: it.id });
    if (it.thoughts) { const s = Math.sin(g.rotation.y), k = Math.cos(g.rotation.y); this.world.clear(it.x - k * 1.5, it.z + s * 1.5, 1.5); this.world.clear(it.x + s * 4.4, it.z + k * 4.4, 1.8); }
    const c = { it, g, card, fm, th: null, h: CW * .9, tex: null, grow: fresh ? 0 : 1, hv: 0 }; paper.userData.card = front.userData.card = c; this.size(c); this.list.push(c); return c;
  }
  size(c) { c.card.scale.set(CW, c.h, 1); }
  note(c) {
    const T = drawThoughts(c.it.thoughts), m = own(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(T.c) })); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8;
    const o = new THREE.Group(), geo = rounded(T.w, T.h), a = new THREE.Mesh(geo, m), b = new THREE.Mesh(geo, back), line = new THREE.Mesh(rod, thread); a.userData.card = b.userData.card = c; const sheet = new THREE.Group(); sheet.add(a, b); o.add(sheet, line); c.g.add(o); c.th = { o, sheet, line, m, geo, w: T.w, h: T.h };
  }
  // where to stand so that the card (and its thoughts) fit in view
  stand(c) { if (!c.it.thoughts) return { d: 4.2, p: .02 }; if (!c.th) { this.load(c); } const top = c.h + .55 + GAP + c.th.h, d = Math.min(6.4, Math.max(4.4, top * 1.22)); return { d, p: Math.max(0, Math.atan((top * .52 - 1.65) / d)) }; }
  remove(id) { const c = this.byId(id); if (!c) return; this.unload(c); this.scene.remove(c.g); this.list = this.list.filter(x => x !== c); this.world.solids = this.world.solids.filter(s => s.card !== id); }
  paint(c, img) { const cv = draw(c.it, img); if (c.tex) c.tex.dispose(); const t = c.tex = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; c.fm.map = t; c.fm.needsUpdate = true; c.h = CW * cv.height / TW; this.size(c); }
  load(c) { this.paint(c); if (c.it.thoughts && !c.th) this.note(c); if (c.it.img) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (c.tex) this.paint(c, im); }; im.src = c.it.img; } }
  unload(c) { if (!c.tex) return; if (c.th) { c.g.remove(c.th.o); c.th.m.map.dispose(); c.th.m.dispose(); c.th.geo.dispose(); c.th = null; } c.tex.dispose(); c.tex = c.fm.map = null; c.fm.needsUpdate = true; }
  pick(ray) { const o = []; for (const c of this.list) if (c.tex) o.push(...c.card.children, ...(c.th ? c.th.sheet.children : [])); const h = ray.intersectObjects(o, false)[0]; return h ? { card: h.object.userData.card, d: h.distance } : null; }
  nearest(p, max) { let b = null, bd = max; for (const c of this.list) { const d = Math.hypot(c.it.x - p.x, c.it.z - p.z); if (d < bd) { bd = d; b = c; } } return b; }
  update(dt, p) {
    this.t += dt;
    for (const c of this.list) {
      const dx = p.x - c.it.x, dz = p.z - c.it.z, d = Math.hypot(dx, dz); if (d < 50 && !c.tex) this.load(c); else if (d > 75) this.unload(c);
      c.grow = Math.min(1, c.grow + dt * .4); const e = 1 - Math.pow(1 - c.grow, 3); c.hv += ((c === this.hover ? 1 : 0) - c.hv) * Math.min(1, dt * 8);
      c.card.position.y = c.h / 2 + .55 - (1 - e) * (c.h + .7) + Math.sin(this.t * .6 + c.it.x) * .02 + c.hv * .05;
      let w = 0; if (d < 10) { w = Math.atan2(dx, dz) - c.g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)) * (1 - Math.max(0, d - 4) / 6) * .9; } let q = w - c.card.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); c.card.rotation.y += q * Math.min(1, dt * 1.6);
      if (c.th) { const T = c.th, b = Math.sin(this.t * .8 + c.it.z) * .035, x = -T.w / 2, y = c.h / 2 + GAP + T.h / 2 + b; T.o.position.y = c.card.position.y; T.o.rotation.y = c.card.rotation.y; T.sheet.position.set(x, y, .07); T.sheet.rotation.z = Math.sin(this.t * .55 + c.it.x) * .012;
        v1.set(-CW / 2 + .012, c.h / 2 - .012, .016); v2.set(Math.max(-T.w * .72, -CW / 2 - .1), y - T.h / 2 + .02, .06); const L = v1.distanceTo(v2); T.line.position.copy(v1).add(v2).multiplyScalar(.5); T.line.scale.set(1, L, 1); T.line.quaternion.setFromUnitVectors(UP, v2.sub(v1).normalize()); }
    }
  }
}
