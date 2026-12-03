// Once in a long while a small green toad hops across the ground. The body is one smooth skin grown from a few soft shapes.
import * as THREE from 'three';
import { height, lakeNear } from './world.js';
import { P } from './params.js';
const cap = (p, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r0 - (r1 - r0) * h; };
const ell = (p, c, r, tilt = 0) => { const s = Math.sin(tilt), k = Math.cos(tilt), x = p[0] - c[0], y0 = p[1] - c[1], z0 = p[2] - c[2], y = y0 * k - z0 * s, z = y0 * s + z0 * k, a = Math.hypot(x / r[0], y / r[1], z / r[2]), b = Math.hypot(x / r[0] / r[0], y / r[1] / r[1], z / r[2] / r[2]); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; };
const sm = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
function shape(leap) {
  return (x, y, z) => {
    const p = [Math.abs(x), y, z]; let d = ell(p, [0, .31, -.06], [.31, .235, .43], .22);
    d = sm(d, ell(p, [0, .425, .35], [.245, .15, .25], -.02), .12); d = sm(d, ell(p, [0, .31, .33], [.19, .11, .2]), .1); d = sm(d, ell(p, [.15, .515, .36], [.085, .075, .105]), .045); d = sm(d, ell(p, [.2, .47, .12], [.06, .06, .13]), .05);
    const arms = leap ? [[.2, .28, .2], [.29, .13, .36], [.23, .06, .56]] : [[.23, .28, .18], [.37, .16, .2], [.31, .035, .42]]; d = sm(d, cap(p, arms[0], arms[1], .09, .065), .06); d = sm(d, cap(p, arms[1], arms[2], .06, .042), .03);
    const w = arms[2]; for (const [fx, fz] of [[-.07, .1], [0, .13], [.07, .1], [.1, .03]]) d = sm(d, cap(p, w, [w[0] + fx, leap ? w[1] - .03 : .02, w[2] + fz], .026, .016), .02);
    const L = leap ? [[.18, .24, -.3], [.31, .2, -.62], [.24, .13, -.95], [.28, .06, -1.2]] : [[.2, .22, -.26], [.45, .22, .02], [.36, .08, -.32], [.47, .03, -.04]]; d = sm(d, cap(p, L[0], L[1], leap ? .13 : .15, .085), .07); d = sm(d, cap(p, L[1], L[2], .078, .055), .025); d = sm(d, cap(p, L[2], L[3], .05, .03), .03);
    const e = L[3], dz = leap ? -1 : 1; for (const fx of [-.07, 0, .06, .11]) d = sm(d, cap(p, e, [e[0] + fx, leap ? e[1] - .02 : .018, e[2] + dz * (.15 - Math.abs(fx) * .5)], .022, .014), .02);
    return d;
  };
}
function skin(f, leap) {                        // surface nets over a small grid
  const c = .026, x0 = -.68, y0 = -.05, z0 = leap ? -1.42 : -.6, nx = 53, ny = 27, nz = leap ? 84 : 48, at = (i, j, k) => i + nx * (j + ny * k), V = new Float32Array(nx * ny * nz); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(x0 + i * c, y0 + j * c, z0 + k * c);
  const id = new Int32Array(V.length).fill(-1), Q = [], I = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = []; for (let q = 0; q < 8; q++) v.push(V[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let n = 0, X = 0, Y = 0, Z = 0; for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } if (n) { id[at(i, j, k)] = Q.length / 3; Q.push(x0 + (i + X / n) * c, y0 + (j + Y / n) * c, z0 + (k + Z / n) * c); } }
  const quad = (a, b, d, e, flip) => { if (flip) I.push(a, d, b, b, d, e); else I.push(a, b, d, b, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = V[at(i, j, k)] < 0; if (s !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !s); if (s !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], s); if (s !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !s); }
  const g = new THREE.BufferGeometry(), N = new Float32Array(Q.length), h = .006; for (let i = 0; i < Q.length; i += 3) { const x = Q[i], y = Q[i + 1], z = Q[i + 2], a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), d = f(x, y, z + h) - f(x, y, z - h), l = Math.hypot(a, b, d) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = d / l; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const mat = (pars, color) => { const m = new THREE.MeshLambertMaterial(); m.customProgramCacheKey = () => 'toad' + color.length; m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position;'); s.fragmentShader = 'varying vec3 vO;\n' + pars + s.fragmentShader.replace('#include <color_fragment>', color).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.12,1.,fF);'); }; return m; };
const H3 = 'vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }\n';
export class Toad {
  constructor(scene, world) {
    this.world = world; this.next = P.toad * (.4 + Math.random() * .5); this.on = false; this.g = new THREE.Group(); this.g.visible = false; this.g.scale.setScalar(.2); scene.add(this.g);
    const m = mat(H3 + `void blot(vec3 p,float s,float th,out float d,out float r){ vec3 q=p*s, i=floor(q); d=9.; r=0.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 c=i+vec3(x,y,z), h=h3(c+31.); if(h3(c+7.).x>th) continue; vec3 o=q-c-.2-h*.6; float e=length(o)-(.26+.26*h.y); if(e<d){ d=e; r=h.z; } } }\n`, `
      vec3 p=vO; float lump=sin(p.x*47.)*sin(p.y*53.)*sin(p.z*43.); vec3 wp=p+.018*vec3(sin(p.y*31.+p.z*23.),sin(p.z*29.),sin(p.x*27.+p.y*19.)); float d,r,d2,r2; blot(wp,7.2,.72,d,r); blot(wp+5.,15.,.2,d2,r2); float top=smoothstep(.1,.26,p.y);
      vec3 c=mix(vec3(.60,.50,.40),vec3(.46,.34,.27),smoothstep(.2,.9,lump*.5+.5)*.6); c=mix(vec3(.66,.60,.50),c,top); c=mix(c,vec3(.50,.09,.06),(1.-smoothstep(-.1,.04,d2))*top*smoothstep(.02,.16,abs(p.x))*.8);
      vec3 sp=mix(vec3(.045,.075,.03),vec3(.13,.20,.085),smoothstep(.02,.16,-d)); c=mix(c,sp,(1.-smoothstep(-.02,.03,d))*smoothstep(.03,.16,p.y)); float mo=abs(p.y-.372-.02*smoothstep(.25,.0,abs(p.x))); c*=1.-.65*smoothstep(.011,.004,mo)*smoothstep(.22,.32,p.z); diffuseColor.rgb=c*(.9+.14*lump);`);
    const em = mat('', `vec3 e=normalize(vec3(abs(vO.x),vO.yz)); vec3 f=normalize(vec3(.82,.12,.5)); float a=dot(e,f); vec3 u=e-f*a; float pu=length(vec2(dot(u,normalize(vec3(-.5,0.,.82)))*.62,u.y*1.5)); vec3 c=mix(vec3(.62,.50,.12),vec3(.25,.22,.05),smoothstep(.3,.75,length(u))); c*=.8+.4*sin(atan(u.y,u.x+u.z)*26.)*.4; c=mix(vec3(.004),c,smoothstep(.24,.28,pu)); c=mix(c,vec3(1.),smoothstep(.984,.99,dot(e,normalize(vec3(.7,.55,.6))))); diffuseColor.rgb=c*smoothstep(.2,.4,a);`);
    this.pose = []; setTimeout(() => { for (const leap of [false, true]) { const o = new THREE.Mesh(skin(shape(leap), leap), m); o.castShadow = true; o.visible = !leap; this.g.add(o); this.pose.push(o); } const eg = new THREE.SphereGeometry(.07, 20, 16); for (const s of [-1, 1]) { const e = new THREE.Mesh(eg, em); e.position.set(s * .187, .522, .385); this.g.add(e); } this.ready = true; }, 2500);
  }
  free(x, z) { return Math.hypot(x, z) < 140 && !lakeNear(x, z, 1.02) && this.world.trees.every(t => !t.ok || Math.abs(t.x - x) > 1 || Math.abs(t.z - z) > 1 || Math.hypot(t.x - x, t.z - z) > t.r * .6 + .12) && this.world.solids.every(t => Math.hypot(t.x - x, t.z - z) > t.r + .2); }
  // from just outside the view, across it
  start(p, yaw, half) { for (let i = 0; i < 24; i++) { const s = Math.random() < .5 ? 1 : -1, a = yaw + s * (half + .12), d = 4 + Math.random() * 2.5, x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (!this.free(x, z)) continue; Object.assign(this, { on: true, x, z, h: 0, dir: yaw - s * 1.45 + (Math.random() - .5) * .3, n: 0, wait: .3, k: -1, base: 0 }); this.base = this.dir; this.g.visible = true; return true; } return false; }
  update(dt, p, yaw, half, still) {
    if (!this.ready) return; if (!this.on) { this.next -= dt; if (this.next < 0 && still) this.next = this.start(p, yaw, half) ? P.toad * (.6 + Math.random() * .9) : 3; return; }
    const d = Math.hypot(p.x - this.x, p.z - this.z); if (d > 17 || (this.n > 9 && d > 11)) { this.on = this.g.visible = false; return; }
    let y = 0, pitch = 0, sq = 0;
    if (this.k < 0) { this.wait -= dt * (d < 1.7 ? 6 : 1); sq = Math.max(0, 1 - this.wait / .14) * .16 * (this.wait < .14 ? 1 : 0); sq += Math.sin(performance.now() * .006) * .012;
      if (this.wait <= 0) { const L = .45 + Math.random() * .45, b = d < 1.7 ? Math.atan2(this.x - p.x, this.z - p.z) + Math.PI : this.base; this.k = 0; this.L = L; this.x0 = this.x; this.z0 = this.z; let ok = false; for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const a = b + o + (Math.random() - .5) * .5, x = this.x - Math.sin(a) * L, z = this.z - Math.cos(a) * L; if (this.free(x, z)) { this.aim = a; this.x1 = x; this.z1 = z; ok = true; break; } } if (!ok) { this.on = this.g.visible = false; return; } this.n++; } }
    else { this.k += dt / (.34 + this.L * .16); const k = Math.min(1, this.k); this.x = this.x0 + (this.x1 - this.x0) * k; this.z = this.z0 + (this.z1 - this.z0) * k; y = 4 * k * (1 - k) * (.1 + this.L * .22); pitch = (.5 - k) * -1.1; const q = Math.atan2(Math.sin(this.aim - this.dir), Math.cos(this.aim - this.dir)); this.dir += q * Math.min(1, dt * 14); if (k >= 1) { this.k = -1; this.wait = Math.random() < .3 ? 1.2 + Math.random() * 1.6 : .15 + Math.random() * .4; } }
    const up = this.k >= 0 && this.k < .8; this.pose[0].visible = !up; this.pose[1].visible = up; this.g.position.set(this.x, height(this.x, this.z) + y, this.z); this.g.rotation.set(pitch, this.dir + Math.PI, 0, 'YXZ'); this.g.scale.set(.2 * (1 + sq * .4), .2 * (1 - sq), .2 * (1 + sq * .2));
  }
}
