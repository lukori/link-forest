import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { P, DEF, DEBUG, setParam } from './params.js';
import { buildWorld, height, waterAt } from './world.js';
import { ROCK, rockAt, ground, rocks } from './rock.js';
import { Under } from './under.js';
import { Ladder } from './ladder.js';
import { Toad } from './toad.js';
import { Shroom } from './shroom.js';
import { Tramps } from './tramp.js';
import { Cards } from './cards.js';
import { store } from './store.js';
import { UI } from './ui.js';

const $ = id => document.getElementById(id), fail = m => { $('help').textContent = m; document.body.classList.add('loaded'); };
addEventListener('error', e => { if (!window.__f) fail('משהו נתקע בטעינה: ' + e.message); });
const canvas = $('c'); if (!document.createElement('canvas').getContext('webgl2')) fail('הדפדפן הזה לא מציג תלת־ממד');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 1.25); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .1, 900);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
// the last step: alpha 0 (the cards) keeps its own colours, flowers, sky and leaf dots keep part of theirs; everything else goes onto one scale (ink blue, grey green, paper; yellower things lean green; tone=0 is pure black and white), sRGB, soft vignette, grain
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, g: { value: P.grain }, tone: { value: P.tone }, green: { value: P.green }, life: { value: P.life } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t,g,tone,green,life; varying vec2 v;
    vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
    void main(){ vec4 s=texture2D(tDiffuse,v); vec3 c0=clamp(s.rgb,0.,1.); float L=dot(c0,vec3(.2126,.7152,.0722)), l=srgb(vec3(L)).r; vec2 q=v-.5; l*=1.-dot(q,q)*.28;
      float n=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*g; l=clamp(l+n,0.,1.); l=mix(l,l*l*(3.-2.*l),.45); l=pow(l,1.-.13*life);
      vec3 blue=l<.5?mix(vec3(.055,.115,.14),vec3(.40,.53,.54),l*2.):mix(vec3(.40,.53,.54),vec3(.94,.965,.955),l*2.-1.);
      vec3 leaf=l<.5?mix(vec3(.05,.13,.105),vec3(.43,.56,.42),l*2.):mix(vec3(.43,.56,.42),vec3(.945,.965,.92),l*2.-1.);
      float gr=clamp((c0.g-c0.b)/max(L,.002)*1.3,0.,1.); vec3 c=mix(blue,leaf,clamp((.22+gr*.78)*green,0.,1.2));
      c=mix(vec3(l),c,tone); c=max(vec3(0.),mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.+.3*life)); s.a=mix(1.,s.a,min(1.,life+step(s.a,.02))); gl_FragColor=vec4(mix(srgb(c0),c,clamp(s.a,0.,1.)),1.); }` });
composer.addPass(new RenderPass(scene, camera)); composer.addPass(grade);
const world = buildWorld(scene), cards = new Cards(scene, world), tramps = new Tramps(scene, world); rocks(scene, world); cards.keepOff = [...tramps.list, { x: ROCK.x, z: ROCK.z, keep: 14 }]; const toad = new Toad(scene, world), under = new Under(scene), ladder = new Ladder(scene, world), shroom = new Shroom(scene, world);
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 68 : 52; const o = w >= 700 && !document.body.classList.contains('closed') ? 116 : 0; camera.setViewOffset(w, h, o, 0, w, h); world.flies.material.uniforms.uPx.value = ratio * h / 900; }

// ---------- state ----------
const pos = new THREE.Vector3(0, height(0, 3), 3); let wade = 0, sink = 0, still = 0, diving = false, cy = 0, cp = .06, speed = 0, side = 0, glide = 0, glideX = 0, turn = 0, squeeze = 0, bob = 0, air = 0, airV = 0, sprint = 0, jump = null, climb = null, hop = null, knee = 0, kneeV = 0, drift = null, t = 0, tall = null, runT = 0, soarT = 0, soar = 0;   // runT: seconds of running on and on; soar: how high that has lifted you   // tall: seconds since you stepped on the mushroom
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const keys = new Set(), joy = { x: 0, y: 0 }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
const wide = () => Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect * (1 - 2 * (camera.view ? camera.view.offsetX : 0) / innerWidth));   // half the visible width, without the list
const frog = () => toad.call(pos, cy, wide(), camera.fov * Math.PI / 360 - cp);   // F, or a double tap on empty ground, calls a frog
let lastF = -1e9, lastTap = null, tw = null, tw2 = 0;
// T, or a double tap with two fingers on a phone: straight to the foot of the ladder tree
const toLadder = () => { if (!ladder.t) return; const L = ladder, f = L.stand(L.g0); travel(f.x + L.side.x * 1.6, f.z + L.side.z * 1.6, Math.atan2(L.side.x, L.side.z), .12); };
const begin = () => { document.body.classList.add('go'); drift = null; };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { ui.closeAll(); return; }
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || ui.modal() || e.metaKey || e.ctrlKey) return;
  if (K[e.code]) { keys.add(K[e.code]); e.preventDefault(); begin(); }
  if (!e.repeat && e.code === 'KeyF') { const n = performance.now(); if (n - lastF < 450 && toad.on) toad.dress(true); else frog(); lastF = n; }   // F F quickly: the frog that comes is the crowned one
  if (!e.repeat && e.code === 'KeyT') toLadder();
  if (!e.repeat && e.code === 'KeyM') shroom.call(pos, cy, cards);   // M: the mushroom, in front of you
  if (!e.repeat && e.code === 'Enter' && e.target.tagName !== 'BUTTON') { const c = cards.nearest(pos, 5.5); if (c) ui.openItem(c.it); }
});
addEventListener('keyup', e => keys.delete(K[e.code])); addEventListener('blur', () => keys.clear());
// the forest carries you to a card; any key or drag lets go
function goTo(c) {
  const S = cards.stand(c), a = c.it.rot || 0; travel(c.it.x + Math.sin(a) * S.d, c.it.z + Math.cos(a) * S.d, a, S.p); }
function travel(x, z, a, pe) { document.body.classList.add('go'); climb = hop = null; if (jump) { delete jump.t.hold; jump = null; world.clearAir = 1; } const d = Math.hypot(x - pos.x, z - pos.z);
  const off = []; if (d > 1) { const ux = (x - pos.x) / d, uz = (z - pos.z) / d; for (const o of [{ x: ROCK.x, z: ROCK.z, r: ROCK.r + 1.5, w: 10, e: 6 }, ...cards.list.map(q => ({ x: q.it.x, z: q.it.z, r: 1.7, w: 2.2, e: 2 }))]) {
    const s = (o.x - pos.x) * ux + (o.z - pos.z) * uz, l = (o.x - pos.x) * -uz + (o.z - pos.z) * ux, far = p => Math.hypot(p.x - o.x, p.z - o.z) > o.r - 1; if (s > 0 && s < d && Math.abs(l) < o.r && far(pos) && far({ x, z })) { const a = (o.r - Math.abs(l)) * (l > 0 ? -1 : 1); off.push({ x: -uz * a, z: ux * a, s: s / d, k: o.w, w: Math.min(.3, o.e / d) }); } } }   // around the boulder and other cards, not through them
  drift = { off, pe, x0: pos.x, z0: pos.z, x, z, y0: cy, p0: cp, go: d > 4 ? Math.atan2(pos.x - x, pos.z - z) : cy, end: a, d, k: 0, T: calm ? .01 : Math.min(P.travel, .9 + d * .028) }; speed = side = glide = glideX = 0;
}
// ---------- pointer ----------
const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), ptr = new Map();
const aim = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); return cards.pick(ray); };
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); const now = performance.now(); if (e.pointerType === 'touch') tw = ptr.size === 1 && [...ptr.values()].every(q => now - q.t0 < 220) ? { t: now, ok: true } : ptr.size ? null : tw; ptr.set(e.pointerId, { t0: now, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, stick: e.pointerType === 'touch' && ![...ptr.values()].some(q => q.stick) }); if (document.activeElement) document.activeElement.blur(); });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const h = aim(e); cards.hover = h && h.d < 40 ? h.card : null; cards.hoverAct = h && h.act; canvas.style.cursor = cards.hover ? 'pointer' : ''; } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy); if (p.moved > 6) begin();
  if (p.stick) { if (p.moved > 4) { glide = Math.max(-6, Math.min(9, glide - dy * .055)); glideX = Math.max(-2.6, Math.min(2.6, glideX + dx * .02 * P.turn / 1.3)); } }   // like two fingers on a trackpad: a swipe pushes you on and fades else if (p.moved > 4) { cy += dx * .003; cp = Math.max(-1.1, Math.min(.9, cp - dy * .0023)); }
});
const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.stick) joy.x = joy.y = 0;
  if (tw) { if (p.moved > 12) tw.ok = false; if (!ptr.size) { const n = performance.now(); if (tw.ok && n - tw.t < 400) { if (n - tw2 < 600) { tw2 = 0; toLadder(); } else tw2 = n; } tw = null; } return; }   // a two-finger tap is not a card tap
  if (p.moved < 7 && e.type === 'pointerup') { const h = aim(e); if (h) { if (h.act === 'edit' && h.d < 12) ui.edit(h.card.it); else if (h.act && h.act !== 'edit' && h.d < 12) { const n = cards.beside(h.card, h.act === 'next' ? 1 : -1); if (n) goTo(n); } else if (h.d < 12) ui.openItem(h.card.it); else goTo(h.card); lastTap = null; } else { const n = performance.now(); if (lastTap && n - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 45) { frog(); lastTap = null; } else lastTap = { t: n, x: e.clientX, y: e.clientY }; } } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); begin(); if (ui.modal()) return; const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY), m = (e.deltaMode === 1 ? 16 : 1) * (e.webkitDirectionInvertedFromDevice ? -1 : 1); if (ay > ax * .5) glide = Math.max(-6, Math.min(9, glide - e.deltaY * m * .022)); if (ax > ay * .5) glideX = Math.max(-2.6, Math.min(2.6, glideX + e.deltaX * m * .0165 * P.turn / 1.3)); }, { passive: false });

if (matchMedia('(hover:none)').matches) $('help').textContent = 'להחליק למעלה ללכת, לצדדים להסתובב';
cards.canEdit = it => ui.canEdit(it);
const ui = new UI({ store, cards, goTo,
  async plant(form) { const [x, z] = cards.spot(pos.x - Math.sin(cy) * 4, pos.z - Math.cos(cy) * 4), it = await store.add({ ...form, x, z, rot: Math.atan2(pos.x - x, pos.z - z) }); document.body.classList.add('go'); const c = cards.add(it, true); ui.refresh(); goTo(c); },
  async change(old, form) { const it = await store.update(old, form); cards.change(it); ui.refresh(); },
  async remove(id) { await store.remove(id); cards.remove(id); ui.refresh(); } });

// the trampoline: press down, up and slow almost to a stop, the same way back, landing beside it
// the trampoline throws you somewhere else: beside a card picked at random, far from this one (or just beside it when there is no card)
function startLeap(T) { const far = cards.list.filter(c => Math.hypot(c.it.x - T.x, c.it.z - T.z) > 15), pool = far.length ? far : cards.list, c = pool[Math.floor(Math.random() * pool.length)], H = calm ? Math.min(2, P.jump) : P.jump, tilt = calm ? 0 : 1;
  if (c) { const S = cards.stand(c), a = c.it.rot || 0; if (!c.tex) cards.load(c); jump = { t: T, k: 0, y: 0, up: 0, x0: pos.x, z0: pos.z, x: c.it.x + Math.sin(a) * S.d, z: c.it.z + Math.cos(a) * S.d, H, tilt, yaw: wrap(a - cy), yd: 0, p0: cp, pe: S.p, card: c, go: [.12, 1.92], turn: [.3, 1.8] }; }
  else { const [x, z] = tramps.beside(T, cy, world, cards); jump = { t: T, k: 0, y: 0, up: 0, x0: pos.x, z0: pos.z, x, z, H, tilt, yaw: 0, yd: 0, go: [.75, 1.95], turn: [.1, 1] }; }
  jump.flip = T.flip && !calm; jump.fa = 0; tramps.armed = false; speed = side = glide = glideX = turn = sprint = 0; T.hold = 0; }
function leap(dt) {
  const J = jump, PRE = .26, T = P.jumptime; J.k += dt; const s = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
  if (J.k < PRE) { const q = J.k / PRE; J.y = -.34 * Math.sin(q * Math.PI * .75) / Math.sin(Math.PI * .5); pos.x += (J.t.x - pos.x) * Math.min(1, dt * 9); pos.z += (J.t.z - pos.z) * Math.min(1, dt * 9); J.t.hold = Math.max(0, -J.y); J.x0 = pos.x; J.z0 = pos.z; J.y0 = J.y; return 0; }
  if (J.t.hold !== undefined) { delete J.t.hold; J.up = 1; }
  const u = (J.k - PRE) / T, w = Math.abs(1 - u); if (u >= 2) { pos.x = J.x; pos.z = J.z; jump = null; J.up = 0; kneeV = -2.6; world.clearAir = 1; return 0; }
  J.fa = J.flip ? 6.2832 * s(.3, 1.55, u) : 0;   // the yellow trampoline: one full forward somersault while in the air
  J.y = J.H * (1 - Math.pow(w, 2.2)) + J.y0 * Math.max(0, 1 - u * 6) + .3 * Math.max(0, 1 - u); const e = s(J.go[0], J.go[1], u); pos.x = J.x0 + (J.x - J.x0) * e; pos.z = J.z0 + (J.z - J.z0) * e;
  { const y = J.yaw * s(J.turn[0], J.turn[1], u); if (J.card) cp = J.p0 + (J.pe - J.p0) * s(.9, 1.9, u); cy += y - J.yd; J.yd = y; } const look = s(.18, .85, u) * (1 - s(1.1, 1.85, u)) * J.tilt; world.clearAir = 1 - .62 * s(.2, .9, u) * (1 - s(1.1, 1.8, u)); return look;
}
// the ladder: forward climbs, back climbs down; keep going at the top and you jump down past the tree
function climbStep(dt, v) {
  if (hop) { const H = hop; H.k += dt / 1.15; const u = Math.min(1, H.k), e = u * u * (3 - 2 * u); pos.x = H.x0 + (H.x1 - H.x0) * e; pos.z = H.z0 + (H.z1 - H.z0) * e; pos.y = H.y0 + (H.y1 - H.y0) * u * u + 3.2 * u * (1 - u); if (u >= 1) { hop = null; kneeV = -3.2; } return; }
  const C = climb, g = ladder.g0, H = ladder.top - g; C.h = Math.max(-.01, Math.min(H, C.h + v * dt * P.climb)); if (C.h <= 0 && v < -.2) { climb = null; return; }
  const f = ladder.stand(g + C.h), k = Math.min(1, dt * 8); pos.x += (f.x - pos.x) * k; pos.z += (f.z - pos.z) * k; pos.y += (g + Math.max(0, C.h) - pos.y) * k;
  if (C.h >= H - .01 && !C.up) { C.up = 1; C.wait = 1.2; C.top = 0; speed = 0; } if (C.h < H - .3) C.up = 0;   // arriving at the top stops you
  if (C.up && C.wait > 0) { C.wait -= dt; glide = 0; }   // for a moment: the trackpad's leftover glide is swallowed, so you can reach for the tile
  else if (C.up) { C.top = v < -.2 ? 0 : (C.top + Math.max(0, v) * dt) * Math.exp(-dt * 1.2); }   // then a real push forward (keys, or a forward swipe) adds up to the jump
  if (C.top > 1.6) { const L = ladder.landing(); hop = { k: 0, x0: pos.x, z0: pos.z, y0: pos.y, x1: L.x, z1: L.z, y1: L.y }; climb = null; }
}
function step(dt) {
  t += dt; let v = 0, want = 0, look = 0; tramps.update(dt);
  if (jump) { look = leap(dt); }
  else if (drift) {
    const D = drift; D.k = Math.min(1, D.k + dt / D.T); const e = D.k * D.k * D.k * (D.k * (D.k * 6 - 15) + 10), s = (a, b) => { const q = Math.max(0, Math.min(1, (D.k - a) / (b - a))); return q * q * (3 - 2 * q); };
    pos.x = D.x0 + (D.x - D.x0) * e; pos.z = D.z0 + (D.z - D.z0) * e; for (const o of D.off) { const q = (e - o.s) * D.d / o.k, b = Math.exp(-q * q) * Math.min(1, e / o.w) * Math.min(1, (1 - e) / o.w); pos.x += o.x * b; pos.z += o.z * b; } const a = D.y0 + wrap(D.go - D.y0) * s(0, .4); cy = a + wrap(D.end - a) * s(.5, 1); cp = D.p0 + (D.pe - D.p0) * s(0, .6); v = 1.5 * Math.sin(D.k * Math.PI); want = D.k < .58 ? Math.min(1, D.d / 16) : 0; if (D.k >= 1) drift = null;
  } else {
    const on = !ui.modal(), k = n => on && keys.has(n) ? 1 : 0, top = (sprint = on && joy.y < -.9 ? Math.min(1, sprint + dt / 1.6) : 0, k('run') ? P.run : P.walk + (P.run - P.walk) * sprint), fx = k('f') - k('b') + (on ? -joy.y : 0), sx = k('r') - k('l'), tn = k('tr') - k('tl') + (on ? joy.x * .7 : 0);
    turn += (tn - turn) * Math.min(1, dt * 5); cy -= (turn * P.turn + glideX) * dt; speed += (fx * top - speed) * Math.min(1, dt * 3.5); side += (sx * top * .8 - side) * Math.min(1, dt * 3.5); glide *= Math.exp(-dt * 1.8); glideX *= Math.exp(-dt * 5); v = speed + glide; const lat = side; { const q = Math.max(0, Math.min(1, (v - P.walk * 1.1) / Math.max(1, P.run * .92 - P.walk * 1.1))); want = q * q * (3 - 2 * q); }
    if (climb || hop) { want = 0; climbStep(dt, v); } else {
    const s = Math.sin(cy), c = Math.cos(cy), ox = pos.x, oz = pos.z, go = Math.hypot(v, lat) * dt; pos.x += (-s * v + c * lat) * dt; pos.z += (-c * v - s * lat) * dt; world.collide(pos, .25 - squeeze); { const g0 = ground(ox, oz), dx = pos.x - ox, dz = pos.z - oz, l = Math.hypot(dx, dz); if (l > 1e-4 && rockAt(pos.x, pos.z) > height(pos.x, pos.z)) { const up = Math.max(0, (ground(pos.x, pos.z) - g0) / l), k = Math.max(.24, 1 / (1 + up * .85)); pos.x = ox + dx * k; pos.z = oz + dz * k; } }   // climbing is slower the steeper it is
   
    squeeze = go > .01 && rockAt(pos.x, pos.z) < height(pos.x, pos.z) && Math.hypot(pos.x - ox, pos.z - oz) < go * .5 ? Math.min(.75, squeeze + dt * 1.6) : Math.max(0, squeeze - dt * .4);   // stuck against trunks: slip between them
    if (ladder.near(pos, cy) && v > .3) climb = { h: 0, top: 0 }; }
  }
  if (!jump && !drift && !climb && !hop) { const T = tramps.under(pos); if (T) startLeap(T); }
  if (!climb && !hop) { const want = (Math.max(ground(pos.x, pos.z) + (jump && jump.up > 0 ? 0 : tramps.rise(pos)), waterAt(pos.x, pos.z)) - pos.y) * Math.min(1, dt * 8); pos.y += jump ? want : Math.max(-9 * dt, want); } const m = Math.min(1, Math.hypot(v, side) / 3); bob += dt * 4.2 * m;
  // walking through a lake nothing changes; out in it and away from floating cards, wade counts how far in you are
  { const deep = waterAt(pos.x, pos.z) - ground(pos.x, pos.z), w = !jump && !drift && !climb && !hop && deep > .2 && !cards.nearest(pos, 6.5) ? Math.min(1, (deep - .2) / .5) : 0; wade += (w - wade) * Math.min(1, dt * (w > wade ? 1.6 : 2.4));
    // standing still out in the water long enough, you sink; walking on under water until the lake gets shallow, then you come up
    if (!diving) { still = w > .85 && Math.abs(speed + glide) < .4 && Math.abs(side) < .4 ? still + dt : 0; if (still > P.dive && !calm) diving = true; } else if (deep < .55 || jump || drift) { diving = false; still = 0; }
    sink += ((diving ? 1 : 0) - sink) * Math.min(1, dt * P.sinkv * (diving ? 1 : 1.5)); }
  // speed lifts you a little off the ground; stopping lets you down (a soft spring without bounce)
  // running on and on (more than soart seconds): you start rising, higher and higher, nearly to the treetops; stop and you come down
  { const free = !jump && !drift && !climb && !hop && !ui.modal() && !calm; runT = free && v > 2 ? runT + dt : 0; soarT = runT > P.soart ? Math.min(P.soar, soarT + P.soarv * dt) : 0; soar += (soarT - soar) * Math.min(1, dt * (soarT > soar ? 2.5 : 1.1)); }
  const up = (calm ? 0 : want * P.lift), w = (up > air ? P.rise : P.fall) * (drift ? 1.9 : 1), sd = Math.exp(-w * dt), sx2 = air - up, tmp = (airV + w * sx2) * dt; airV = (airV - w * tmp) * sd; air = up + (sx2 + tmp) * sd; if (air < 0) air = airV = 0; const fl = Math.min(1, air / 1.2);
  // the mushroom: step on it and you grow nearly to the treetops, stay up there a few seconds, then shrink back
  if (shroom.update(dt, pos, !jump && !drift && !climb && !hop)) tall = 0; let G = 0; if (tall !== null) { tall += dt; const UP = 1.1, DOWN = 1.6, e = q => q * q * (3 - 2 * q); G = tall < UP ? e(tall / UP) : tall < UP + P.growtime ? 1 : tall < UP + P.growtime + DOWN ? 1 - e((tall - UP - P.growtime) / DOWN) : (tall = null, 0); }
  camera.position.set(pos.x, pos.y + P.eye + G * P.grow + soar + air + knee + (jump ? jump.y : 0) + Math.sin(t * 1.1) * .05 * fl + Math.sin(bob) * .025 * m * (1 - fl) + Math.sin(t * .7) * .008, pos.z); { const wl = waterAt(pos.x, pos.z); if (sink > .001 && wl > -90) { const y = Math.min(wl - .32, ground(pos.x, pos.z) + 1) + Math.sin(t * .9) * .03; camera.position.y += (y - camera.position.y) * sink; } } kneeV += (-knee * 130 - kneeV * 15) * dt; knee += kneeV * dt; camera.rotation.set(cp - G * P.growlook - .2 * soar / Math.max(1, P.soar) - (jump ? jump.fa : 0) + (-P.tilt - cp) * look - air * .022 + knee * .25 + Math.sin(t * .5) * .0015, cy, 0, 'YXZ');
  toad.update(dt, pos, cy, wide(), !jump && !drift && Math.abs(v) < 2.5);
  { const k = camera.position.y > waterAt(pos.x, pos.z) + .02 ? 0 : sink; world.under = k; under.update(dt, pos, k); }   // once your eyes are above the surface, the water looks like it does from outside
  ladder.sign(camera, climb ? Math.max(0, Math.min(1, (climb.h - (ladder.top - ladder.g0) + 1.2) / .8)) : 0, dt);
  world.update(dt, pos, camera); cards.update(dt, pos); grade.uniforms.t.value = t; grade.uniforms.g.value = P.grain; grade.uniforms.tone.value = P.tone; grade.uniforms.green.value = P.green; grade.uniforms.life.value = P.life;
}
let last = performance.now(), slow = 0, fps = 60, fn = 0;
function frame(now) { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; fps += (1 / Math.max(.004, raw) - fps) * .05;
  if (raw < .12 && !document.hidden) { slow = raw > 1 / 42 ? slow + raw : Math.max(0, slow - raw); if (slow > 2.5 && ratio > .85) { ratio = Math.max(.85, ratio * .82); slow = 0; resize(); } }   // weak machine: fewer pixels
  step(Math.min(.05, raw)); renderer.info.reset(); renderer.shadowMap.needsUpdate = fn++ % 3 === 0; composer.render(); }
if (DEBUG) {
  const el = $('debug'); el.hidden = false; const out = document.createElement('div'); el.append(out);
  for (const k in DEF) { const r = document.createElement('div'), n = document.createElement('span'), show = () => n.textContent = k + ' ' + P[k]; for (const d of [-1, 1]) { const b = document.createElement('button'); b.textContent = d < 0 ? '−' : '+'; b.onclick = () => { setParam(k, d); show(); }; r.append(b); } r.append(n); show(); el.append(r); }
  const b = document.createElement('button'); b.textContent = 'copy link'; b.onclick = () => navigator.clipboard.writeText(location.href); el.append(b); setInterval(() => out.textContent = `fps ${fps.toFixed(0)} · px ${ratio.toFixed(2)} · tris ${renderer.info.render.triangles / 1e3 | 0}k`, 500);
}
window.__f = { toad, pos, cards, step, ui, goTo, tramps, get jump() { return jump; }, ladder, shroom, get tall() { return tall; }, set(o) { drift = null; if ('cy' in o) cy = o.cy; if ('cp' in o) cp = o.cp; if ('x' in o) { pos.x = o.x; pos.z = o.z; pos.y = ground(o.x, o.z); } }, get state() { return { soar, runT, sink, diving, wade, air, v: speed + glide, x: pos.x, z: pos.z, cy, fps, ratio, drift: !!drift, climb: climb && climb.h, hop: !!hop }; } };
addEventListener('resize', resize); resize();
await Promise.all(['600 40px Assistant', '400 30px Assistant'].map(x => document.fonts.load(x, 'אבג abc')));
try { for (const it of await store.list()) cards.add(it); } catch (e) { $('help').textContent = e.message; } { const k = ladder.place(cards, cards.keepOff); if (k) cards.keepOff.push(k); } { const k = shroom.place(cards, cards.keepOff); if (k) cards.keepOff.push(k); } ui.refresh(); ui.ready();
step(.016); requestAnimationFrame(frame); document.body.classList.add('loaded');
