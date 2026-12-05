// Ink cypresses in white mist. No paths, no places.
import * as THREE from 'three';
import { P } from './params.js';

export const R = 150;                         // walkable radius
const SUN = new THREE.Vector3(-.62, .36, -.72).normalize();
const U = { time: { value: 0 }, wind: { value: 1 }, player: { value: new THREE.Vector3() }, grass: { value: 1 }, flowers: { value: 1 }, fog: { value: P.fog } };
let seed = 7;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a), f = n => n.toFixed(5);
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// one terrain formula, in JS and GLSL
const hill = (x, z) => 2.4 * Math.sin(x * .021 + 1.3) * Math.cos(z * .024) + 1.15 * Math.sin(x * .053 + z * .041) + .45 * Math.sin(x * .11 - z * .09 + 2);
// small lakes: x, z, radius. The ground flattens around each and dips in the middle.
const LAKES = [[-13, -19, 7.5], [24, 6, 9], [-34, 20, 8], [9, 40, 8.5], [36, -36, 9], [-30, -46, 8], [-70, -20, 11], [72, 30, 11], [20, -84, 10], [-40, 78, 11]].map(([x, z, r]) => ({ x, z, r, h: hill(x, z), w: hill(x, z) - .45 }));
export const height = (x, z) => { let h = hill(x, z), dip = 0; for (const l of LAKES) { const d2 = ((x - l.x) ** 2 + (z - l.z) ** 2) / (l.r * l.r); if (d2 > 9) continue; h += (l.h - h) * Math.exp(-d2 / 2.2); dip += 1.6 * Math.exp(-d2 * 2); } return h - dip + sm(R - 5, R + 70, Math.hypot(x, z)) * 30; };
export const waterAt = (x, z) => { for (const l of LAKES) if ((x - l.x) ** 2 + (z - l.z) ** 2 < l.r * l.r * 1.2) return l.w; return -99; };
export const lakeNear = (x, z, k) => LAKES.some(l => (x - l.x) ** 2 + (z - l.z) ** 2 < (l.r * k) ** 2);
const GLSL = `
float hash2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),u=fract(p); u=u*u*(3.-2.*u); return mix(mix(hash2(i),hash2(i+vec2(1,0)),u.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),u.x),u.y); }
const vec3 LK[${LAKES.length}]=vec3[](${LAKES.map(l => `vec3(${f(l.x)},${f(l.z)},${f(l.r)})`).join(',')}); const float LH[${LAKES.length}]=float[](${LAKES.map(l => f(l.h)).join(',')});
float terrainH(vec2 p){ float h=2.4*sin(p.x*.021+1.3)*cos(p.y*.024)+1.15*sin(p.x*.053+p.y*.041)+.45*sin(p.x*.11-p.y*.09+2.),dip=0.; for(int i=0;i<${LAKES.length};i++){ vec2 q=p-LK[i].xy; float d2=dot(q,q)/(LK[i].z*LK[i].z); if(d2>9.) continue; h+=(LH[i]-h)*exp(-d2/2.2); dip+=1.6*exp(-d2*2.); } return h-dip+smoothstep(${f(R - 5)},${f(R + 70)},length(p))*30.; }
float wl(vec2 p){ for(int i=0;i<${LAKES.length};i++){ vec2 q=p-LK[i].xy; if(dot(q,q)<LK[i].z*LK[i].z*1.2) return LH[i]-.45; } return -99.; }
`;
// ---------- mist: brighter toward the sun, thicker near the ground ----------
const MIST = .74, GLOW = 1.;
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
 varying float vFogDepth; varying vec3 vFogDir;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
 vFogDepth = length( mvPosition.xyz ); vFogDir = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir; uniform float fogDensity;
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fLow = exp( -max( 0., cameraPosition.y + vFogDir.y + 1.5 ) * .33 );
 float fF = 1. - exp( - pow( vFogDepth * fogDensity * ( 1. + fLow * ${f(P.mist * 1.6)} ), 2.6 ) );
 float fS = pow( max( 0., dot( normalize( vFogDir ), vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)}) ) ), 4. );
 gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( mix( ${f(MIST)}, ${f(GLOW)}, fS ) ), fF );
#endif`;

const foliage = (() => {                       // brush strokes, tileable
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { const x = rnd() * 256, y = rnd() * 256, l = rr(9, 26), b = rr(-7, 7), v = Math.floor(60 + rnd() * rnd() * 195); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = rr(1, 3.2); g.lineCap = 'round';
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { if (x + ox < -30 || x + ox > 286 || y + oy < -30 || y + oy > 286) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + b * .2, y + oy - l * .5, x + ox + b, y + oy - l); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const soil = (() => {                          // needles, pebbles and dust, tileable
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  const each = (x, y, m, fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -m && x + ox < S + m && y + oy > -m && y + oy < S + m) fn(x + ox, y + oy); };
  for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, r = rr(14, 60), v = rnd() < .5 ? 40 : 215; each(x, y, r, (a, b) => { const q = g.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, `rgba(${v},${v},${v},.16)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(a - r, b - r, r * 2, r * 2); }); }
  for (let i = 0; i < 5200; i++) { const v = Math.floor(rr(40, 225)); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * S, rnd() * S, rr(1, 2.2), rr(1, 2.2)); }
  for (let i = 0; i < 1300; i++) { const x = rnd() * S, y = rnd() * S, a = rnd() * 6.28, l = rr(6, 20), k = rr(-4, 4), v = rnd() < .6 ? rr(20, 80) : rr(170, 240); each(x, y, 24, (p, q) => { g.strokeStyle = `rgba(${v},${v},${v},.55)`; g.lineWidth = rr(.8, 1.6); g.beginPath(); g.moveTo(p, q); g.quadraticCurveTo(p + Math.cos(a) * l * .5 - Math.sin(a) * k, q + Math.sin(a) * l * .5 + Math.cos(a) * k, p + Math.cos(a) * l, q + Math.sin(a) * l); g.stroke(); }); }
  for (let i = 0; i < 150; i++) { const x = rnd() * S, y = rnd() * S, r = rr(2, 7), a = rnd() * 3; each(x, y, 10, (p, q) => { g.fillStyle = 'rgba(20,20,20,.45)'; g.beginPath(); g.ellipse(p + 1.5, q + 1.5, r, r * .7, a, 0, 7); g.fill(); g.fillStyle = `hsl(0,0%,${55 + (i % 5) * 6}%)`; g.beginPath(); g.ellipse(p, q, r, r * .7, a, 0, 7); g.fill(); }); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
function cypress(rings, sides, variant) {      // one solid flame-shaped column
  const p = [], I = [], prof = t => Math.pow(Math.sin(Math.PI * Math.min(1, .1 + t * .9)), .62) * (1 - t * .42) * (.3 + .7 * sm(-.01, .13, t)) * (t > .9 ? (1 - t) * 8 + .18 : 1);
  for (let i = 0; i <= rings; i++) { const t = i / rings; for (let j = 0; j < sides; j++) {
    const a = j / sides * 6.2832 + (i % 2) * 3.1416 / sides, tuft = 1 + (rings > 8 ? .1 * Math.sin(a * 4 + t * 11 + variant) + .05 * Math.sin(a * 7 - t * 19 + variant * 2) + (i % 2 ? .02 : -.02) : 0), r = prof(t) * .95 * tuft;
    p.push(Math.cos(a) * r + Math.sin(t * 2.6 + variant) * .12 * t, .3 + t * 9.7, Math.sin(a) * r); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; if (i % 2) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// umbrella pine: a bare leaning trunk and a flat cloud
const CROWN = [[.5, 7.2, 0, 2.6, .85], [-1.1, 6.6, .9, 1.8, .62], [1.9, 6.5, -.9, 1.7, .6], [.1, 7.9, -.3, 1.6, .6]];
function crown(det) {
  const p = [], N = []; for (const [cx, cy, cz, r, h] of CROWN) { const g = new THREE.IcosahedronGeometry(1, det), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = 1 + (det > 1 ? .1 * Math.sin(x * 6 + cx * 3) * Math.cos(z * 7 + cy) + .07 * Math.sin(y * 11 + x * 9) : 0); p.push(cx + x * r * n, cy + y * (y < 0 ? h * .5 : h) * n, cz + z * r * n); const l = Math.hypot(x / r, y / h, z / r); N.push(x / r / l, y / h / l, z / r / l); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
function pineTrunk() {
  const P3 = [], I = [], A = []; const tube = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a))), n = 7, s = 7, b = P3.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, o = c.getPoint(t), r = r0 + (r1 - r0) * t; for (let j = 0; j < s; j++) { P3.push(o.x + Math.cos(j / s * 6.283) * r, o.y, o.z + Math.sin(j / s * 6.283) * r); A.push(Math.cos(j / s * 6.283), Math.sin(j / s * 6.283)); } } for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = b + i * s + j, d = b + i * s + (j + 1) % s; I.push(a, a + s, d, d, a + s, d + s); } };
  tube([[0, -.3, 0], [.12, 2, .1], [-.15, 4, 0], [.2, 5.6, 0]], .27, .15); tube([[.1, 5, 0], [.4, 6, .1], [.5, 7, 0]], .15, .06); tube([[0, 4.6, 0], [-.6, 5.7, .5], [-1.1, 6.5, .9]], .1, .04); tube([[.1, 5, 0], [1, 5.8, -.5], [1.8, 6.4, -.9]], .1, .04);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('au', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const giveWay = 'transformed.xz*=mix(.04,1.,smoothstep(.35,1.5,length(instanceMatrix[3].xz-cameraPosition.xz)));';   // trees give way to the visitor
// brown bark: grooves running up the trunk (sampled on a circle, so there is no seam)
function barkMat() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 au; varying vec3 vB; varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vB=vec3(au,position.y); vS=instanceMatrix[3].x*3.1+instanceMatrix[3].z; ${giveWay}`);
    s.fragmentShader = 'varying vec3 vB; varying float vS;\n' + GLSL + s.fragmentShader.replace('#include <color_fragment>', `vec2 q=normalize(vB.xy); float y=vB.z, fade=1.-smoothstep(16.,42.,vFogDepth);
      vec2 w=vec2(vn(vec2(y*1.6,vS))-.5,vn(vec2(y*1.3,vS+9.))-.5)*.5; float g1=vn((q+w)*4.5+vec2(y*.22,vS)), g2=vn((q+w*.6)*12.+vec2(y*.7,-vS));
      float groove=smoothstep(.30,.48,g1), line=smoothstep(.28,.45,g2);
      float sh=mix(.8,(.42+.58*groove)*(.62+.38*line),fade)*(.8+.4*vn(vec2(y*.6,vS)));
      diffuseColor.rgb=mix(vec3(.20,.085,.036),vec3(.25,.135,.07),g1)*sh*1.25;`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(.4,1.,fF);');
  };
  return m;
}
function cypressMat() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time; s.uniforms.uW = U.wind; s.uniforms.uF = { value: foliage };
    s.vertexShader = 'uniform float uT,uW; varying vec3 vL; varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vL=position; vS=instanceMatrix[3].x*3.1+instanceMatrix[3].z; ${giveWay}
      float k=position.y*position.y*.0016; transformed.x+=sin(uT*.7+vS*.09)*k*uW; transformed.z+=cos(uT*.55+vS*.07)*k*.6*uW;`);
    s.fragmentShader = 'uniform sampler2D uF; varying vec3 vL; varying float vS;\n' + GLSL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float an=atan(vL.z,vL.x); vec2 fu=vec2(an*.9549,vL.y*.62); float n=vn(vec2(an*7.+vS,vL.y*2.1));
      float fo=textureGrad(uF,fu+vS*.1,vec2(dFdx(vL.x)+dFdx(vL.z),dFdx(fu.y)),vec2(dFdy(vL.x)+dFdy(vL.z),dFdy(fu.y))).r;
      diffuseColor.rgb*=(.3+n*.8)*(.02+fo*2.7)*mix(.5,1.1,smoothstep(0.,5.,vL.y));
      if(vFogDepth<26.){ vec2 dq=vec2(an*12.,vL.y*19.)+vS; vec2 di=floor(dq); float dh=hash2(di), dk=hash2(di+7.3); dot1=step(.86,dh)*smoothstep(.3,.16,length(fract(dq)-.5-(vec2(dk,hash2(di+3.1))-.5)*.4))*(1.-smoothstep(8.,26.,vFogDepth))*step(.4,vL.y);
      vec3 dc=dk<.42?vec3(.20,.42,.10):dk<.68?vec3(.10,.38,.34):dk<.86?vec3(.50,.50,.12):dk<.95?vec3(.55,.24,.28):vec3(.62,.60,.50); diffuseColor.rgb=mix(diffuseColor.rgb,dc*.7,dot1*.85); }`)
      .replace('void main() {', 'float dot1=0.;\nvoid main() {').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(1.,.3,dot1*(1.-fF));');
  };
  return m;
}

// a full meadow: a dense carpet of single blades, dark at the root and light at the tip, that travels with the visitor (instead of the old tufts; ?meadow=0 brings those back)
function meadow(scene) {
  const N = innerWidth < 700 ? 90000 : 150000, S = 38, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.instanceCount = N;
  const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) o.set([rnd() * S, rnd() * S, rnd(), rnd()], i * 4); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4));
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.time; s.uniforms.uW = U.wind; s.uniforms.uP = U.player; s.uniforms.uG = U.grass;
    s.vertexShader = 'attribute vec4 o; uniform float uT,uW,uG; uniform vec3 uP; varying vec3 vG;\n' + GLSL + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 c=mod(o.xy-uP.xz+${f(S / 2)},${f(S)})-${f(S / 2)}+uP.xz; float dd=length(c-uP.xz), a=o.z*6.283, n=vn(c*.11)*.7+vn(c*.45)*.3, th=terrainH(c);
      float hh=(.26+.16*o.w+.14*n)*smoothstep(.0,.14,th-wl(c))*(1.-smoothstep(${f(S * .3)},${f(S * .5)},dd))*uG;
      vec3 transformed=vec3(position.x*(.075+.03*o.w+dd*.002),position.y*hh,0.); float t=position.y*position.y, w=sin(uT*1.1+c.x*.18+c.y*.13)+.45*sin(uT*2.7+c.x*.7+c.y*.8);
      vec2 ben=vec2(w*.13*uW+.1*cos(a*3.),w*.08*uW+.1*sin(a*3.))*hh*t, away=c-uP.xz; float push=1.-smoothstep(.2,1.,length(away)); ben+=normalize(away+1e-4)*push*.35*t; transformed.y*=1.-push*.5;
      transformed=vec3(transformed.x*cos(a),transformed.y,transformed.x*sin(a)); transformed.xz+=ben+c; transformed.y+=th-.03; vG=vec3(position.y,n,o.w);`);
    s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'vec3 base=vec3(.10,.20,.055)*(.85+.3*vG.y), tip=mix(vec3(.30,.50,.13),vec3(.44,.58,.18),vG.z)*(.8+.4*vG.y); diffuseColor.rgb=mix(base,tip,smoothstep(.0,1.,vG.x));');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
}

export function buildWorld(scene) {
  const W = { trees: [], solids: [] };
  scene.fog = new THREE.FogExp2(new THREE.Color(MIST, MIST, MIST), P.fog);
  const sun = new THREE.DirectionalLight(0xffffff, P.sun); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5;
  const sc = sun.shadow.camera; sc.left = sc.bottom = -30; sc.right = sc.top = 30; sc.near = 1; sc.far = 190; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x777777, P.ambient); scene.add(sun, sun.target, hemi);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: U.time, sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: GLSL + `uniform vec3 sun; uniform float uT; varying vec3 d; void main(){ vec3 n=normalize(d); float s=max(0.,dot(n,sun)); float c=mix(${f(MIST)},.6,smoothstep(.05,.9,n.y)); c=mix(c,${f(GLOW)},pow(s,4.)); vec2 q=n.xz/(n.y+.18)*vec2(.9,2.2)+uT*.006; float cl=vn(q)*.55+vn(q*2.1)*.28+vn(q*4.3)*.17; c+=smoothstep(.45,.85,cl)*smoothstep(.04,.3,n.y)*.22; c+=smoothstep(.9965,.9985,s)*.12; float up=smoothstep(-.02,.34,n.y)*(1.-.6*pow(s,3.)); gl_FragColor=vec4(mix(vec3(c),vec3(.40,.70,.88)*(.62+.5*c),up),1.-.8*up); }` }));
  sky.renderOrder = 5; scene.add(sky);

  const gg = new THREE.PlaneGeometry(480, 480, 260, 260).rotateX(-Math.PI / 2), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i))); gg.computeVertexNormals();
  const gm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  gm.onBeforeCompile = s => { s.uniforms.uS = { value: soil }; s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position.xz;'); s.fragmentShader = 'uniform sampler2D uS; varying vec2 vW;\n' + GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec2 r2=mat2(.8,-.6,.6,.8)*vW; float sa=texture2D(uS,vW*.31).r, sb=texture2D(uS,r2*.083).r, pt=vn(vW*.16); float gd=(.28+.28*pt)*max(.1,1.+(sa-.5)*2.3)*max(.2,1.+(sb-.5)*1.5); float wet=1.-smoothstep(0.,.5,terrainH(vW)-wl(vW)); gd*=1.-.55*wet; diffuseColor.rgb=vec3(gd)*vec3(1.,1.02,.5+.4*pt);' + (P.meadow ? ' float mn=vn(vW*.11)*.7+vn(vW*.45)*.3; vec3 mc=vec3(.10,.20,.055)*(.85+.3*mn)*(.8+.4*sa); diffuseColor.rgb=mix(mc,diffuseColor.rgb,wet*.8+.2*(1.-smoothstep(-.02,.1,terrainH(vW)-wl(vW))));' : '')); };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; scene.add(ground);

  // ---------- cypresses everywhere, on a jittered grid ----------
  const D = new THREE.Object3D(), STEP = P.spacing, kinds = [0, 1, 2].map(v => ({ list: [], v })), pine = { list: [], pine: true }; kinds.push(pine);
  for (let gx = -R - 34; gx < R + 34; gx += STEP) for (let gz = -R - 34; gz < R + 34; gz += STEP) {
    const x = gx + rr(-.42, .42) * STEP, z = gz + rr(-.42, .42) * STEP; const gl = Math.sin(x * .13) * Math.sin(z * .11 + 1); if (Math.hypot(x, z) > R + 34 || Math.hypot(x, z) < 5 || lakeNear(x, z, 1.08)) continue;
    if (gl > .3 || rnd() < .035) { if (gl <= .3 || rnd() < .15) { const s = rr(.75, 1.25), v = rr(.03, .09); D.position.set(x, height(x, z) - .1, z); D.rotation.set(rr(-.04, .04), rnd() * 6.28, rr(-.04, .04)); D.scale.set(s, s * rr(.9, 1.2), s); D.updateMatrix(); const t = { x, z, r: .3 * s, ok: true, m: D.matrix.clone(), col: new THREE.Color(v, v * 1.06, v * .35) }; W.trees.push(t); pine.list.push(t); continue; } if (rnd() < .68) continue; }
    const w = rr(.42, .78), h = Math.pow(rnd(), 1.4) * .95 + .5, v = Math.pow(rnd(), 2) * .1 + .022; D.position.set(x, height(x, z) - .1, z); D.rotation.set(rr(-.025, .025), rnd() * 6.28, rr(-.025, .025)); D.scale.set(w, h * rr(.95, 1.15), w); D.updateMatrix();
    const t = { x, z, r: .7 * w, ok: true, m: D.matrix.clone(), col: new THREE.Color(v, v, v * (1 - .9 * Math.pow(rnd(), 1.3))) }; W.trees.push(t); kinds[Math.floor(rnd() * 3)].list.push(t);
  }
  const cm = cypressMat(), tm = new THREE.MeshLambertMaterial({ color: 0x161616 }); tm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + giveWay); };
  const MN = 900, MF = 2600, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .28, 1.4, 6, 1, true).translate(0, .1, 0), tm, MN * 3); tr.frustumCulled = false; scene.add(tr);
  for (const K of kinds) { const mk = (g, n, sh) => { const o = new THREE.InstancedMesh(g, cm, n); o.frustumCulled = false; o.castShadow = sh; o.setColorAt(0, new THREE.Color()); scene.add(o); return o; }; if (K.pine) { K.near = mk(crown(3), 200, true); K.far = mk(crown(1), 400, false); K.trunk = new THREE.InstancedMesh(pineTrunk(), barkMat(), 600); K.trunk.frustumCulled = false; K.trunk.castShadow = true; scene.add(K.trunk); } else { K.near = mk(cypress(20, 12, K.v * 2 + 1), MN, true); K.far = mk(cypress(6, 6, K.v * 2 + 1), MF, false); } }
  let lx = 1e9, lz = 0, la = 0, lf = 0, lw = 0; const dir = new THREE.Vector3();
  W.cull = cam => {                            // only what the camera can see; close trees in detail
    cam.getWorldDirection(dir); const a = cam.rotation.y + Math.PI, wide = Math.min(1.1, Math.abs(cam.rotation.x) * 1.1); if (Math.abs(cam.position.x - lx) + Math.abs(cam.position.z - lz) < .4 && Math.abs(a - la) < .04 && Math.abs(wide - lw) < .05 && lf === cam.fov * cam.aspect) return; lx = cam.position.x; lz = cam.position.z; la = a; lw = wide; lf = cam.fov * cam.aspect;
    const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect)) + .16 + wide * .5, cs = Math.cos(Math.min(1.5, half)), dx = Math.sin(a), dz = Math.cos(a); let c = 0;
    for (const K of kinds) { let n = 0, q = 0, pk = 0; for (const t of K.list) { if (!t.ok) continue; const ex = t.x - lx, ez = t.z - lz, d2 = ex * ex + ez * ez; if (d2 > 7200) continue; const d = Math.sqrt(d2); if (d > 9 && ex * dx + ez * dz < cs * d - 2) continue;
        if (d < 24) { if (n < K.near.instanceMatrix.count) { K.near.setMatrixAt(n, t.m); K.near.setColorAt(n++, t.col); if (!K.pine) tr.setMatrixAt(c++, t.m); else K.trunk.setMatrixAt(pk++, t.m); } } else if (q < K.far.instanceMatrix.count) { if (K.pine) K.trunk.setMatrixAt(pk++, t.m); K.far.setMatrixAt(q, t.m); K.far.setColorAt(q++, t.col); } }
      K.near.count = n; K.far.count = q; if (K.pine) { K.trunk.count = pk; K.trunk.instanceMatrix.needsUpdate = true; } for (const [o, k] of [[K.near, n], [K.far, q]]) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, k * 16); o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, k * 3); o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } }
    tr.count = c; tr.instanceMatrix.needsUpdate = true;
  };
  // ---------- lakes: a still mirror that holds the mist and dark upright reflections ----------
  { const wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.time, sun: { value: SUN }, fogDensity: U.fog }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: GLSL + `uniform float uT,fogDensity; uniform vec3 sun; varying vec3 w; void main(){ float dep=w.y-terrainH(w.xz); if(dep<0.) discard; vec3 v=normalize(w-cameraPosition); float D=length(w-cameraPosition);
        vec2 q=w.xz*vec2(1.5,1.5); float e=.25,h=vn(q+uT*.25)+.5*vn(q*2.7-uT*.3),hx=vn(q+vec2(e,0.)+uT*.25)+.5*vn((q+vec2(e,0.))*2.7-uT*.3),hz=vn(q+vec2(0.,e)+uT*.25)+.5*vn((q+vec2(0.,e))*2.7-uT*.3);
        vec3 n=normalize(vec3((h-hx)*.10,1.,(h-hz)*.10)), r=reflect(v,n); r.y=abs(r.y); float s=max(0.,dot(r,sun));
        float sky=mix(mix(${f(MIST)},.6,smoothstep(.05,.9,r.y)),1.,pow(s,4.)); vec2 hit=w.xz+r.xz/max(.08,length(r.xz))*9.; float az=atan(hit.x-cameraPosition.x,hit.y-cameraPosition.z);
        float tr=smoothstep(.42,.6,vn(vec2(az*26.+w.x*.12,1.)))*smoothstep(.95,.25,r.y+.5*vn(vec2(az*40.,4.)));
        float c=mix(sky,.06,tr*.72); float fre=pow(1.-max(0.,-v.y),2.5); c=mix(.10,c,.3+.7*fre); c+=smoothstep(.12,.0,dep)*.12*(.6+.4*sin(uT*1.2+w.x*3.+w.z*2.));
        float fF=1.-exp(-pow(D*fogDensity*1.4,2.6)); c=mix(c,${f(MIST)},fF); gl_FragColor=vec4(vec3(c)*vec3(1.,1.,.96),clamp(dep*5.,0.,.96)); }` });
    for (const l of LAKES) { const m = new THREE.Mesh(new THREE.CircleGeometry(l.r * 1.08, 48).rotateX(-Math.PI / 2), wm); m.position.set(l.x, l.w, l.z); m.renderOrder = 3; scene.add(m); } }

  // ---------- a few stones ----------
  { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .16 * Math.sin(x * 3.1 + 2) * Math.cos(y * 2.7) + .1 * Math.sin(z * 5.3 + 1); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x8a8a8a }), 130); for (let i = 0; i < 130; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * R, x = Math.cos(a) * r, z = Math.sin(a) * r, k = Math.pow(rnd(), 2.4) * .7 + .12; D.position.set(x, height(x, z) + k * .1, z); D.rotation.set(rnd(), rnd() * 6, rnd()); D.scale.set(k * rr(.9, 1.5), k * rr(.6, .9), k); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // ---------- grass: a patch that travels with the visitor ----------
  if (P.meadow) meadow(scene); else { const N = 26000, S = 44, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.32, .5, 0, .32, .5, 0, 0, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.instanceCount = N;
    const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) o.set([rnd() * S, rnd() * S, rnd(), rnd()], i * 4); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4));
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uT = U.time; s.uniforms.uW = U.wind; s.uniforms.uP = U.player; s.uniforms.uG = U.grass;
      s.vertexShader = 'attribute vec4 o; uniform float uT,uW,uG; uniform vec3 uP; varying vec3 vG;\n' + GLSL + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 c=mod(o.xy-uP.xz+${f(S / 2)},${f(S)})-${f(S / 2)}+uP.xz; float dd=length(c-uP.xz), a=o.z*6.283, n=vn(c*.11)*.7+vn(c*.45)*.3, th=terrainH(c);
        float hh=(.1+.34*o.w*o.w+.42*smoothstep(.4,.75,n))*smoothstep(.2,.42,n)*smoothstep(-.02,.1,th-wl(c))*(1.-smoothstep(${f(S * .34)},${f(S * .5)},dd))*uG;
        vec3 transformed=vec3(position.x*(.035+.03*o.w+dd*.0018),position.y*hh,0.); float t=position.y*position.y, w=sin(uT*1.2+c.x*.22+c.y*.17)+.5*sin(uT*3.1+c.x*.9+c.y);
        vec2 ben=vec2(w*.15*uW+.22*cos(a*3.),w*.1*uW+.22*sin(a*3.))*hh*t, away=c-uP.xz; float push=1.-smoothstep(.2,1.1,length(away)); ben+=normalize(away+1e-4)*push*.45*t; transformed.y*=1.-push*.55;
        transformed=vec3(transformed.x*cos(a),transformed.y,transformed.x*sin(a)); transformed.xz+=ben+c; transformed.y+=th-.02; vG=vec3(position.y,n,o.w);`);
      s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(mix(.14,.32+.3*vG.y+.3*vG.z*vG.z,vG.x))*vec3(.97,1.04,.3+.3*vG.z);').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); }

  // ---------- small flowers, in drifts ----------
  { const N = 2000, S = 36, P3 = [-.05, 0, 0, .05, 0, 0, 0, 1, 0], H = [0, 0, 0], I = [0, 1, 2]; for (let k = 0; k < 5; k++) { const a = k * 1.2566, b = P3.length / 3; for (const [q, r, y] of [[0, 0, 0], [-.55, .72, .1], [0, 1, .22], [.55, .72, .1]]) { P3.push(Math.cos(a + q) * r, 1 + y, Math.sin(a + q) * r); H.push(r > 0 ? 1 : .55); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P3.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('hd', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(I); g.instanceCount = N;
    const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) o.set([rnd() * S, rnd() * S, rnd(), rnd()], i * 4); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4));
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = U.time; s.uniforms.uW = U.wind; s.uniforms.uP = U.player; s.uniforms.uN = U.flowers;
      s.vertexShader = 'attribute vec4 o; attribute float hd; uniform float uT,uW,uN; uniform vec3 uP; varying vec3 vC; varying float vHd;\n' + GLSL + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 c=mod(o.xy-uP.xz+${f(S / 2)},${f(S)})-${f(S / 2)}+uP.xz; float th=terrainH(c), dr=vn(c*.14+31.), on=step(1.-uN*.75,o.w)*step(.44,dr+o.w*.12)*smoothstep(-.02,.1,th-wl(c))*(1.-smoothstep(13.,18.,length(c-uP.xz)));
        float ht=(.2+.28*fract(o.z*7.)+${P.meadow ? .22 : 0})*on, a=o.z*44., sz=(.045+.035*fract(o.w*9.))*on; vec3 q=position; bool head=hd>.01; vec3 transformed=head?vec3(q.x*sz,ht+(q.y-1.)*sz,q.z*sz):vec3(q.x*.16*on,q.y*ht,0.);
        if(head){ float tl=.55; transformed.yz=vec2(ht,0.)+mat2(cos(tl),-sin(tl),sin(tl),cos(tl))*(transformed.yz-vec2(ht,0.)); } transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*transformed.xz;
        float k=transformed.y/.4; transformed.x+=sin(uT*1.3+c.x*.3+c.y*.2)*.06*uW*k*k; transformed.xz+=c; transformed.y+=th-.01; float kind=fract(o.z*13.7)*.65+vn(c*.11+9.)*.35; 
        vC=kind<.43?vec3(.93,.36,.52):kind<.55?vec3(.82,.10,.10):kind<.72?vec3(.98,.72,.16):vec3(.95,.80,.86); vC=head?mix(vec3(.9,.66,.2),vC,smoothstep(.5,.9,hd)):vec3(.16,.28,.1); vHd=hd;`);
      s.fragmentShader = 'varying vec3 vC; varying float vHd;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=mix(1.,.12+fF*.88,step(.01,vHd));'); };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); }

  // ---------- pixel butterflies: specks of light, each a tiny bitmap with two wing frames ----------
  { const N = 85, S = 22, p = new Float32Array(N * 3), k = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p.set([rnd() * S, rnd(), rnd() * S], i * 3); k.set([rnd(), rnd(), rnd()], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 3));
    W.flies = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.time, uP: U.player, uPx: { value: 1 }, uA: { value: 1 } },
      vertexShader: GLSL + `attribute vec3 k; uniform float uT,uPx,uA; uniform vec3 uP; varying float vF,vA,vB; void main(){ float t=uT*(.35+.4*k.x)+k.y*50.; vec3 q=position;
        q.xz+=vec2(sin(t)+.6*sin(t*2.3+k.z*6.),cos(t*.8)+.6*sin(t*1.9+k.x*6.))*1.5; vec2 c=mod(q.xz-uP.xz+${f(S / 2)},${f(S)})-${f(S / 2)}+uP.xz; float y=max(terrainH(c),wl(c))+.4+q.y*q.y*4.2+.35*sin(t*1.7)+.12*sin(t*7.);
        vec4 m=viewMatrix*vec4(c.x,y,c.y,1.); gl_Position=projectionMatrix*m; vB=step(.45,k.x); vF=step(.1,sin(uT*(11.+6.*k.y)+k.z*40.)); float d=length(c-uP.xz);
        vA=step(k.z*3.,uA*3.)*(1.-smoothstep(7.5,11.,d))*smoothstep(.6,1.8,-m.z)*(.7+.3*sin(uT*1.1+k.y*30.)); gl_PointSize=max(2.5,uPx*mix(68.,46.,k.z)/-m.z); }`,
      fragmentShader: `varying float vF,vA,vB; void main(){ vec2 q=floor(gl_PointCoord*9.)-4.; float x=abs(q.x),y=q.y,on; float r=length(gl_PointCoord-.5);
        if(vB<.5) on=step(x,.5)*step(abs(y),.5)*1.;                       // a single pixel of light
        else if(vF>.5) on=(x<.5&&y>-1.5&&y<2.5)||(x>.5&&x<3.5&&y>-3.5&&y<-.5&&!(x<1.5&&y<-2.5))||(x>.5&&x<2.5&&y>-.5&&y<2.5&&!(x>1.5&&y<.5))?1.:0.;   // wings open
        else on=(x<.5&&y>-1.5&&y<2.5)||(x>.5&&x<1.5&&y>-3.5&&y<1.5)?1.:0.;   // wings up
        float halo=exp(-r*r*22.)*.3*smoothstep(.5,.35,r); gl_FragColor=vec4(1.,1.,1.,max(on,halo)*vA); }` })); W.flies.frustumCulled = false; W.flies.renderOrder = 6; scene.add(W.flies); }

  // ---------- now and then, birds ----------
  const BN = 13, birdG = new THREE.BufferGeometry(); birdG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .22, 0, 0, -.16, -.95, 0, -.2, 0, 0, .22, .95, 0, -.2, 0, 0, -.16], 3));
  const birdM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: U.time }, vertexShader: 'uniform float uT; void main(){ vec3 p=position; float i=instanceMatrix[3].x*.0+float(gl_InstanceID); float fl=sin(uT*(5.+mod(i*1.7,2.))+i*2.4)*smoothstep(-.6,.5,sin(uT*.8+i)); p.y+=abs(p.x)*(.12+.32*fl); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(vec3(.07),1.); }' });
  const birds = new THREE.InstancedMesh(birdG, birdM, BN); birds.frustumCulled = false; birds.visible = false; birds.renderOrder = 4; scene.add(birds); let next = 5, fl = null; const off = [...Array(BN)].map((_, i) => { const r = Math.ceil(i / 2), s = i % 2 ? 1 : -1; return [s * r * 2.8 + rr(-.6, .6), rr(-.8, .8), -r * 2.2 + rr(-.6, .6), rr(.85, 1.2)]; });
  W.birds = (dt, cam) => {
    next -= dt; if (!fl && next < 0) { cam.getWorldDirection(dir); const a = Math.atan2(dir.x, dir.z) + (Math.random() - .5) * .4, s = Math.random() < .5 ? 1 : -1, d = 46, n = 5 + Math.floor(Math.random() * (BN - 4)), h = a + s * (1.57 + (Math.random() - .5) * .5); fl = { x: cam.position.x + Math.sin(a) * d - Math.sin(h) * 62, z: cam.position.z + Math.cos(a) * d - Math.cos(h) * 62, y: cam.position.y + 19 + Math.random() * 5, h, l: 0, n }; birds.count = n; birds.visible = true; }
    if (!fl) return; fl.l += dt * 8.5; if (fl.l > 130) { fl = null; birds.visible = false; next = P.birds * (.6 + Math.random() * .8); return; }
    const sx = Math.sin(fl.h), cz = Math.cos(fl.h); for (let i = 0; i < fl.n; i++) { const o = off[i], w = Math.sin(U.time.value * .6 + i) * .4, l = fl.l + o[2]; D.position.set(fl.x + sx * l + cz * (o[0] + w), fl.y + o[1] + Math.sin(fl.l * .05 + i * .5) * .7, fl.z + cz * l - sx * (o[0] + w)); D.rotation.set(0, fl.h, 0); D.scale.setScalar(o[3]); D.updateMatrix(); birds.setMatrixAt(i, D.matrix); } birds.instanceMatrix.needsUpdate = true;
  };

  W.clear = (x, z, d) => { for (const t of W.trees) if (Math.hypot(t.x - x, t.z - z) < d) t.ok = false; lx = 1e9; };
  W.update = (dt, pl, cam) => { W.cull(cam); U.time.value += dt; U.wind.value = P.wind; U.player.value.copy(pl); W.flies.material.uniforms.uA.value = P.butterflies; U.grass.value = P.grass; U.flowers.value = P.flowers; W.birds(dt, cam); scene.fog.density = U.fog.value = P.fog * (W.clearAir || 1); hemi.intensity = P.ambient; sun.intensity = P.sun; sky.position.copy(cam.position);
    const s = 60 / 1024 * 4, tx = Math.round(pl.x / s) * s, tz = Math.round(pl.z / s) * s; sun.target.position.set(tx, pl.y, tz); sun.position.set(tx, pl.y, tz).addScaledVector(SUN, 90); };
  W.collide = (p, r) => { for (const l of [W.trees, W.solids]) for (const t of l) { if (t.ok === false) continue; const dx = p.x - t.x, dz = p.z - t.z, m = t.r + r; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz); if (d < m && d > .001) { p.x = t.x + dx / d * m; p.z = t.z + dz / d * m; } } const q = Math.hypot(p.x, p.z); if (q > R) { p.x *= R / q; p.z *= R / q; } };
  return W;
}
