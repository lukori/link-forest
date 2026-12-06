// Once in a long while a small folded-paper frog hops across the ground.
import * as THREE from 'three';
import { lakeNear } from './world.js';
import { ground } from './rock.js';
import { P } from './params.js';
// folded from a few flat pieces: every part is the hull of a handful of points
const hull = pts => { const T = [], n = pts.length, v = pts.map(p => new THREE.Vector3(...p)), a = new THREE.Vector3(), b = new THREE.Vector3(), N = new THREE.Vector3(), o = v.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { N.crossVectors(a.subVectors(v[j], v[i]), b.subVectors(v[k], v[i])); if (N.length() < 1e-7) continue; N.normalize(); let p = 0, m = 0; for (const q of v) { const d = a.subVectors(q, v[i]).dot(N); if (d > 1e-5) p++; else if (d < -1e-5) m++; } if (p && m) continue; T.push(a.subVectors(o, v[i]).dot(N) > 0 ? [v[i], v[k], v[j]] : [v[i], v[j], v[k]]); } return T; };
const both = l => l.flatMap(([x, y, z]) => x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]);
const ring = (c, d, r) => { const u = new THREE.Vector3(1, 0, 0).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u); return [0, 1, 2, 3].map(i => { const a = i * 1.5708 + .785, q = new THREE.Vector3(...c).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); return q.toArray(); }); };
const bone = (a, b, ra, rb) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); return [...ring(a, d, ra), ...ring(b, d, rb)]; };
function frog(leap) {
  const P = [], C = [], green = [.30, .62, .10], pale = [.95, .85, .2], dark = [.012, .014, .012]; let sd = 3; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const add = (pts, col, mirror) => { for (const m of mirror ? [1, -1] : [1]) for (const t of hull(pts.map(p => [p[0] * m, p[1], p[2]]))) { const k = .93 + .14 * rnd(); for (const q of t) { P.push(q.x, q.y, q.z); C.push(col[0] * k, col[1] * k, col[2] * k); } } };
  add(both([[.1, .1, -.5], [.22, .2, -.42], [.12, .36, -.42], [.17, .62, -.02], [.31, .4, -.04], [.2, .12, .02], [.16, .2, .28], [.25, .46, .22]]), green);
  add(both([[.27, .5, .06], [.15, .7, .04], [.19, .77, .26], [.11, .71, .5], [.07, .6, .68], [.21, .53, .44]]), green);
  add(both([[.262, .495, .07], [.205, .525, .44], [.066, .592, .672], [.1, .4, .34], [.15, .34, .14]]), pale);
  { const g = new THREE.IcosahedronGeometry(.085, 0).attributes.position, e = []; for (let i = 0; i < 60; i++) { const q = [g.getX(i) * .75 + .19, g.getY(i) + .69, g.getZ(i) + .36]; if (!e.some(r => Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) < .01)) e.push(q); } add(e, dark, true); }
  const foot = (c, a, l, w, y) => { for (const o of [-.55, 0, .55]) { const s = Math.sin(a + o), k = Math.cos(a + o), m = l * (o ? .85 : 1), at = (f, q, h) => [c[0] + s * m * f + k * q, y + h, c[2] + k * m * f - s * q]; add([at(-.1, -w * .5, 0), at(-.1, w * .5, 0), at(.75, -w, 0), at(.75, w, 0), at(1, 0, 0), at(0, 0, .05), at(.75, 0, .035)], green, true); } };
  if (leap) { add(bone([.2, .38, .16], [.33, .2, .02], .1, .075), green, true); add(bone([.33, .2, .02], [.3, .08, -.2], .075, .05), green, true); foot([.3, 0, -.2], 2.8, .17, .03, .06); add(bone([.17, .26, -.32], [.34, .2, -.66], .15, .1), green, true); add(bone([.34, .2, -.66], [.24, .13, -1.02], .095, .055), green, true); foot([.24, 0, -1.02], 3, .28, .035, .11); }
  else { add(bone([.21, .42, .16], [.36, .22, .12], .11, .08), green, true); add(bone([.36, .22, .12], [.32, .02, .28], .08, .05), green, true); foot([.32, 0, .28], .35, .2, .032, 0); add(bone([.2, .26, -.3], [.46, .34, .0], .15, .1), green, true); add(bone([.46, .34, .0], [.42, .07, -.36], .105, .06), green, true); add(bone([.42, .06, -.36], [.5, .025, -.1], .06, .04), green, true); foot([.5, 0, -.1], .5, .24, .035, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
export class Toad {
  constructor(scene, world) {
    this.world = world; this.next = P.toad * (.4 + Math.random() * .5); this.on = false; this.g = new THREE.Group(); this.g.visible = false; this.g.scale.setScalar(.2); scene.add(this.g);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.customProgramCacheKey = () => 'frog'; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.12,1.,fF);'); };
    this.pose = [false, true].map(leap => { const o = new THREE.Mesh(frog(leap), m); o.castShadow = true; o.visible = !leap; this.g.add(o); return o; }); this.ready = true;
    // now and then (never twice within 5 minutes) the frog that comes is a darker one with a small yellow crown
    this.m = m; this.dark = m.clone(); this.dark.color.setRGB(.42, .85, .3); /* a lively green, a little deeper than the others (v81-82: .1, .13, .09, too dull) */ this.dark.onBeforeCompile = m.onBeforeCompile; this.dark.customProgramCacheKey = m.customProgramCacheKey; this.clock = 0; this.lastKing = -1e9;
    { const P3 = [], C = [], gold = [1, .78, .08], add = pts => { for (const t of hull(pts)) { const k = .9 + .15 * Math.random(); for (const q of t) { P3.push(q.x, q.y, q.z); C.push(gold[0] * k, gold[1] * k, gold[2] * k); } } }, at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      add([...Array(10)].flatMap((_, i) => [at(i / 10 * 6.283, .11, 0), at(i / 10 * 6.283, .115, .05)]));   // the band
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .31; add([at(a - .32, .115, .045), at(a + .32, .115, .045), at(a, .095, .045), at(a, .12, .16)]); }   // five points
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
      this.crown = new THREE.Mesh(g, m); this.crown.position.set(0, .75, .24); this.crown.rotation.x = -.18; this.crown.scale.setScalar(1.35); this.crown.castShadow = true; this.crown.visible = false; this.g.add(this.crown); }
  }
  free(x, z) { return Math.hypot(x, z) < 140 && !lakeNear(x, z, 1.02) && this.world.trees.every(t => !t.ok || Math.abs(t.x - x) > 1 || Math.abs(t.z - z) > 1 || Math.hypot(t.x - x, t.z - z) > t.r * .6 + .12) && this.world.solids.every(t => Math.hypot(t.x - x, t.z - z) > t.r + .2); }
  // from just outside the view, across it
  start(p, yaw, half, near = 4, edge = .12) { for (let i = 0; i < 24; i++) { const s = Math.random() < .5 ? 1 : -1, a = yaw + s * (half + edge), d = near + Math.random() * 2.5, x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (!this.free(x, z) || Math.abs(ground(x, z) - ground(p.x, p.z)) > 2) continue; Object.assign(this, { on: true, x, z, h: 0, dir: yaw - s * 1.45 + (Math.random() - .5) * .3, n: 0, eager: 0, wait: .3, k: -1, base: 0 }); this.base = this.dir; this.g.visible = true; this.dress(); return true; } return false; }
  // the crowned one: every 3rd or 4th frog (until v83: one in three by chance, never within 5 minutes)
  dress(force) { if (this.gap === undefined) this.gap = 2 + Math.floor(Math.random() * 2); const king = force || this.gap <= 0; this.gap = king ? 2 + Math.floor(Math.random() * 2) : this.gap - 1; if (king) this.lastKing = this.clock; this.king = king; this.crown.visible = king; for (const o of this.pose) o.material = king ? this.dark : this.m; }
  // called by the F key: one comes in right away
  call(p, yaw, half, low) { const d = Math.max(3.2, Math.min(9, 1.65 / Math.tan(Math.max(.12, low)) * 1.3)); for (const k of [1, 1, 1.4, .7, .45]) if (this.start(p, yaw, half, d * k, .03)) { this.wait = .05; this.eager = 4; return true; } return false; }
  update(dt, p, yaw, half, still) {
    if (!this.ready) return; this.clock += dt; if (!this.on) { this.next -= dt; if (this.next < 0 && still) this.next = this.start(p, yaw, half) ? P.toad * (.6 + Math.random() * .9) : 3; return; }
    const d = Math.hypot(p.x - this.x, p.z - this.z); if (d > 17 || (this.n > 9 && d > 11)) { this.on = this.g.visible = false; return; }
    let y = 0, pitch = 0, sq = 0;
    if (this.k < 0) { this.wait -= dt * (d < 1.7 ? 6 : 1); sq = Math.max(0, 1 - this.wait / .14) * .16 * (this.wait < .14 ? 1 : 0); sq += Math.sin(performance.now() * .006) * .012;
      if (this.wait <= 0) { const L = .45 + Math.random() * .45, b = d < 1.7 ? Math.atan2(this.x - p.x, this.z - p.z) + Math.PI : this.base; this.k = 0; this.L = L; this.x0 = this.x; this.z0 = this.z; let ok = false; for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const a = b + o + (Math.random() - .5) * .5, x = this.x - Math.sin(a) * L, z = this.z - Math.cos(a) * L; if (this.free(x, z) && Math.abs(ground(x, z) - ground(this.x, this.z)) < .75) { this.aim = a; this.x1 = x; this.z1 = z; ok = true; break; } } if (!ok) { this.on = this.g.visible = false; return; } this.n++; } }
    else { this.k += dt / (.34 + this.L * .16); const k = Math.min(1, this.k); this.x = this.x0 + (this.x1 - this.x0) * k; this.z = this.z0 + (this.z1 - this.z0) * k; y = 4 * k * (1 - k) * (.1 + this.L * .22); pitch = (.5 - k) * -1.1; const q = Math.atan2(Math.sin(this.aim - this.dir), Math.cos(this.aim - this.dir)); this.dir += q * Math.min(1, dt * 14); if (k >= 1) { this.k = -1; this.wait = this.eager-- > 0 ? .1 : Math.random() < .3 ? 1.2 + Math.random() * 1.6 : .15 + Math.random() * .4; } }
    const up = this.k >= 0 && this.k < .8; this.pose[0].visible = !up; this.pose[1].visible = up; this.g.position.set(this.x, ground(this.x, this.z) + y, this.z); this.g.rotation.set(pitch, this.dir + Math.PI, 0, 'YXZ'); this.g.scale.set(.2 * (1 + sq * .4), .2 * (1 - sq), .2 * (1 + sq * .2));
  }
}
