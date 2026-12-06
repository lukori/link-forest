// A ladder of old planks nailed up one umbrella pine, somewhere without cards. Walk straight at it and keep going: you climb.
// At the top a small kingdom tile is nailed to the trunk (it takes you to link-castle); keep going instead and you jump down on the far side.
// It stands beside the boulder, on its left, an easter egg for wanderers (T takes you there).
import * as THREE from 'three';
import { height, lakeNear } from './world.js';
const SPOT = [-5, 37],   // beside the boulder (ROCK at -16, 35), on its left as you look at it from the start
      HREF = 'https://lukori.github.io/link-castle/?from=forest';
const PTS = [[0, -.3, 0], [.12, 2, .1], [-.15, 4, 0], [.2, 5.6, 0], [.4, 6.9, 0]];          // the pine trunk's centre line (as in world.js)
const keep = (m, a) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=mix(${a},1.,fF);`); }; return m; };
// a weathered plank: grey wood, a little moss on top, rough ends
function plankG(w) {
  const g = new THREE.BoxGeometry(w, .045, .17, 6, 1, 2), p = g.attributes.position, C = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) > w / 2 - .01) p.setZ(i, z + Math.sin(x * 40 + z * 30) * .012); p.setY(i, y + Math.sin(x * 9) * .004);
    const moss = y > 0 && z < 0 ? .5 + .5 * Math.sin(x * 23) : 0, v = .78 + .12 * Math.sin(x * 31 + z * 17); C.push(v * (1 - .25 * moss), v * (1 - .05 * moss), v * (1 - .45 * moss)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
export class Ladder {
  constructor(scene, world) { this.scene = scene; this.world = world; this.t = null;
    const a = this.el = document.createElement('a'); a.className = 'kingdom'; a.href = HREF; a.setAttribute('aria-label', 'לממלכה'); a.title = 'לממלכה'; a.hidden = true;
    a.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2.5h2.6v2h2.1v-2h2.6v2h2.1v-2H16v5l-1.8 1.6v8.4H5.8V9.1L4 7.5Z" fill="currentColor"/></svg>'; a.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(a); this.v = new THREE.Vector3(); this.o = 0; this.on = 0;
    // pointing at it grows it, as the sea's secret tile does; on a phone the first tap grows it and the second goes
    a.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') this.on = 1; }); a.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') this.on = 0; });
    a.addEventListener('click', e => { if (this.o < .6) { e.preventDefault(); this.on = 1; } }); addEventListener('pointerdown', e => { if (!a.contains(e.target)) this.on = 0; }); }
  // the tile on the trunk, at eye height when you stand at the top; it shows as you near the top
  sign(camera, k, dt) { const a = this.el; this.o += (this.on - this.o) * Math.min(1, dt * 11); if (!this.t || k < .02) { a.hidden = true; this.on = 0; return; } const v = this.v.copy(this.tile).project(camera); if (v.z > 1) { a.hidden = true; return; }
    a.hidden = false; const z = this.tile.distanceTo(camera.position); a.style.transform = `translate3d(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px,0) translate(-50%,-50%) scale(${(Math.min(1.6, 2.2 / z) * (1 + 1.4 * this.o * this.o * (3 - 2 * this.o))).toFixed(3)})`; a.style.opacity = k.toFixed(2); }
  // pick a pine far out (near SPOT) with no card, lake, boulder or trampoline around, and nail planks on the side facing the middle
  place(cards, keepOff) {
    const ok = t => { const d = Math.hypot(t.x, t.z); return d > 25 && d < 90 && !lakeNear(t.x, t.z, 1.6) && cards.list.every(c => Math.hypot(c.it.x - t.x, c.it.z - t.z) > 12) && keepOff.every(o => Math.hypot(o.x - t.x, o.z - t.z) > 10); };
    const t = this.world.trees.filter(q => q.pine && q.ok && ok(q)).sort((a, b) => Math.hypot(a.x - SPOT[0], a.z - SPOT[1]) - Math.hypot(b.x - SPOT[0], b.z - SPOT[1]))[0]; if (!t) return null;
    this.t = t; this.world.keep(t.x, t.z); t.col.setRGB(.15, .012, .035); /* a burgundy crown; the bark turns pink in world.js */ const M = t.m, curve = new THREE.CatmullRomCurve3(PTS.map(a => new THREE.Vector3(...a))), S = [...Array(101)].map((_, i) => curve.getPoint(i / 100));
    const at = y => { let i = 0; while (i < 99 && S[i + 1].y < y) i++; return { c: S[i], u: i / 100 }; };
    let best = 0, bd = -2; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).transformDirection(M); const dot = (-t.x * d.x - t.z * d.z) / Math.hypot(t.x, t.z); if (dot > bd) { bd = dot; best = a; } }
    const sl = new THREE.Vector3(Math.cos(best), 0, Math.sin(best)), sw = sl.clone().transformDirection(M); sw.y = 0; sw.normalize(); this.side = sw;
    const G = new THREE.Group(), mat = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.55, .5, .42), vertexColors: true }), '.35'), D = new THREE.Object3D(); this.rungs = [];
    for (let y = .45, i = 0; y < 5.75; y += .5, i++) {
      const { c, u } = at(y), r = .27 + (.1 - .27) * u, lp = c.clone().addScaledVector(sl, r + .06), wp = lp.applyMatrix4(M), w = .5 + .1 * Math.sin(i * 2.7);
      const m = new THREE.Mesh(plankG(w), mat); m.position.copy(wp); m.rotation.set(Math.sin(i * 1.9) * .05, Math.atan2(sw.x, sw.z), Math.sin(i * 3.1) * .1); m.castShadow = true; G.add(m); this.rungs.push(wp.clone());
    }
    this.scene.add(G); this.g0 = height(t.x, t.z); this.top = this.rungs[this.rungs.length - 1].y; { const R = this.rungs, a = R[R.length - 1], b = R[R.length - 2]; this.tile = a.clone().multiplyScalar(2).sub(b); }   // where one more plank would be, just above the last one (until v74 it was up in the crown)   // up in the crown, just past the trunk, a little above your eyes at the top   // on the bark, at your eyes when you stand on the top plank return { x: t.x, z: t.z, keep: 9 };
  }
  // where your feet are when you stand on the ladder at height y (world)
  stand(y) { const R = this.rungs; let i = 0; while (i < R.length - 2 && R[i + 1].y < y) i++; const a = R[i], b = R[i + 1], k = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y))); return { x: a.x + (b.x - a.x) * k + this.side.x * .6, z: a.z + (b.z - a.z) * k + this.side.z * .6 }; }
  // walking at the foot of the ladder, facing the tree?
  near(p, cy) { if (!this.t) return false; const f = this.stand(this.g0), d = Math.hypot(p.x - f.x, p.z - f.z), fx = -Math.sin(cy), fz = -Math.cos(cy); return d < 1 && -(fx * this.side.x + fz * this.side.z) > .7; }
  // where you land: on the other side of the tree
  landing() { const t = this.t, x = t.x - this.side.x * 2.6, z = t.z - this.side.z * 2.6; return { x, z, y: height(x, z) }; }
}
