// Once in a long while (every 5-8 minutes) a shy bigfoot leans out from behind a cypress near you, one hand on the trunk,
// looks for a moment, leans back and is gone. Not scary: soft brown fur, a calm face. B calls him right away.
import * as THREE from 'three';
import { lakeNear } from './world.js';
import { ground } from './rock.js';
import { P } from './params.js';
// faceted like the frog: every part is the hull of a handful of points
const hull = pts => { const T = [], n = pts.length, v = pts.map(p => new THREE.Vector3(...p)), a = new THREE.Vector3(), b = new THREE.Vector3(), N = new THREE.Vector3(), o = v.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { N.crossVectors(a.subVectors(v[j], v[i]), b.subVectors(v[k], v[i])); if (N.length() < 1e-7) continue; N.normalize(); let p = 0, m = 0; for (const q of v) { const d = a.subVectors(q, v[i]).dot(N); if (d > 1e-5) p++; else if (d < -1e-5) m++; } if (p && m) continue; T.push(a.subVectors(o, v[i]).dot(N) > 0 ? [v[i], v[k], v[j]] : [v[i], v[j], v[k]]); } return T; };
const both = l => l.flatMap(([x, y, z]) => x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]);
const V = (...a) => new THREE.Vector3(...a);
const ring = (c, d, r, n = 8) => { const u = Math.abs(d.y) > .9 ? V(1, 0, 0).cross(d).normalize() : V(0, 1, 0).cross(d).normalize(), w = V().crossVectors(d, u); return [...Array(n)].map((_, i) => { const a = i / n * 6.283, q = V(...c).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); return [q.x, q.y, q.z]; }); };
const bone = (a, b, ra, rb) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); return [...ring(a, d, ra), ...ring(b, d, rb)]; };
const ball = (c, r, sx = 1, sy = 1, sz = 1) => { const g = new THREE.IcosahedronGeometry(r, 1).attributes.position, e = []; for (let i = 0; i < g.count; i++) { const q = [c[0] + g.getX(i) * sx, c[1] + g.getY(i) * sy, c[2] + g.getZ(i) * sz]; if (!e.some(s => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) < 1e-3)) e.push(q); } return e; };
const FUR = [.24, .125, .055], DARK = [.15, .08, .04], LIGHT = [.31, .18, .09], SKIN = [.36, .26, .2], SKIN2 = [.22, .15, .12], EYE = [.03, .022, .02], GLINT = [.85, .8, .72];
// a geometry made of hulls, with a fur flag per vertex (the skin of the face and hands gets no streaks)
function make(seed, draw, oy = 0) {
  const P3 = [], C = [], F = []; let sd = seed; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const add = (pts, col, mirror, fur = col === SKIN || col === SKIN2 || col === EYE || col === GLINT ? 0 : 1) => { for (const m of mirror ? [1, -1] : [1]) for (const t of hull(pts.map(p => [p[0] * m, p[1], p[2]]))) { const k = .86 + .22 * rnd(); for (const q of t) { P3.push(q.x, q.y + oy, q.z); C.push(col[0] * k, col[1] * k, col[2] * k); F.push(fur); } } };
  // a tuft: a little flat spike of fur from b, pointing along d
  const tuft = (b, d, len, w, col = rnd() < .5 ? FUR : DARK, mirror) => { const D = V(...d).normalize(), u = V(0, 1, 0).cross(D); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize(); const v = V().crossVectors(D, u); const p = (x, y) => [b[0] + u.x * x + v.x * y, b[1] + u.y * x + v.y * y, b[2] + u.z * x + v.z * y]; add([p(-w, 0), p(w, 0), p(0, w * .5), p(0, -w * .5), [b[0] + D.x * len, b[1] + D.y * len, b[2] + D.z * len]], col, mirror); };
  draw(add, tuft, rnd);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('fur', new THREE.Float32BufferAttribute(F, 1)); g.computeVertexNormals(); return g;
}
// the upper body, hips at the origin (it leans from there), facing +z
const torso = () => make(7, (add, tuft, rnd) => {
  add(both([[.2, .98, .12], [.22, .98, -.13], [.3, 1.3, .2], [.3, 1.3, -.17], [.37, 1.6, .17], [.35, 1.64, -.21], [.42, 1.79, .04], [.29, 1.88, -.13], [.17, 1.9, .08], [0, 1.96, -.16], [0, 1.38, .27], [0, .98, .14], [0, .98, -.15], [0, 1.64, .23]]), FUR);   // a big soft barrel of a body
  add(both([[.17, 1.12, .2], [.21, 1.38, .235], [.15, 1.6, .225]]).concat([[0, 1.08, .19], [0, 1.45, .285], [0, 1.66, .24], [0, 1.3, .2]]), LIGHT);   // a paler chest and belly
  add(ball([.4, 1.76, .0], .135, 1, .95, 1), FUR, true);   // round shoulders, so the arms grow out of the body
  add(both([[.2, 1.86, -.06], [.12, 1.98, -.1], [.08, 1.95, .05]]).concat([[0, 2.0, -.13], [0, 1.9, -.18]]), FUR);   // the hump of the neck
  add(both([[.13, 1.88, .06], [.15, 1.97, -.02], [.145, 2.1, .02], [.12, 2.2, -.05], [.08, 1.92, .17], [.11, 2.1, .15], [.06, 2.26, .01], [.06, 2.0, -.12], [.1, 2.0, .16]]).concat([[0, 2.35, -.05], [0, 1.9, .2], [0, 2.03, -.14]]), FUR);   // the head, a little pointed on top
  add(ball([.148, 2.07, .01], .032, .55, 1, .9), SKIN2, true);   // ears, half hidden in fur
  add(both([[.095, 2.13, .17], [.1, 2.03, .19], [.065, 1.94, .2], [.03, 2.07, .235], [.07, 1.99, .215]]).concat([[0, 2.15, .2], [0, 1.925, .225], [0, 2.02, .245], [0, 2.06, .25]]), SKIN);   // a calm face
  add([[0, 2.085, .262], [.03, 2.035, .255], [-.03, 2.035, .255], [0, 2.03, .262], [0, 2.09, .24], [.02, 2.06, .245], [-.02, 2.06, .245]], SKIN2);   // a broad soft nose
  add([[-.045, 1.982, .232], [.045, 1.982, .232], [0, 1.975, .243], [0, 1.989, .242], [0, 1.982, .226]], SKIN2);   // a quiet mouth
  add(both([[.11, 2.15, .19], [.035, 2.165, .228], [.1, 2.19, .14]]).concat([[0, 2.16, .228]]), DARK);   // the brow
  add(ball([.052, 2.11, .217], .02), EYE, true); add(ball([.058, 2.117, .234], .005), GLINT, true);   // dark eyes, a glint of light
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, y = 1.05 + rnd() * .8, rx = .3 + .1 * Math.min(1, (y - 1) / .6), rz = .2, x = Math.cos(a) * rx, z = Math.sin(a) * rz - .01; if (z > .12 && Math.abs(x) < .2) continue; tuft([x, y, z], [x * .5, -1, z * .5], .05 + rnd() * .03, .04); }   // shaggy fur on the body
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.6; tuft([Math.sin(a) * .13, 2.12 + Math.cos(a) * .12, -.02 - .04 * Math.cos(a)], [Math.sin(a), .3, -.6], .045, .03, DARK); }   // a mop on the crown
  for (const x of [1, -1]) for (let i = 0; i < 4; i++) tuft([x * .1, 1.95 + i * .035, .16], [x * .6, -1, .1], .04, .025, FUR);   // cheek fur
}, -1);
// an arm hanging down on one side (the side he does not lean out on)
const hanging = x => make(x > 0 ? 13 : 17, (add, tuft) => {
  add(bone([x * .42, 1.74, 0], [x * .5, 1.34, .03], .11, .09), FUR); add(bone([x * .5, 1.34, .03], [x * .5, .96, .1], .095, .075), FUR); add(ball([x * .5, .87, .12], .07, .8, 1.3, 1), SKIN2);
}, -1);
// a limb one unit long along +y, for the arm that reaches round the trunk (it is bent to fit every frame)
const limb = (ra, rb, seed) => make(seed, add => add(bone([0, 0, 0], [0, 1, 0], ra, rb), FUR));
const joint = (r, seed) => make(seed, add => add(ball([0, 0, 0], r), FUR));   // round shoulder, elbow and wrist, so the arm is one piece
// a big hand, fingers along +x, curling back to -z (round the trunk)
const paw = () => make(23, add => {
  add([[0, -.05, -.035], [0, .05, -.035], [0, -.05, .03], [0, .05, .03], [.09, -.056, -.03], [.09, .056, -.03], [.09, -.05, .025], [.09, .05, .025]], SKIN2);
  for (const y of [-.042, -.014, .014, .042]) { add(bone([.085, y, 0], [.14, y * 1.05, -.01], .017, .015), SKIN2); add(bone([.14, y * 1.05, -.01], [.17, y * 1.05, -.05], .015, .013), SKIN2); }
  add(bone([.03, .055, .01], [.08, .075, .05], .02, .016), SKIN2);
  add([[-.02, -.06, -.04], [-.02, .06, -.04], [-.02, -.06, .04], [-.02, .06, .04], [.03, 0, -.05], [.03, 0, .05]], FUR);
});
// how wide a cypress is at height y (its profile in world.js, times its own scale)
const sm2 = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, prof = t => Math.pow(Math.sin(Math.PI * Math.min(1, .1 + t * .9)), .62) * (1 - t * .42) * (.3 + .7 * sm2(-.01, .13, t)) * (t > .9 ? (1 - t) * 8 + .18 : 1);
const girth = (t, y) => { const e = t.m.elements; return .95 * Math.hypot(e[0], e[1], e[2]) * prof((y - .3) / (9.7 * e[5])); };
// fur: fine streaks running down every part
// hide: whatever is behind his cypress, seen from where you stand now, is not drawn (the trunk's real outline, height by height)
const furry = (m, hide) => { m.vertexColors = true; m.customProgramCacheKey = () => hide ? 'bigfoot-hid' : 'bigfoot'; m.onBeforeCompile = s => {
  if (hide) Object.assign(s.uniforms, hide);
  s.vertexShader = 'attribute float fur; varying vec3 vO, vW; varying float vFur;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vFur = fur; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
  s.fragmentShader = 'varying vec3 vO, vW; varying float vFur; uniform vec4 uTr; uniform vec2 uSc;\n' + (hide ? 'float sm2(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }\nfloat prof(float t){ return pow(sin(3.14159 * min(1., .1 + t * .9)), .62) * (1. - t * .42) * (.3 + .7 * sm2(-.01, .13, t)) * (t > .9 ? (1. - t) * 8. + .18 : 1.); }\n' : '') + 'float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }\n' + s.fragmentShader
    .replace('void main() {', hide ? 'void main() {\n vec2 tc = uTr.xy - cameraPosition.xz; float D = length(tc); vec2 u = tc / D, q = vW.xz - uTr.xy; float dd = dot(q, u), lat = (q.x * u.y - q.y * u.x) * uTr.w, g = .95 * uSc.x * prof(((vW.y - uTr.z) / uSc.y - .3) / 9.7); if (lat < g * (D + dd) / D - .015) discard;' : 'void main() {')
    .replace('#include <color_fragment>', '#include <color_fragment>\n float st = bn(vec2((vO.x + vO.z) * 60., vO.y * 9.)) * .5 + bn(vec2((vO.x - vO.z) * 150., vO.y * 22.)) * .5, mo = bn(vO.xy * 11. + vO.z * 7.); diffuseColor.rgb *= mix(1., (.74 + .46 * st) * (.85 + .3 * mo), vFur);')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = mix(.3, 1., fF);');   // keeps his brown (the grade would turn it green)
}; return m; };
const SIZE = 1.12, A = .44 * SIZE;   // about 2.6 m tall; each half of the reaching arm
const OUT = 1.3, HOLD = 2.6, IN = 1.1, sm = x => x * x * (3 - 2 * x);
export class Bigfoot {
  constructor(scene, world) {
    this.world = world; this.on = false; this.next = P.bigfoot * (1 + .6 * Math.random());
    this.U = { uTr: { value: new THREE.Vector4() }, uSc: { value: new THREE.Vector2(1, 1) } };   // his tree: x, z, foot height, side; width, height
    const m = furry(new THREE.MeshLambertMaterial(), this.U), free = furry(new THREE.MeshLambertMaterial());   // only what sticks out past the trunk is drawn: a cypress is thin near the ground, so the rest of him could never really hide
    this.g = new THREE.Group(); this.g.scale.setScalar(SIZE); this.g.visible = false; scene.add(this.g); this.up = new THREE.Group(); this.up.position.y = 1; this.g.add(this.up);
    this.up.add(new THREE.Mesh(torso(), m)); this.hang = [1, -1].map(x => { const o = new THREE.Mesh(hanging(x), m); this.up.add(o); return o; });
    // the reaching arm is not cut: it comes round to the front of the trunk
    this.arm = new THREE.Group(); this.arm.visible = false; scene.add(this.arm);
    this.ua = new THREE.Mesh(limb(.1 * SIZE, .08 * SIZE, 29), free); this.fa = new THREE.Mesh(limb(.085 * SIZE, .066 * SIZE, 31), free); this.hand = new THREE.Mesh(paw(), free); this.hand.scale.setScalar(SIZE); this.js = [[.12, 37], [.09, 41], [.075, 43]].map(([r, sd]) => new THREE.Mesh(joint(r * SIZE, sd), free)); this.arm.add(this.ua, this.fa, this.hand, ...this.js);
    this.f = V(); this.S = V(); this.H = V(); this.E = V(); this.t = V(); this.q = new THREE.Matrix4();
  }
  // a wide cypress near you (4-8 m), ahead, with nothing between you and where he comes out; he stands just behind it
  start(cam) {
    const C = cam.position, f = cam.getWorldDirection(this.f); f.y = 0; f.normalize(); const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.min(cam.aspect, 1.6)) * .55, T = this.world.trees, S = this.world.solids || [];
    const ok = t => { if (t.pine || !t.ok || t.m.elements[5] < .55) return null; const R = girth(t, 1.7); if (R < .38) return null; const dx = t.x - C.x, dz = t.z - C.z, d = Math.hypot(dx, dz); if (d < 4 || d > 8) return null; const ux = dx / d, uz = dz / d; if (Math.acos(Math.max(-1, Math.min(1, ux * f.x + uz * f.z))) > half) return null;
      const b = R + .3, x = t.x + ux * b, z = t.z + uz * b; if (lakeNear(x, z, 1.05) || Math.abs(ground(x, z) - ground(t.x, t.z)) > .6 || S.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .6)) return null;
      for (const q of T) { if (q === t || !q.ok) continue; const ex = q.x - C.x, ez = q.z - C.z, a = ex * ux + ez * uz; if (a < 1.5 || a > d - .3) continue; const l = (ex * uz - ez * ux) * this.s0, k = a / d; if (l + q.r * .8 > 0 && l - q.r * .8 < (R * 1.1 + .6) * k) return null; }   // nothing in the line of sight to where his head comes out
      return { t, x, z, d, R, b, ux, uz }; };
    let L = []; for (const s0 of Math.random() < .5 ? [1, -1] : [-1, 1]) { this.s0 = s0; L = T.map(ok).filter(Boolean); if (L.length) break; } if (!L.length) return false; const c = L[Math.floor(Math.random() * L.length)];
    this.s = -this.s0; const e = c.R * (c.d + c.b) / c.d; this.lean = Math.asin(Math.min(.75, (e + .2) / (1.12 * SIZE))); this.c = c;   // he leans from the hips until his head is past the trunk's edge
    this.yaw = Math.atan2(-c.ux, -c.uz); this.L = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(this.s);   // his side that comes out, in the world
    { const E = c.t.m.elements; this.U.uTr.value.set(c.t.x, c.t.z, E[13], -this.s); this.U.uSc.value.set(Math.hypot(E[0], E[1], E[2]), E[5]); }
    this.x = c.x; this.z = c.z; this.y = ground(c.x, c.z) - .03; this.k = 0; this.on = true; this.hang.forEach((o, i) => o.visible = (i ? -1 : 1) !== this.s); return true;
  }
  // B: one leans out right away
  peek(cam) { if (this.on) return true; const r = this.start(cam); if (r) this.next = P.bigfoot * (1 + .6 * Math.random()); return r; }
  update(dt, cam) {
    if (!this.on) { this.next -= dt; if (this.next < 0) this.next = this.start(cam) ? P.bigfoot * (1 + .6 * Math.random()) : 4; if (!this.on) { this.g.visible = this.arm.visible = false; return; } }
    const k = this.k += dt, p = k < OUT ? sm(k / OUT) : k < OUT + HOLD ? 1 : k < OUT + HOLD + IN ? sm(1 - (k - OUT - HOLD) / IN) : 0;
    if (k >= OUT + HOLD + IN) { this.on = this.g.visible = this.arm.visible = false; return; }   // back behind the tree, and gone
    const s = this.s, h = k > OUT && k < OUT + HOLD ? (k - OUT) / HOLD : 0;
    this.g.visible = true; this.g.position.set(this.x, this.y, this.z); this.g.rotation.y = this.yaw;
    this.up.rotation.z = -s * (this.lean * p + .07 * Math.sin(h * Math.PI) * Math.sin(k * 2.3)); this.up.rotation.x = .05 * Math.sin(h * Math.PI); this.up.rotation.y = -s * .12 * p;   // a small curious tilt while he looks
    this.g.updateMatrixWorld(true); this.reach(Math.max(0, Math.min(1, (p - .25) / .6)));
  }
  // the arm on his peeking side: from the shoulder round the trunk's edge, the hand resting on the front of it
  reach(p) {
    const c = this.c, L = this.L, u = this.t.set(c.ux, 0, c.uz), R = c.R, y = this.y + 1.62 * SIZE, q = sm(p);
    this.arm.visible = q > .02; if (!this.arm.visible) return;
    const S = this.up.localToWorld(this.S.set(this.s * .42, .74, 0)), H = this.H.set(c.t.x, y, c.t.z).addScaledVector(L, R * (.5 + .3 * q)).addScaledVector(u, R * (.3 - .78 * q) - .03 * q);   // from behind the trunk to its front edge
    const D = V().subVectors(H, S); let d = D.length(); if (d > 2 * A - .02) { D.setLength(2 * A - .02); H.copy(S).add(D); d = 2 * A - .02; } D.normalize();
    const pole = V().copy(L).addScaledVector(u, -.25).add(V(0, -.7, 0)); pole.addScaledVector(D, -pole.dot(D)).normalize();
    const E = this.E.copy(S).addScaledVector(D, d / 2).addScaledVector(pole, Math.sqrt(Math.max(0, A * A - d * d / 4)));   // the elbow bends out and down
    const put = (o, a, b) => { const v = V().subVectors(b, a); o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 1, 0), v.clone().normalize()); o.scale.set(1, v.length(), 1); };
    put(this.ua, S, E); put(this.fa, E, H); this.js[0].position.copy(S); this.js[1].position.copy(E); this.js[2].position.copy(H);
    const X = V(-L.x, 0, -L.z).addScaledVector(u, -.35).normalize(), Y = V(0, 1, 0), Z = V().crossVectors(X, Y); this.q.makeBasis(X, Y, Z); this.hand.quaternion.setFromRotationMatrix(this.q); this.hand.position.copy(H);   // fingers wrap round toward the middle of the trunk
  }
}
