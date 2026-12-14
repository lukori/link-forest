// Small trampolines, rare. Standing right on one throws you up: the look tips down over the forest, and you come down beside it.
import * as THREE from 'three';
import { height, lakeNear } from './world.js';
const R = 1.3, MAT = .84, TOP = .42;
const FLIP = 0;   // this one (the first, among the cards) is yellow, and it throws you into a somersault
const SPOTS = [[-5, -20], [36, 24], [-44, -14], [8, -58], [-18, 58],   // the first stands among the cards
  [88, -41], [-88, 41], [-56, -79], [41, 88], [96, 17], [-96, -17], [56, -79], [44, -21], [74, 62], [0, 97]];   // from v90: three times as many, spread far apart (clear of cards, lakes, the boulder, the ladder tree and the mushroom)
const keep = (m, a) => { const old = m.onBeforeCompile; m.onBeforeCompile = s => { old && old(s); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=mix(${a.toFixed(2)},1.,fF);`); }; return m; };   // how much of its own colour it keeps
function pad() {                                // the gathered pink cover, with folds toward the mat
  const N = 400, P = [], I = [], C = [], prof = [[R - .03, TOP - .2], [R, TOP - .17], [R + .015, TOP - .06], [R - .03, TOP + .005], [R - .16, TOP + .03], [MAT + .12, TOP + .012], [MAT, TOP - .012]], k = prof.length;
  for (let i = 0; i < N; i++) { const a = i / N * 6.28319, fold = Math.sin(a * 36 + 2 * Math.sin(a * 7)) * .65 + Math.sin(a * 53 + Math.sin(a * 5) * 3) * .35; prof.forEach(([r, y], j) => { const w = j < 2 ? .15 : j === 2 ? .3 : j === 3 ? .4 : j === 4 ? .75 : j === 5 ? 1 : .8, q = r + fold * .009 * w; P.push(Math.cos(a) * q, y + fold * .022 * w, Math.sin(a) * q); const sh = 1 - w * (.5 - fold * .5) * .55; C.push(sh, sh, sh); }); }
  for (let i = 0; i < N; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = ((i + 1) % N) * k + j; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export class Tramps {
  constructor(scene, world) {
    this.list = []; this.armed = true; const padG = pad(), padM = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(1, .19, .45), vertexColors: true, side: THREE.DoubleSide }), .08), legM = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.2, .2, .21) }), .4), footM = keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(.012, .012, .014) }), .1);
    const padY = padM.clone(); padY.color.setRGB(1, .78, .05); padY.onBeforeCompile = padM.onBeforeCompile;
    const leg = new THREE.CylinderGeometry(.034, .034, TOP - .1, 10), foot = new THREE.CylinderGeometry(.045, .05, .1, 10);
    for (const [x0, z0] of SPOTS) {
      let x = x0, z = z0; for (let r = 0; r < 14 && lakeNear(x, z, 1.35); r += .7) for (let a = 0; a < 6.2; a += .5) { x = x0 + Math.cos(a) * r; z = z0 + Math.sin(a) * r; if (!lakeNear(x, z, 1.35)) break; }
      const g = new THREE.Group(), e = .7, y = height(x, z); g.position.set(x, y, z); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize());
      const dip = { value: 0 }, matM = new THREE.MeshLambertMaterial({ color: new THREE.Color(.016, .016, .019), side: THREE.DoubleSide });
      matM.onBeforeCompile = s => { s.uniforms.uD = dip; s.vertexShader = 'uniform float uD; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position; vP=position.xz; float r2=dot(position.xz,position.xz)/${(MAT * MAT).toFixed(4)}; transformed.y-=uD*(1.-r2)*(1.-r2*.35);`); s.fragmentShader = 'varying vec2 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', 'vec2 wv=abs(fract(vP*34.)-.5); diffuseColor.rgb*=1.+.5*smoothstep(.2,.0,min(wv.x,wv.y))*(1.-smoothstep(4.,12.,vFogDepth));'); };
      const mat = new THREE.Mesh(new THREE.RingGeometry(.001, MAT + .03, 48, 10).rotateX(-Math.PI / 2).translate(0, TOP - .02, 0), keep(matM, .1)), cover = new THREE.Mesh(padG, this.list.length === FLIP ? padY : padM); cover.castShadow = mat.castShadow = true; cover.receiveShadow = mat.receiveShadow = true; g.add(mat, cover);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28319 + .3, l = new THREE.Mesh(leg, legM), f = new THREE.Mesh(foot, footM); l.position.set(Math.cos(a) * (R - .14), (TOP - .1) / 2 - .02, Math.sin(a) * (R - .14)); f.position.set(l.position.x, .03, l.position.z); g.add(l, f); }
      scene.add(g); world.clear(x, z, 3.1); this.list.push({ x, z, dip, v: 0, g, flip: this.list.length === FLIP });
    }
  }
  // how much the ground is raised under the visitor, and whether they stand right on the mat
  rise(p) { let h = 0; for (const t of this.list) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < R + .25) h = Math.max(h, TOP * Math.min(1, (R + .25 - d) / .4)); } return h; }
  under(p) { let on = null, near = false; for (const t of this.list) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < .62) on = t; if (d < R + .3) near = true; } if (!near) this.armed = true; return this.armed ? on : null; }
  // a free place just beside it, straight ahead if possible
  beside(t, yaw, world, cards) {
    let best = null; for (let i = 0; i < 12; i++) { const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .5236, x = t.x - Math.sin(a) * (R + 1.1), z = t.z - Math.cos(a) * (R + 1.1); const free = !lakeNear(x, z, 1.02) && world.trees.every(q => !q.ok || Math.hypot(q.x - x, q.z - z) > q.r + .7) && cards.list.every(c => Math.hypot(c.it.x - x, c.it.z - z) > 2); if (free) return [x, z]; best ||= [x, z]; } return best;
  }
  update(dt) { for (const t of this.list) { if (t.hold !== undefined) { t.dip.value = t.hold; t.v = 0; continue; } t.v += (-t.dip.value * 420 - t.v * 7) * dt; t.dip.value += t.v * dt; if (Math.abs(t.dip.value) > .5) t.dip.value = Math.sign(t.dip.value) * .5; } }
}
