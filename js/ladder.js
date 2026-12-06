// A ladder of old planks nailed up one umbrella pine, somewhere without cards. Walk straight at it and keep going: you climb.
// At the top, keep going and you jump down on the far side of the tree.
import * as THREE from 'three';
import { height, lakeNear } from './world.js';
const PTS = [[0, -.3, 0], [.12, 2, .1], [-.15, 4, 0], [.2, 5.6, 0]];          // the pine trunk's centre line (as in world.js)
const keep = (m, a) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=mix(${a},1.,fF);`); }; return m; };
// a weathered plank: grey wood, a little moss on top, rough ends
function plankG(w) {
  const g = new THREE.BoxGeometry(w, .045, .17, 6, 1, 2), p = g.attributes.position, C = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) > w / 2 - .01) p.setZ(i, z + Math.sin(x * 40 + z * 30) * .012); p.setY(i, y + Math.sin(x * 9) * .004);
    const moss = y > 0 && z < 0 ? .5 + .5 * Math.sin(x * 23) : 0, v = .78 + .12 * Math.sin(x * 31 + z * 17); C.push(v * (1 - .25 * moss), v * (1 - .05 * moss), v * (1 - .45 * moss)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
export class Ladder {
  constructor(scene, world) { this.scene = scene; this.world = world; this.t = null; }
  // pick a pine near the middle with no card, lake, boulder or trampoline around, and nail planks on the side facing the middle
  place(cards, keepOff) {
    const ok = t => { const d = Math.hypot(t.x, t.z); return d > 10 && d < 70 && !lakeNear(t.x, t.z, 1.6) && cards.list.every(c => Math.hypot(c.it.x - t.x, c.it.z - t.z) > 12) && keepOff.every(o => Math.hypot(o.x - t.x, o.z - t.z) > 10); };
    const t = this.world.trees.filter(q => q.pine && ok(q)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]; if (!t) return null;
    this.t = t; this.world.keep(t.x, t.z); const M = t.m, curve = new THREE.CatmullRomCurve3(PTS.map(a => new THREE.Vector3(...a))), S = [...Array(101)].map((_, i) => curve.getPoint(i / 100));
    const at = y => { let i = 0; while (i < 99 && S[i + 1].y < y) i++; return { c: S[i], u: i / 100 }; };
    let best = 0, bd = -2; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).transformDirection(M); const dot = (-t.x * d.x - t.z * d.z) / Math.hypot(t.x, t.z); if (dot > bd) { bd = dot; best = a; } }
    const sl = new THREE.Vector3(Math.cos(best), 0, Math.sin(best)), sw = sl.clone().transformDirection(M); sw.y = 0; sw.normalize(); this.side = sw;
    const G = new THREE.Group(), mat = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.55, .5, .42), vertexColors: true }), '.35'), D = new THREE.Object3D(); this.rungs = [];
    for (let y = .45, i = 0; y < 4.75; y += .5, i++) {
      const { c, u } = at(y), r = .27 + (.15 - .27) * u, lp = c.clone().addScaledVector(sl, r + .06), wp = lp.applyMatrix4(M), w = .5 + .1 * Math.sin(i * 2.7);
      const m = new THREE.Mesh(plankG(w), mat); m.position.copy(wp); m.rotation.set(Math.sin(i * 1.9) * .05, Math.atan2(sw.x, sw.z), Math.sin(i * 3.1) * .1); m.castShadow = true; G.add(m); this.rungs.push(wp.clone());
    }
    this.scene.add(G); this.g0 = height(t.x, t.z); this.top = this.rungs[this.rungs.length - 1].y; return { x: t.x, z: t.z, keep: 9 };
  }
  // where your feet are when you stand on the ladder at height y (world)
  stand(y) { const R = this.rungs; let i = 0; while (i < R.length - 2 && R[i + 1].y < y) i++; const a = R[i], b = R[i + 1], k = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y))); return { x: a.x + (b.x - a.x) * k + this.side.x * .6, z: a.z + (b.z - a.z) * k + this.side.z * .6 }; }
  // walking at the foot of the ladder, facing the tree?
  near(p, cy) { if (!this.t) return false; const f = this.stand(this.g0), d = Math.hypot(p.x - f.x, p.z - f.z), fx = -Math.sin(cy), fz = -Math.cos(cy); return d < 1 && -(fx * this.side.x + fz * this.side.z) > .7; }
  // where you land: on the other side of the tree
  landing() { const t = this.t, x = t.x - this.side.x * 2.6, z = t.z - this.side.z * 2.6; return { x, z, y: height(x, z) }; }
}
