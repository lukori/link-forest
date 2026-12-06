// Under the water: stand still in a lake long enough and you sink. Fish, weed and bubbles live in the lake you are in; its surface becomes a bright ceiling.
import * as THREE from 'three';
import { LAKES, height } from './world.js';
// a low-poly fish, nose to +z: faceted body of rings, forked tail, dorsal/anal/side fins, eyes. k per face: 0 body, 1 fin, 2 band (white on striped fish), 3 eye, 4 pupil; h: belly light, back dark
function fishG() {
  const P = [], K = [], H = [], tri = (a, b, c, k, h = 1) => { P.push(...a, ...b, ...c); K.push(k, k, k); H.push(h, h, h); };
  const R = [[.42, .07, .085, 0], [.3, .12, .15, .01], [.25, .13, .17, .015], [.19, .14, .185, .02], [.04, .145, .19, .02], [-.1, .12, .16, .01], [-.15, .105, .14, .008], [-.21, .085, .11, .005], [-.36, .035, .045, 0]], S = 8;
  const ring = ([z, w, h, y]) => [...Array(S)].map((_, i) => { const a = i / S * 6.283; return [w * Math.sin(a), y + h * Math.cos(a) * (Math.cos(a) < 0 ? 1.08 : 1), z]; });
  const rs = R.map(ring), nose = [0, -.015, .5];
  for (let i = 0; i < S; i++) { const a = rs[0][i], b = rs[0][(i + 1) % S]; tri(nose, b, a, 0, a[1] + b[1] < 0 ? 1.12 : .92); }
  for (let r = 0; r < rs.length - 1; r++) { const band = r === 1 || r === 5 ? 2 : 0; for (let i = 0; i < S; i++) { const a = rs[r][i], b = rs[r][(i + 1) % S], c = rs[r + 1][i], d = rs[r + 1][(i + 1) % S], h = a[1] + b[1] < -.02 ? 1.14 : a[1] + b[1] > .12 ? .88 : 1; tri(a, b, d, band, h); tri(a, d, c, band, h); } }
  const T = rs[rs.length - 1], tt = T[0], tb = T[4];
  tri(tt, [0, .22, -.6], [0, .01, -.47], 1); tri(tt, [0, .01, -.47], tb, 1); tri(tb, [0, .01, -.47], [0, -.2, -.58], 1); tri([0, .22, -.6], [0, .16, -.62], [0, .01, -.47], 1); tri([0, -.2, -.58], [0, .01, -.47], [0, -.14, -.6], 1);
  tri([0, .2, .16], [0, .37, -.02], [0, .17, -.1], 1); tri([0, .17, -.1], [0, .37, -.02], [0, .22, -.17], 1); tri([0, .1, -.24], [0, .17, -.3], [0, .06, -.32], 1);
  tri([0, -.15, -.08], [0, -.27, -.22], [0, -.09, -.24], 1);
  for (const m of [1, -1]) {
    tri([m * .13, -.04, .24], [m * .29, -.13, .06], [m * .125, -.07, .14], 1); tri([m * .125, -.07, .14], [m * .29, -.13, .06], [m * .24, -.17, .04], 1);
    tri([m * .05, -.18, .1], [m * .09, -.3, -.04], [m * .04, -.18, 0], 1);
    const e = [m * .108, .05, .33], E = 8; for (const [rad, k, o] of [[.052, 3, 0], [.03, 4, .008]]) for (let i = 0; i < E; i++) { const a = i / E * 6.283, b = (i + 1) / E * 6.283, c = [e[0] + m * o, e[1], e[2]], pt = t => [c[0], c[1] + rad * Math.sin(t), c[2] + rad * Math.cos(t)]; m > 0 ? tri(c, pt(a), pt(b), k) : tri(c, pt(b), pt(a), k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setAttribute('h', new THREE.Float32BufferAttribute(H, 1)); g.computeVertexNormals(); return g;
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
    // fish: low-poly, each with a body colour, a fin colour and maybe white bands; the body bends as it swims
    const fg = fishG().scale(.5, .5, .5), NF = 16, C1 = new Float32Array(NF * 3), C2 = new Float32Array(NF * 4);
    const cols = [[[.92, .42, .1], [1, .66, .32], 1], [[.92, .42, .1], [.96, .26, .08], 0], [[.7, .72, .7], [.95, .78, .28], 0], [[.95, .85, .3], [.95, .5, .14], 0], [[.3, .32, .3], [.85, .68, .24], 0], [[.9, .25, .15], [1, .52, .38], 0]];
    this.F = [...Array(NF)].map((_, i) => ({ r: .6 + Math.random() * .8, w: (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .35), a: Math.random() * 6.28, y: Math.random(), s: .8 + Math.random() * .6, ph: Math.random() * 6.28 }));
    this.F.forEach((f, i) => { const [c1, c2, st] = cols[i % cols.length]; C1.set(c1, i * 3); C2.set([...c2, st], i * 4); });
    fg.setAttribute('c1', new THREE.InstancedBufferAttribute(C1, 3)); fg.setAttribute('c2', new THREE.InstancedBufferAttribute(C2, 4)); fg.setAttribute('sw', new THREE.InstancedBufferAttribute(new Float32Array(this.F.flatMap(f => [f.ph, f.s])), 2));
    const fm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }); fm.onBeforeCompile = s => { s.uniforms.uT = T;
      s.vertexShader = 'attribute float k; attribute float h; attribute vec3 c1; attribute vec4 c2; attribute vec2 sw; uniform float uT; varying vec3 vC;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position; float bz=smoothstep(.1,-.32,position.z); transformed.x+=sin(uT*7.*sw.y+sw.x-position.z*9.)*.055*bz; vC = k>3.5 ? vec3(.04) : k>2.5 ? vec3(.95) : k>1.5 ? mix(c1*h,vec3(.95),c2.a) : k>.5 ? c2.rgb : c1*h;`);
      s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vC;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.3,1.,fF);'); };
    this.fish = new THREE.InstancedMesh(fg, fm, NF); this.fish.frustumCulled = false;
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
      D.position.set(x, Math.max(bot, y), z); D.rotation.set(0, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w), 0); D.scale.setScalar(f.s); D.updateMatrix(); this.fish.setMatrixAt(i, D.matrix); }); this.fish.instanceMatrix.needsUpdate = true;
    this.B.forEach((b, i) => { b.y += b.v * dt; b.x += Math.sin(this.t * 3 + i) * .002; if (b.y > L.w - .03 || Math.hypot(b.x - p.x, b.z - p.z) > 4) { const a = Math.random() * 6.28, r = .4 + Math.random() * 3; b.x = p.x + Math.cos(a) * r; b.z = p.z + Math.sin(a) * r; b.y = height(b.x, b.z) + Math.random() * .4; b.v = .2 + Math.random() * .35; } this.bp.set([b.x, b.y, b.z], i * 3); }); this.bub.geometry.attributes.position.needsUpdate = true;
  }
}
