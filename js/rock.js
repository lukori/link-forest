// One huge boulder to climb, and more stones scattered around. The boulder is a height formula, so what you see is what you stand on.
import * as THREE from 'three';
import { height, lakeNear, R } from './world.js';
export const ROCK = { x: -16, z: 35, r: 10.5 };
// slanting cuts, the lowest wins (softly): direction, steepness, distance. The first, gentle one is the way up.
const CUTS = [[-1.05, .74, 10.6], [-1.75, 2.9, 7.2], [-.35, 3.4, 6.5], [-.1, 1.05, 9.3], [.5, 4.2, 6.6], [1.2, 3.1, 7.0], [1.05, 1.25, 9.4], [1.95, 4.4, 6.3], [2.35, .95, 10.4], [2.75, 3.6, 6.9], [3.5, 4.6, 6.2], [3.75, 1.35, 8.9]].map(([a, s, d]) => [Math.cos(a) * s, Math.sin(a) * s, d * s]);
const base = height(ROCK.x, ROCK.z), K = .16;
const shape = (x, z) => { let e = Math.exp(-(6.9 + .13 * x - .07 * z) / K); for (const [a, b, c] of CUTS) e += Math.exp(-(c - a * x - b * z) / K); return -K * Math.log(e) + .2 * Math.sin(x * 1.1 + 1.2 * Math.sin(z * .7)) * Math.cos(z * 1.25 + .4) + .07 * Math.sin(x * 2.9 + z * 1.7) * Math.sin(z * 2.6 - x); };
export const rockAt = (x, z) => { x -= ROCK.x; z -= ROCK.z; return x * x + z * z > 196 ? -99 : base + shape(x, z); };
export const ground = (x, z) => Math.max(height(x, z), rockAt(x, z));
function boulder() {
  const N = 144, M = 64, P = [], I = []; for (let i = 0; i < N; i++) { const a = i / N * 6.28319, c = Math.cos(a), s = Math.sin(a); let lo = 2, hi = 13.9; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (base + shape(c * m, s * m) > height(ROCK.x + c * m, ROCK.z + s * m) - .5) lo = m; else hi = m; } for (let j = 0; j <= M; j++) { const r = lo * Math.pow(j / M, .8); P.push(c * r, base + shape(c * r, s * r), s * r); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = ((i + 1) % N) * (M + 1) + j; if (j) I.push(a, b, a + 1); I.push(b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const n = new Float32Array(P.length), h = .05; for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2], v = new THREE.Vector3(shape(x - h, z) - shape(x + h, z), 2 * h, shape(x, z - h) - shape(x, z + h)).normalize(); v.toArray(n, i); } g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
export function rocks(scene, world) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x8a8a8a }); mat.customProgramCacheKey = () => 'boulder';
  mat.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vO,vN0;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position; vN0=normal;'); s.fragmentShader = `varying vec3 vO,vN0; float hh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float big=n3(vO*.55), mid=n3(vO*2.1+3.), fine=n3(vO*9.); float g=.72+.34*big+.22*(mid-.5)+.16*(fine-.5); float st=n3(vec3(vO.x*.5+vO.y*.35,vO.y*3.4-vO.x*.7,vO.z*.5)); g*=.84+.34*st; g*=1.-.3*smoothstep(.56,.75,n3(vec3(vO.x*2.6,vO.y*.28,vO.z*2.6)))*smoothstep(.75,.3,vN0.y); float li=smoothstep(.6,.66,n3(vO*3.4+20.))*smoothstep(.4,.6,mid); g+=.16*li;
    float moss=smoothstep(.62,.9,vN0.y)*smoothstep(.48,.66,n3(vO*.7+31.)+.2*(fine-.5)); diffuseColor.rgb*=mix(vec3(g),vec3(.62,.72,.28)*g,moss);`); };
  const o = new THREE.Mesh(boulder(), mat); o.position.set(ROCK.x, 0, ROCK.z); o.castShadow = o.receiveShadow = true; scene.add(o); world.clear(ROCK.x, ROCK.z, 11.5);
  // more stones: some alone, some in small families, several at the boulder's foot
  let seed = 41; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rr = (a, b) => a + rnd() * (b - a);
  const L = [], put = (x, z, k) => { if (Math.hypot(x, z) > 4 && Math.hypot(x, z) < R && !lakeNear(x, z, .95) && rockAt(x, z) < height(x, z)) L.push([x, z, k]); };
  for (let i = 0; i < 55; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * R; put(Math.cos(a) * r, Math.sin(a) * r, Math.pow(rnd(), 2) * .75 + .14); }
  for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * R * .8, x = Math.cos(a) * r, z = Math.sin(a) * r, k = rr(.5, .95); put(x, z, k); for (let j = 0; j < 3; j++) put(x + rr(-1.7, 1.7), z + rr(-1.7, 1.7), k * rr(.2, .5)); }
  for (let i = 0; i < 20; i++) { const a = rnd() * 6.28, r = rr(7, 12.5); put(ROCK.x + Math.cos(a) * r, ROCK.z + Math.sin(a) * r, Math.pow(rnd(), 1.6) * .9 + .16); }
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .16 * Math.sin(x * 3.1 + 2) * Math.cos(y * 2.7) + .1 * Math.sin(z * 5.3 + 1); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x8a8a8a }), L.length), D = new THREE.Object3D(); L.forEach(([x, z, k], i) => { D.position.set(x, height(x, z) + k * .1, z); D.rotation.set(rnd(), rnd() * 6, rnd()); D.scale.set(k * rr(.9, 1.5), k * rr(.6, .9), k); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
}
