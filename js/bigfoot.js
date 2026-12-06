// Once in a long while (every 5-8 minutes) a shy bigfoot leans out from behind a cypress in front of you,
// looks for a moment, leans back and is gone. Not scary: soft brown fur, a calm face. B calls him right away.
import * as THREE from 'three';
import { lakeNear } from './world.js';
import { ground } from './rock.js';
import { P } from './params.js';
// faceted like the frog: every part is the hull of a handful of points
const hull = pts => { const T = [], n = pts.length, v = pts.map(p => new THREE.Vector3(...p)), a = new THREE.Vector3(), b = new THREE.Vector3(), N = new THREE.Vector3(), o = v.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { N.crossVectors(a.subVectors(v[j], v[i]), b.subVectors(v[k], v[i])); if (N.length() < 1e-7) continue; N.normalize(); let p = 0, m = 0; for (const q of v) { const d = a.subVectors(q, v[i]).dot(N); if (d > 1e-5) p++; else if (d < -1e-5) m++; } if (p && m) continue; T.push(a.subVectors(o, v[i]).dot(N) > 0 ? [v[i], v[k], v[j]] : [v[i], v[j], v[k]]); } return T; };
const both = l => l.flatMap(([x, y, z]) => x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]);
const ring = (c, d, r, n = 6) => { const u = new THREE.Vector3(1, 0, 0).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u); return [...Array(n)].map((_, i) => { const a = i / n * 6.283, q = new THREE.Vector3(...c).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); return [q.x, q.y, q.z]; }); };
const bone = (a, b, ra, rb) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); return [...ring(a, d, ra), ...ring(b, d, rb)]; };
const ball = (c, r, sx = 1, sy = 1, sz = 1) => { const g = new THREE.IcosahedronGeometry(r, 0).attributes.position, e = []; for (let i = 0; i < g.count; i++) { const q = [c[0] + g.getX(i) * sx, c[1] + g.getY(i) * sy, c[2] + g.getZ(i) * sz]; if (!e.some(s => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) < 1e-3)) e.push(q); } return e; };
// facing +z, feet on the ground, hips at 1 m; the upper body is a part of its own so it can lean out from the hips
function body(upper) {
  const P3 = [], C = [], fur = [.30, .175, .085], dark = [.19, .11, .055], skin = [.36, .26, .2], eye = [.03, .022, .02]; let sd = upper ? 7 : 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const add = (pts, col, mirror) => { for (const m of mirror ? [1, -1] : [1]) for (const t of hull(pts.map(p => [p[0] * m, p[1], p[2]]))) { const k = .84 + .26 * rnd(); for (const q of t) { P3.push(q.x, q.y - (upper ? 1 : 0), q.z); const lo = .8 + .2 * Math.min(1, q.y / 1.6); C.push(col[0] * k * lo, col[1] * k * lo, col[2] * k * lo); } } };
  if (upper) {
    add(both([[.2, .98, .12], [.22, .98, -.13], [.3, 1.3, .2], [.3, 1.3, -.17], [.37, 1.6, .17], [.35, 1.64, -.21], [.42, 1.79, .04], [.29, 1.88, -.13], [.17, 1.9, .08], [0, 1.96, -.16], [0, 1.38, .27], [0, .98, .14], [0, .98, -.15], [0, 1.64, .23]]), fur);   // a big soft barrel of a body
    add(both([[.13, 1.88, .06], [.15, 1.97, -.02], [.14, 2.1, .02], [.12, 2.2, -.05], [.08, 1.92, .17], [.11, 2.1, .15], [.06, 2.26, .01], [.06, 2.0, -.12]]).concat([[0, 2.35, -.05], [0, 1.9, .2], [0, 2.03, -.14]]), fur);   // the head, a little pointed on top
    add(both([[.095, 2.13, .17], [.1, 2.03, .19], [.065, 1.94, .2], [.03, 2.07, .235]]).concat([[0, 2.15, .2], [0, 1.925, .225], [0, 2.02, .245], [0, 2.06, .25]]), skin);   // a calm face
    add(both([[.11, 2.15, .19], [.035, 2.165, .225], [.1, 2.185, .14]]).concat([[0, 2.16, .225]]), dark);   // the brow
    add(ball([.052, 2.11, .215], .02), eye, true);
    add(bone([.4, 1.76, 0], [.5, 1.36, .02], .12, .1), fur, true); add(bone([.5, 1.36, .02], [.51, .96, .1], .1, .08), fur, true);   // long arms
    add(ball([.51, .87, .12], .07, .8, 1.2, 1), dark, true);
  } else {
    add(bone([.16, 1.06, 0], [.19, .56, .03], .17, .13), fur, true); add(bone([.19, .56, .03], [.2, .1, 0], .13, .1), fur, true);
    add([[.11, 0, -.09], [.29, 0, -.09], [.09, 0, .3], [.31, 0, .3], [.13, .15, -.07], [.27, .15, -.07], [.12, .07, .22], [.28, .07, .22]], dark, true);   // big feet
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
// how wide a cypress is at height y (its profile in world.js, times its own scale)
const sm2 = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, prof = t => Math.pow(Math.sin(Math.PI * Math.min(1, .1 + t * .9)), .62) * (1 - t * .42) * (.3 + .7 * sm2(-.01, .13, t)) * (t > .9 ? (1 - t) * 8 + .18 : 1);
const girth = (t, y) => { const e = t.m.elements; return .95 * Math.hypot(e[0], e[1], e[2]) * prof((y - .3) / (9.7 * e[5])); };
const SIZE = 1.12;   // about 2.6 m tall
const OUT = 1.3, HOLD = 2.6, IN = 1.1, sm = x => x * x * (3 - 2 * x);
export class Bigfoot {
  constructor(scene, world) {
    this.world = world; this.on = false; this.next = P.bigfoot * (1 + .6 * Math.random());
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.customProgramCacheKey = () => 'bigfoot'; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.3,1.,fF);'); };   // keeps his brown (the grade would turn it green)
    this.clip = new THREE.Plane(); m.clippingPlanes = [this.clip];   // only what sticks out past the trunk is drawn: a cypress is thin near the ground, so the rest of him could never really hide
    this.g = new THREE.Group(); this.g.scale.setScalar(SIZE); this.g.visible = false; scene.add(this.g); this.up = new THREE.Group(); this.up.position.y = 1; this.g.add(this.up);
    for (const [k, o] of [[false, this.g], [true, this.up]]) { const b = new THREE.Mesh(body(k), m); b.castShadow = false; o.add(b); }
    this.f = new THREE.Vector3();
  }
  // a wide cypress ahead, 6-13 m away, with nothing between you and it; he stands just behind it
  start(cam) {
    const C = cam.position, f = cam.getWorldDirection(this.f); f.y = 0; f.normalize(); const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.min(cam.aspect, 1.6)) * .55, T = this.world.trees, S = this.world.solids || [];
    const ok = t => { if (t.pine || !t.ok || t.m.elements[5] < .55) return null; const R = girth(t, 1.7); if (R < .38) return null; const dx = t.x - C.x, dz = t.z - C.z, d = Math.hypot(dx, dz); if (d < 6 || d > 13) return null; const ux = dx / d, uz = dz / d; if (Math.acos(Math.max(-1, Math.min(1, ux * f.x + uz * f.z))) > half) return null;
      const b = R + .55, x = t.x + ux * b, z = t.z + uz * b; if (lakeNear(x, z, 1.05) || Math.abs(ground(x, z) - ground(t.x, t.z)) > .6 || S.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .6)) return null;
      for (const q of T) { if (q === t || !q.ok) continue; const ex = q.x - C.x, ez = q.z - C.z, a = ex * ux + ez * uz; if (a < 1.5 || a > d - .3) continue; const l = (ex * uz - ez * ux) * this.s0, k = a / d; if (l + q.r * .8 > 0 && l - q.r * .8 < (R * 1.1 + .6) * k) return null; }   // nothing in the line of sight to where his head comes out
      return { t, x, z, d, R, ux, uz }; };
    let L = []; for (const s0 of Math.random() < .5 ? [1, -1] : [-1, 1]) { this.s0 = s0; L = T.map(ok).filter(Boolean); if (L.length) break; } if (!L.length) return false; const c = L[Math.floor(Math.random() * L.length)];
    this.s = -this.s0; const e = c.R * (c.d + c.R + .55) / c.d; this.lean = Math.asin(Math.min(.75, (e + .12) / (1.12 * SIZE))); this.slide = .05;   // he leans from the hips until his head is past the trunk's edge
    { const n = new THREE.Vector3(Math.cos(Math.atan2(-c.ux, -c.uz)), 0, -Math.sin(Math.atan2(-c.ux, -c.uz))).multiplyScalar(this.s); this.clip.set(n, -(n.x * c.t.x + n.z * c.t.z) - (e - .02)); }
    this.x = c.x; this.z = c.z; this.y = ground(c.x, c.z) - .03; this.yaw = Math.atan2(-c.ux, -c.uz); this.k = 0; this.on = true; return true;
  }
  // B: one leans out right away
  peek(cam) { if (this.on) return true; const r = this.start(cam); if (r) this.next = P.bigfoot * (1 + .6 * Math.random()); return r; }
  update(dt, cam) {
    if (!this.on) { this.next -= dt; if (this.next < 0) this.next = this.start(cam) ? P.bigfoot * (1 + .6 * Math.random()) : 4; if (!this.on) { this.g.visible = false; return; } }
    const k = this.k += dt, p = k < OUT ? sm(k / OUT) : k < OUT + HOLD ? 1 : k < OUT + HOLD + IN ? sm(1 - (k - OUT - HOLD) / IN) : 0;
    if (k >= OUT + HOLD + IN) { this.on = this.g.visible = false; return; }   // back behind the tree, and gone
    const s = this.s, h = k > OUT && k < OUT + HOLD ? (k - OUT) / HOLD : 0, cx = Math.cos(this.yaw), sx = Math.sin(this.yaw), o = s * this.slide * p;   // his own left/right, seen from you
    this.g.visible = true; this.g.position.set(this.x + cx * o, this.y, this.z - sx * o); this.g.rotation.y = this.yaw;
    this.up.rotation.z = -s * (this.lean * p + .07 * Math.sin(h * Math.PI) * Math.sin(k * 2.3)); this.up.rotation.x = .05 * Math.sin(h * Math.PI); this.up.rotation.y = -s * .12 * p;   // a small curious tilt while he looks
  }
}
