// A fairy-tale mushroom: a red cap with white dots on a white stem with a little skirt. It grows somewhere in the forest.
// Step on it and it is gone, and you grow tall, nearly to the treetops, for a few seconds (main.js does the growing).
// M brings it into view in front of you. Once eaten it comes back home after 15 seconds (40 until v89), once you are 12 m away (22 until v89).
import * as THREE from 'three';
import { height, lakeNear } from './world.js';
const SPOT = [18, -12],        // its home, more or less: a free place is found near here
      R = .42, CAP = .62, STEM = .5;
const keep = (m, a) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=mix(${a},1.,fF);`); }; return m; };   // how much of its own colour it keeps
export class Shroom {
  constructor(scene, world) { this.world = world; this.on = false; this.pop = 0; this.away = 0;
    const g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); g.add(body); g.visible = false;
    const white = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.93, .9, .82) }), '.25'), red = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.78, .03, .02) }), '.06'), dots = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(1, .98, .93) }), '.12'), gills = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.8, .74, .6), side: THREE.DoubleSide }), '.25');
    // the stem: a little bulb at the foot, slimmer up top, a skirt hanging under the cap
    const stem = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.12, .01], [.135, .06], [.11, .14], [.088, .3], [.08, STEM + .04], [0, STEM + .05]].map(([r, y]) => new THREE.Vector2(r, y)), 20), white);
    const skirt = new THREE.Mesh(new THREE.LatheGeometry([[.082, STEM - .06], [.12, STEM - .1], [.15, STEM - .16], [.155, STEM - .17]].map(([r, y]) => new THREE.Vector2(r, y)), 20), gills);
    // the cap: a red dome, cream gills underneath, white dots that sit on the dome
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 36, 14, 0, 6.2832, 0, Math.PI / 2).scale(1, CAP, 1).translate(0, STEM, 0), red);
    const under = new THREE.Mesh(new THREE.CircleGeometry(R * .985, 40).rotateX(Math.PI / 2).translate(0, STEM + .005, 0), gills);
    body.add(stem, skirt, cap, under); for (const m of [stem, cap]) m.castShadow = true;
    const dot = new THREE.SphereGeometry(1, 10, 6), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 17; i++) { const th = i ? .32 + (i % 3) * .3 + Math.sin(i * 7.3) * .07 : 0, ph = i * 2.39996, s = .035 + .025 * ((i * 37 % 10) / 10);
      const x = Math.sin(th) * Math.cos(ph) * R, y = Math.cos(th) * R * CAP, z = Math.sin(th) * Math.sin(ph) * R, d = new THREE.Mesh(dot, dots);
      n.set(x, y / (CAP * CAP), z).normalize(); d.position.set(x, y + STEM, z).addScaledVector(n, .004); d.quaternion.setFromUnitVectors(up, n); d.scale.set(s, s * .32, s * (.8 + .3 * Math.sin(i))); body.add(d); }
    scene.add(g); }
  // is (x, z) a free place for it: no water, no trunk, no card, nothing else of ours
  free(x, z, cards, keepOff = []) { return !lakeNear(x, z, 1.3) && this.world.trees.every(q => !q.ok || Math.hypot(q.x - x, q.z - z) > q.r + .9) && cards.list.every(c => Math.hypot(c.it.x - x, c.it.z - z) > 5) && keepOff.every(o => Math.hypot(o.x - x, o.z - z) > (o.keep || 3)); }
  // find its home, near SPOT
  place(cards, keepOff) { for (let r = 0; r < 40; r += .8) for (let a = 0; a < 6.28; a += .45) { const x = SPOT[0] + Math.cos(a) * r, z = SPOT[1] + Math.sin(a) * r; if (this.free(x, z, cards, keepOff)) { this.home = [x, z]; this.put(x, z); return { x, z, keep: 4 }; } } return null; }
  put(x, z) { this.x = x; this.z = z; this.g.position.set(x, height(x, z) - .02, z); this.g.rotation.y = Math.random() * 6.28; this.body.rotation.set((Math.random() - .5) * .14, 0, (Math.random() - .5) * .14); this.g.visible = this.on = true; this.pop = 0; this.body.scale.setScalar(1); }
  // M: put it a few steps in front of you, where you can see it
  call(p, yaw, cards) { for (const d of [4.2, 3.4, 5.2, 2.6]) for (const a of [0, .18, -.18, .34, -.34]) { const x = p.x - Math.sin(yaw + a) * d, z = p.z - Math.cos(yaw + a) * d; if (this.free(x, z, cards) && this.clear(p, x, z)) { this.put(x, z); return true; } } for (const d of [3.4, 2.6]) { const x = p.x - Math.sin(yaw) * d, z = p.z - Math.cos(yaw) * d; if (this.free(x, z, cards)) { this.put(x, z); return true; } } return false; }
  // no trunk between you and it
  clear(p, x, z) { const dx = x - p.x, dz = z - p.z, L = Math.hypot(dx, dz); return this.world.trees.every(q => { if (!q.ok) return true; const u = Math.max(0, Math.min(1, ((q.x - p.x) * dx + (q.z - p.z) * dz) / (L * L))); return Math.hypot(p.x + dx * u - q.x, p.z + dz * u - q.z) > q.r + .45; }); }
  // true on the moment you step on it
  update(dt, p, canEat) {
    if (this.pop > 0) { this.pop += dt / .28; const u = Math.min(1, this.pop); this.body.scale.set(1 + .35 * u, Math.max(.001, 1 - u), 1 + .35 * u); if (u >= 1) { this.pop = 0; this.g.visible = false; } return false; }
    if (!this.on) { if (!this.home) return false; this.away += dt; if (this.away > 15 && Math.hypot(p.x - this.home[0], p.z - this.home[1]) > 12) this.put(...this.home); return false; }
    if (canEat && Math.hypot(p.x - this.x, p.z - this.z) < .5) { this.on = false; this.pop = .001; this.away = 0; return true; }
    return false; }
}
