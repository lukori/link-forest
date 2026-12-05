// Under the water: stand still in a lake long enough and you sink. Fish, weed and bubbles live in the lake you are in; its surface becomes a bright ceiling.
import * as THREE from 'three';
import { LAKES, height } from './world.js';
const keep = (m, a) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=mix(${a},1.,fF);`); }; return m; };   // keeps part of its own colour through the grade
function fishG() {
  const v = { n: [0, 0, .16], t: [0, .05, 0], b: [0, -.045, 0], l: [-.03, 0, 0], r: [.03, 0, 0], k: [0, 0, -.11], u: [0, .065, -.21], d: [0, -.06, -.21] }, F = ['ntl', 'nlb', 'nbr', 'nrt', 'klt', 'kbl', 'krb', 'ktr', 'kud'], P = [];
  for (const f of F) for (const c of f) P.push(...v[c]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
export class Under {
  constructor(scene) {
    this.lake = null; this.t = 0; const T = this.time = { value: 0 };
    // the surface seen from below
    this.roof = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uT: T },
      vertexShader: 'varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uT; varying vec2 vP; float c(vec2 p){ return abs(sin(p.x+sin(p.y*1.3+uT*.7))*sin(p.y+sin(p.x*1.1-uT*.6))); }
        void main(){ vec2 p=vP*2.2; float k=pow(1.-c(p),6.)*.5+pow(1.-c(p*1.7+3.),8.)*.35; vec3 col=mix(vec3(.10,.24,.22),vec3(.55,.75,.68),k); float d=length(vP-cameraPosition.xz); gl_FragColor=vec4(mix(col,vec3(.035,.11,.10),smoothstep(2.,9.,d)),.95); }` }));
    this.roof.renderOrder = 4;
    // fish: a few small folded ones, circling
    this.fish = new THREE.InstancedMesh(fishG().scale(1.6, 1.6, 1.6), keep(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }), '.3'), 16);
    const cols = [[.92, .42, .1], [.92, .42, .1], [.7, .72, .7], [.95, .85, .3], [.3, .32, .3], [.9, .25, .15]]; this.F = [...Array(16)].map((_, i) => ({ r: .6 + Math.random() * .8, w: (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .35), a: Math.random() * 6.28, y: Math.random(), s: .8 + Math.random() * .6, ph: Math.random() * 6.28 }));
    this.F.forEach((_, i) => this.fish.setColorAt(i, new THREE.Color(...cols[i % cols.length])));
    // weed: thin ribbons from the bottom, swaying
    const N = 160, wg = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let j = 0; j <= 8; j++) { const y = j / 8, w = .5 * (1 - y * .7); P.push(-w, y, 0, w, y, 0); if (j) { const a = (j - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); wg.setIndex(I); wg.instanceCount = N; this.wo = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); wg.setAttribute('o', this.wo); this.wy = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); wg.setAttribute('oy', this.wy);
    const wm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); wm.onBeforeCompile = s => { s.uniforms.uT = T; s.vertexShader = 'attribute vec4 o; attribute float oy; uniform float uT; varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', `float y=position.y; vec3 transformed=vec3(position.x*.07,y*o.z,0.); float a=o.w*6.28; transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*transformed.xz; transformed.x+=sin(uT*1.1+o.w*9.+y*2.5)*.22*y*y*o.z; transformed.z+=cos(uT*.8+o.w*5.+y*2.)*.15*y*y*o.z; transformed+=vec3(o.x,oy,o.y); vY=y;`);
      s.fragmentShader = 'varying float vY;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.05,.16,.06),vec3(.32,.55,.18),vY);').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.45,1.,fF);'); };
    this.weed = new THREE.Mesh(wg, wm); this.weed.frustumCulled = false;
    // bubbles drifting up around you
    const B = 46, bg = new THREE.BufferGeometry(); this.bp = new Float32Array(B * 3); bg.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); this.B = [...Array(B)].map(() => ({ x: 0, y: -99, z: 0, v: 0 }));
    this.bub = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xffffff, size: .03, transparent: true, opacity: .75, depthWrite: false, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); return new THREE.CanvasTexture(c); })() })); this.bub.frustumCulled = false;
    this.g = new THREE.Group(); this.g.add(this.roof, this.fish, this.weed, this.bub); this.g.visible = false; scene.add(this.g);
  }
  // fills the lake you are in
  enter(l) {
    this.lake = l; this.roof.position.set(l.x, l.w - .01, l.z); this.roof.scale.setScalar(l.r * 1.12); let n = 0;
    for (let i = 0; i < 400 && n < this.wy.count; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * l.r * .95, x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r, y = height(x, z), d = l.w - y; if (d < .5) continue; const cl = Math.sin(x * .9) * Math.sin(z * .8) > -.2 ? 1 : .35; if (Math.random() > cl) continue; this.wo.setXYZW(n, x, z, Math.min(d - .25, .5 + Math.random() * 1.3), Math.random()); this.wy.setX(n++, y - .05); }
    this.weed.geometry.instanceCount = n; this.wo.needsUpdate = this.wy.needsUpdate = true;
  }
  update(dt, p, k) {
    this.g.visible = k > .01; if (!this.g.visible) return; this.t += dt; this.time.value = this.t;
    const l = LAKES.find(q => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (q.r * 1.15) ** 2); if (l && l !== this.lake) this.enter(l); if (!this.lake) return; const L = this.lake, D = new THREE.Object3D();
    this.F.forEach((f, i) => { const a = f.a + this.t * f.w, R = L.r * f.r * .62, x = L.x + Math.cos(a) * R + Math.sin(this.t * .3 + f.ph) * .4, z = L.z + Math.sin(a) * R, bot = height(x, z) + .15, y = Math.min(L.w - .2, bot + (L.w - .2 - bot) * f.y + Math.sin(this.t * .7 + f.ph) * .08);
      D.position.set(x, Math.max(bot, y), z); D.rotation.set(0, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w) + Math.sin(this.t * 9 * f.s + f.ph) * .18, 0); D.scale.setScalar(f.s); D.updateMatrix(); this.fish.setMatrixAt(i, D.matrix); }); this.fish.instanceMatrix.needsUpdate = true;
    this.B.forEach((b, i) => { b.y += b.v * dt; b.x += Math.sin(this.t * 3 + i) * .002; if (b.y > L.w - .03 || Math.hypot(b.x - p.x, b.z - p.z) > 4) { const a = Math.random() * 6.28, r = .4 + Math.random() * 3; b.x = p.x + Math.cos(a) * r; b.z = p.z + Math.sin(a) * r; b.y = height(b.x, b.z) + Math.random() * .4; b.v = .2 + Math.random() * .35; } this.bp.set([b.x, b.y, b.z], i * 3); }); this.bub.geometry.attributes.position.needsUpdate = true;
  }
}
