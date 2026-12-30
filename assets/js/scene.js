// Scène 3D : les 7 920 cubes de CZoneRE.exe et leurs quatre formes.
//   0 onde     la surface dessinée sur l'accueil de l'app
//   1 fichier  les sections du binaire, empilées
//   2 graphe   les 21 blocs de la fonction 0x13A1C
//   3 logo     le CZ en volume
import * as THREE from '../../vendor/three.js';
import { BYTES, LOGO } from './data.js';

const N = 7920;
const TAU = Math.PI * 2;
const bytesOf = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// Tailles brutes lues dans l'en-tête PE, en blocs de 32 octets.
export const SECTIONS = [
  { name: 'En-tête', cubes: 32, color: '#9aa2c4' },
  { name: '.text', cubes: 3104, color: '#8b6bff' },
  { name: '.rdata', cubes: 1584, color: '#2fc7cd' },
  { name: '.data', cubes: 96, color: '#c98bff' },
  { name: '.pdata', cubes: 176, color: '#58a8ff' },
  { name: '.reloc', cubes: 32, color: '#ff7ec3' },
  { name: '.rsrc', cubes: 2896, color: '#5fdcb2' },
];

// Blocs réels de la fonction : adresse, taille en octets, position, sorties.
export const BLOCKS = [
  ['13A1C', 33, 0, 0, 0, 'start'], ['13A3D', 30, 0, 1, .4], ['13A5B', 4, 0, 2, .1],
  ['13A5F', 33, -1.05, 3, .7], ['13A80', 10, -2.5, 4, -.5], ['13A8A', 31, -.7, 4.15, 1],
  ['13AA9', 8, 1.15, 3, -.8], ['13AB1', 21, .1, 5.3, 0], ['13AC6', 12, 1.1, 6.3, .8],
  ['13AD2', 18, 1.7, 7.3, -.2], ['13AE4', 14, 0, 8.3, .2], ['13AF2', 12, -1.05, 9.2, -.7],
  ['13AFE', 8, -1.6, 10.2, .3], ['13B06', 45, 0, 11.2, .5], ['13B33', 5, -.8, 12.3, -.3],
  ['13B38', 5, .3, 13.1, .9], ['13B3D', 13, -.8, 14, .2], ['13B63', 16, -1.8, 15.1, 0, 'end'],
  ['13B73', 11, 2.7, 2.2, -1.2], ['13B7E', 10, 2.9, 4.6, -.9], ['13B88', 17, 2.4, 12.7, -.4, 'end'],
];
const JUMP = 0, FALL = 1;
const EDGES = [
  [0, 18, JUMP], [0, 1, FALL], [1, 19, JUMP], [1, 2, FALL], [2, 6, JUMP], [2, 3, FALL], [3, 5, JUMP], [3, 4, FALL],
  [4, 17, JUMP], [5, 7, JUMP], [6, 7, FALL], [7, 10, JUMP], [7, 8, FALL], [8, 10, JUMP], [8, 9, FALL], [9, 10, FALL],
  [10, 13, JUMP], [10, 11, FALL], [11, 13, JUMP], [11, 12, FALL], [12, 13, FALL], [13, 20, JUMP], [13, 14, FALL],
  [14, 16, JUMP], [14, 15, FALL], [15, 16, FALL], [16, 17, JUMP], [18, 19, FALL], [19, 20, FALL],
];
const GX = 2.05, GY = 1.62;

const PLACE = /* glsl */`
uniform float uTime, uIntro, uExplode, uP, uSwirl;
uniform int uFrom, uTo;
uniform mat4 uM[4];
uniform float uHot[7];
uniform float uBase[7];
uniform vec3 uTint[7];

vec3 wavePoint(float u, float v) {
  float t = uTime;
  float y = sin(5.9*u + .85*v + t*.22)*52. + sin(12.2*u - 1.35*v - t*.16)*61.
          + sin(4.5*u - 1.6 + t*.1)*v*38. + 14.*cos(v*2. + u*5. + t*.3);
  return vec3((u - .5)*27., -y*.043, v*1.5 + sin(u*5. + t*.12)*1.3);
}
vec3 ramp(float u) {
  vec3 c = mix(vec3(.10,.05,.24), vec3(.42,.14,1.), smoothstep(.0,.24,u));
  c = mix(c, vec3(.50,.24,1.), smoothstep(.24,.47,u));
  c = mix(c, vec3(.22,.14,1.), smoothstep(.47,.66,u));
  c = mix(c, vec3(.05,.42,1.), smoothstep(.66,.88,u));
  return mix(c, vec3(.05,.10,.30), smoothstep(.93,1.,u));
}
struct Spot { vec3 pos; vec3 axis; vec3 size; vec3 tint; float alpha; float solid; float gloss; };

Spot spotAt(int state, vec4 a, vec4 b, vec4 c, vec4 d, vec3 ink) {
  Spot s;
  s.axis = vec3(1.,0.,0.); s.solid = 1.; s.gloss = 1.; s.alpha = 1.;
  float val = a.z;
  if (state == 0) {
    s.pos = wavePoint(a.x, a.y);
    s.axis = normalize(wavePoint(a.x + .004, a.y) - s.pos);
    float strand = .30 + .62*pow(cos(a.y*2.87), 2.);
    s.size = vec3(.155 + .11*val, .013 + .012*val, .013);
    s.tint = ramp(a.x)*(.10 + 1.0*val*val);
    s.alpha = strand*smoothstep(.10,.42,a.x);
    s.solid = 0.; s.gloss = .15;
  } else if (state == 1) {
    int k = int(b.w + .5);
    float hot = uHot[k];
    s.pos = vec3(b.x, uBase[k] + b.y + (3. - float(k))*uExplode, b.z);
    s.size = vec3(.086, .03 + .064*val, .086);
    s.tint = uTint[k]*(.07 + 1.25*val*val)*mix(.32, 1.15, hot);
  } else if (state == 2) {
    s.pos = c.xyz;
    s.size = vec3(.031);
    float kind = c.w;
    s.tint = kind > 1.5 ? vec3(1.,.42,.30) : kind > .5 ? vec3(.16,.80,.60) : mix(vec3(.24,.12,.80), vec3(.48,.28,1.), val*1.5);
    s.tint *= .30 + 1.1*val;
    s.gloss = .3;
  } else {
    s.pos = d.xyz;
    s.size = vec3(.036, .036, .05);
    s.tint = ink;
    s.gloss = .7;
  }
  return s;
}
float progress(vec4 a) {
  float delay = a.w*.55 + a.x*.45;
  return smoothstep(0., 1., clamp(uP*1.7 - delay*.7, 0., 1.));
}
vec3 drift(vec4 a, vec3 p) {
  return vec3(sin(p.y*.9 + a.w*21.), cos(p.x*.7 + a.w*17.), sin(p.x*.6 + p.y*.5 + a.w*29.));
}
`;

const CUBES_VS = /* glsl */`
attribute vec4 aA, aB, aC, aD;
attribute vec3 aInk;
varying vec3 vN, vTint, vPos;
varying vec2 vFace;
varying float vAlpha, vSolid, vGloss;
${PLACE}
mat3 frame(vec3 x) {
  vec3 up = abs(x.y) > .96 ? vec3(0.,0.,1.) : vec3(0.,1.,0.);
  vec3 z = normalize(cross(x, up));
  return mat3(x, cross(z, x), z);
}
void main() {
  Spot f = spotAt(uFrom, aA, aB, aC, aD, aInk);
  Spot t = spotAt(uTo, aA, aB, aC, aD, aInk);
  float p = progress(aA);
  mat4 mf = uM[uFrom], mt = uM[uTo];
  vec3 pf = (mf*vec4(f.pos + frame(f.axis)*(position*f.size*2.), 1.)).xyz;
  vec3 pt = (mt*vec4(t.pos + frame(t.axis)*(position*t.size*2.), 1.)).xyz;
  vec3 nf = normalize(mat3(mf)*frame(f.axis)*normal), nt = normalize(mat3(mt)*frame(t.axis)*normal);
  vec3 w = mix(pf, pt, p);
  float air = sin(p*3.14159);
  w += drift(aA, w)*air*uSwirl*(.5 + aA.w);
  // Arrivée : les cubes convergent vers l'onde de gauche à droite.
  float land = smoothstep(0., 1., clamp(uIntro*1.9 - aA.x*.6 - aA.w*.3, 0., 1.));
  w += (1. - land)*vec3((aA.w - .5)*22., (fract(aA.w*91.7) - .5)*16., 9.*fract(aA.w*37.3));
  vN = normalize(mix(nf, nt, p));
  vTint = mix(f.tint, t.tint, p);
  vAlpha = mix(f.alpha, t.alpha, p)*land;
  vSolid = mix(f.solid, t.solid, p);
  vGloss = mix(f.gloss, t.gloss, p);
  vFace = uv;
  vPos = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;

const CUBES_FS = /* glsl */`
precision highp float;
varying vec3 vN, vTint, vPos;
varying vec2 vFace;
varying float vAlpha, vSolid, vGloss;
uniform float uDim;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vPos);
  float key = max(dot(n, normalize(vec3(-.45,.85,.55))), 0.);
  float side = max(dot(n, normalize(vec3(.9,.1,.35))), 0.);
  float rim = pow(1. - max(dot(n, v), 0.), 3.);
  float spec = pow(max(dot(reflect(-normalize(vec3(-.3,.7,.8)), n), v), 0.), 26.);
  vec2 e = smoothstep(vec2(.5), vec2(.36), abs(vFace - .5));
  float bevel = 1. - e.x*e.y;
  vec3 lit = vTint*(.20 + 1.0*key + .30*side);
  lit += (vTint*.9 + .012)*bevel*vGloss + (vec3(.62,.50,1.)*rim*.35 + vec3(.95,.90,1.)*spec*.55)*vGloss;
  vec3 col = mix(vTint*.62, lit, vSolid);
  float depth = smoothstep(-13., 2., vPos.z);
  col *= mix(.35, 1., depth);
  float a = vAlpha*uDim;
  col = pow(max(col, 0.), vec3(1./2.2));
  gl_FragColor = vec4(col*a, a*vSolid);
}`;

const GLOW_VS = /* glsl */`
attribute vec4 aA, aB, aC, aD;
attribute vec3 aInk;
varying float vA; varying vec3 vC;
uniform float uPx;
${PLACE}
void main() {
  Spot f = spotAt(uFrom, aA, aB, aC, aD, aInk);
  Spot t = spotAt(uTo, aA, aB, aC, aD, aInk);
  float p = progress(aA);
  vec3 w = mix((uM[uFrom]*vec4(f.pos,1.)).xyz, (uM[uTo]*vec4(t.pos,1.)).xyz, p);
  w += drift(aA, w)*sin(p*3.14159)*uSwirl*(.5 + aA.w);
  float land = smoothstep(.75, 1., clamp(uIntro*1.9 - aA.x*.6 - aA.w*.3, 0., 1.));
  float onWave = mix(uFrom == 0 ? 1. : 0., uTo == 0 ? 1. : 0., p);
  float onLogo = mix(uFrom == 3 ? 1. : 0., uTo == 3 ? 1. : 0., p);
  float pulse = .55 + .45*sin(uTime*(.7 + aA.w) + aA.w*40.);
  vA = land*(onWave*pulse*smoothstep(.22,.42,aA.x) + onLogo*pow(pulse, 6.)*.55);
  vC = mix(vec3(.80,.74,1.), vec3(.95,.75,1.), onLogo);
  vec4 mv = viewMatrix*vec4(w, 1.);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = uPx*(5.2 + 4.*aA.w)/-mv.z;
}`;
const GLOW_FS = /* glsl */`
precision highp float;
varying float vA; varying vec3 vC; uniform float uDim;
void main() {
  float r = length(gl_PointCoord - .5)*2.;
  float g = pow(max(1. - r, 0.), 3.)*.55 + smoothstep(.17, .05, r);
  gl_FragColor = vec4(vC*g*vA*uDim, 0.);
}`;

const WIRE_VS = /* glsl */`
attribute float aT, aKind, aSeed;
varying float vT, vKind, vSeed;
uniform mat4 uMat;
void main() { vT = aT; vKind = aKind; vSeed = aSeed; gl_Position = projectionMatrix*viewMatrix*uMat*vec4(position,1.); }`;
const WIRE_FS = /* glsl */`
precision highp float;
varying float vT, vKind, vSeed; uniform float uTime, uShow;
void main() {
  vec3 c = mix(vec3(.39,.90,.79), vec3(.71,.60,1.), vKind);
  float head = fract(uTime*.22 + vSeed);
  float d = head - vT; d = d < 0. ? d + 1. : d;
  float pulse = exp(-d*9.);
  float grow = step(vT, uShow*1.6 - vSeed*.5);
  float a = (.42 + pulse*1.1)*grow*smoothstep(0.,.3,uShow);
  gl_FragColor = vec4(c*a, a*.5);
}`;

const QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const FOG_FS = /* glsl */`
precision highp float;
varying vec2 vUv; uniform float uTime, uRatio, uScroll; uniform vec2 uMouse; uniform vec3 uC1, uC2;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 7.; a *= .5; } return s; }
void main() {
  vec2 p = (vUv - .5)*vec2(uRatio, 1.)*1.05 + vec2(3., -uScroll*.22) + uMouse*.05;
  float t = uTime*.02;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  float f = fbm(p + 1.5*q + vec2(t*.8, -t));
  float g = fbm(p*.8 + 1.2*q.yx + vec2(8.3, 2.8) - t);
  vec3 c = vec3(.0035, .0038, .0066);
  c += uC1*pow(smoothstep(.34, .86, f), 1.5)*.42 + uC2*pow(smoothstep(.40, .88, g), 1.5)*.30;
  vec2 k = vUv - .5;
  c *= 1. - .62*smoothstep(.25, .85, length(k*vec2(1.05, 1.15)));
  gl_FragColor = vec4(pow(c, vec3(1./2.2)), 1.);
}`;
const SHOW_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uMap; uniform float uTime;
void main() {
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb + (n - .5)/160., 1.);
}`;

function buildAttributes() {
  const values = bytesOf(BYTES), logo = bytesOf(LOGO);
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4), D = new Float32Array(N * 4), I = new Float32Array(N * 3);
  let seed = 48;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Onde : 88 brins de 90 cubes, dans l'ordre du fichier.
  for (let i = 0; i < N; i++) {
    const row = Math.floor(i / 90), col = i % 90;
    A.set([(col + rnd() * .5) / 90, row / 43.5 - 1, clamp(Math.pow(values[i] / 200, .8)), rnd()], i * 4);
  }
  // Fichier : chaque section est une plaque de 24 cubes de côté au maximum.
  const step = .2, base = [];
  let at = 0, tops = [];
  for (const [k, s] of SECTIONS.entries()) {
    const w = s.cubes >= 576 ? 24 : Math.ceil(Math.sqrt(s.cubes * 1.5));
    const d = s.cubes >= 576 ? 24 : Math.ceil(s.cubes / w);
    const floors = Math.ceil(s.cubes / (w * d));
    tops.push({ w, d, floors });
    for (let j = 0; j < s.cubes; j++, at++) {
      const y = Math.floor(j / (w * d)), z = Math.floor((j % (w * d)) / w), x = j % w;
      B.set([(x - (w - 1) / 2) * step, y * step, (z - (d - 1) / 2) * step, k], at * 4);
    }
  }
  const total = tops.reduce((n, t) => n + t.floors, 0) * step;
  let y = total / 2;
  for (const t of tops) { y -= t.floors * step; base.push(y + step / 2); t.h = t.floors * step; }

  // Graphe : la surface d'un bloc suit son nombre d'octets.
  const weight = BLOCKS.reduce((n, b) => n + b[1], 0);
  const nodes = [];
  at = 0; let sum = 0;
  for (const [k, b] of BLOCKS.entries()) {
    sum += b[1];
    const stop = k === BLOCKS.length - 1 ? N : Math.round(N * sum / weight), n = stop - at;
    const h = Math.max(2, Math.round(Math.sqrt(n / 2 / 2.7))), w = Math.ceil(n / 2 / h);
    const cx = b[2] * GX, cy = (7.55 - b[3]) * GY, cz = b[4] * 1.5, g = .072;
    nodes.push({ name: '0x' + b[0], bytes: b[1], x: cx, y: cy, z: cz, w: w * g, h: h * g });
    for (let j = 0; at < stop; j++, at++) {
      const layer = Math.floor(j / (w * h)), q = j % (w * h);
      C.set([cx + (q % w - (w - 1) / 2) * g, cy + ((h - 1) / 2 - Math.floor(q / w)) * g, cz - layer * g, b[5] === 'start' ? 1 : b[5] === 'end' ? 2 : 0], at * 4);
    }
  }
  // Logo : épaisseur tirée de la distance au bord.
  for (let i = 0; i < N; i++) {
    const [px, py, t, r, g, b] = logo.subarray(i * 6, i * 6 + 6);
    const thick = Math.sqrt(clamp(t / 8 / 17)) * .62, front = i % 5 !== 0;
    D.set([(px - 128) / 128 * 3.1, (124 - py) / 128 * 3.1, front ? thick : -thick * .8, 0], i * 4);
    I.set([r, g, b].map(v => Math.pow(v / 255, 2.2) * 1.12 * (front ? 1 : .5)), i * 3);
  }
  return { A, B, C, D, I, base, tops, nodes };
}

function buildWires(nodes) {
  const pos = [], along = [], kind = [], seeds = [], index = [];
  EDGES.forEach(([a, b, k], n) => {
    const s = nodes[a], e = nodes[b];
    const p0 = new THREE.Vector3(s.x + (k === JUMP ? .28 : -.28) * s.w, s.y - s.h / 2, s.z);
    const p3 = new THREE.Vector3(e.x + (k === JUMP ? .2 : -.2) * e.w, e.y + e.h / 2 + .03, e.z);
    const drop = Math.max(.45, (p0.y - p3.y) * .42), bow = (p0.y - p3.y) > 5 ? (p3.x > 1 ? 1.6 : -1.7) : 0;
    const curve = new THREE.CubicBezierCurve3(p0, p0.clone().add(new THREE.Vector3(bow, -drop, .15)), p3.clone().add(new THREE.Vector3(bow, drop, .15)), p3);
    const tube = new THREE.TubeGeometry(curve, 48, .013, 5, false), P = tube.attributes.position, off = pos.length / 3;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); along.push(Math.floor(i / 6) / 48); kind.push(k); seeds.push((n * .377) % 1); }
    for (const i of tube.index.array) index.push(i + off);
    tube.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  g.setIndex(index);
  return g;
}

export function createScene(canvas, { still = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
  renderer.outputColorSpace = 'srgb-linear'; // Les shaders écrivent déjà en sRGB.
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 80);
  camera.position.z = 18;
  const data = buildAttributes();

  const shared = {
    uTime: { value: still ? 6 : 0 }, uIntro: { value: still ? 1 : 0 }, uExplode: { value: 0 }, uP: { value: 0 }, uSwirl: { value: still ? 0 : 1 },
    uFrom: { value: 0 }, uTo: { value: 0 }, uDim: { value: 1 }, uPx: { value: 400 },
    uM: { value: Array.from({ length: 4 }, () => new THREE.Group().matrix) },
    uHot: { value: new Float32Array(7).fill(1) }, uBase: { value: Float32Array.from(data.base) },
    uTint: { value: SECTIONS.map(s => { const c = new THREE.Color(s.color); return new THREE.Vector3(c.r, c.g, c.b); }) },
  };
  const spots = [0, 1, 2, 3].map(() => new THREE.Group());

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cubes = new THREE.InstancedBufferGeometry();
  cubes.index = box.index;
  for (const k of ['position', 'normal', 'uv']) cubes.setAttribute(k, box.attributes[k]);
  const give = (g, Type, pick = x => x) => {
    for (const [k, n, v] of [['aA', 4, data.A], ['aB', 4, data.B], ['aC', 4, data.C], ['aD', 4, data.D], ['aInk', 3, data.I]]) g.setAttribute(k, new Type(pick(v, n), n));
  };
  give(cubes, THREE.InstancedBufferAttribute);
  cubes.instanceCount = N;
  const premultiplied = { transparent: true, blending: 5, blendSrc: 201, blendDst: 205, blendSrcAlpha: 201, blendDstAlpha: 205, blendEquation: 100 };
  const cubeMat = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: CUBES_VS, fragmentShader: CUBES_FS, ...premultiplied });
  const cubeMesh = new THREE.Mesh(cubes, cubeMat);
  cubeMesh.frustumCulled = false;

  const glow = new THREE.BufferGeometry();
  const chosen = Array.from({ length: 170 }, (_, i) => (i * 7919 + 1301) % N);
  give(glow, THREE.BufferAttribute, (v, n) => Float32Array.from(chosen.flatMap(i => [...v.subarray(i * n, i * n + n)])));
  glow.setAttribute('position', new THREE.BufferAttribute(new Float32Array(chosen.length * 3), 3));
  const glowMesh = new THREE.Points(glow, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, depthWrite: false, depthTest: false, ...premultiplied }));
  glowMesh.frustumCulled = false; glowMesh.renderOrder = 3;

  const wireU = { uTime: shared.uTime, uShow: { value: 0 }, uMat: { value: spots[2].matrix } };
  const wires = new THREE.Mesh(buildWires(data.nodes), new THREE.ShaderMaterial({ uniforms: wireU, vertexShader: WIRE_VS, fragmentShader: WIRE_FS, depthWrite: false, ...premultiplied }));
  wires.frustumCulled = false; wires.renderOrder = 2;

  const scene = new THREE.Scene();
  scene.add(cubeMesh, wires, glowMesh);

  const fogU = { uTime: shared.uTime, uRatio: { value: 1 }, uScroll: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() } };
  const fogRT = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false });
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2);
  const fogScene = new THREE.Scene(), backScene = new THREE.Scene();
  fogScene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: fogU, vertexShader: QUAD_VS, fragmentShader: FOG_FS, depthTest: false, depthWrite: false })));
  backScene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { uMap: { value: fogRT.texture }, uTime: shared.uTime }, vertexShader: QUAD_VS, fragmentShader: SHOW_FS, depthTest: false, depthWrite: false })));
  for (const s of [fogScene, backScene]) s.children[0].frustumCulled = false;

  let width = 1, height = 1, quality = Math.min(devicePixelRatio || 1, 1.75);
  function resize(w, h) {
    width = w; height = h;
    renderer.setPixelRatio(quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shared.uPx.value = h * quality * .16;
    fogU.uRatio.value = w / h;
    fogRT.setSize(Math.max(8, w >> 2), Math.max(8, h >> 2));
  }
  function render() {
    spots.forEach((s, i) => { s.updateMatrix(); shared.uM.value[i] = s.matrix; });
    wireU.uMat.value = spots[2].matrix;
    const { uFrom, uTo, uP } = shared;
    const at = k => (uFrom.value === k ? 1 - uP.value : 0) + (uTo.value === k ? uP.value : 0);
    wireU.uShow.value = smooth((at(2) - .55) / .45) * shared.uDim.value;
    wires.visible = wireU.uShow.value > .01;
    cubeMat.depthWrite = at(0) < .5;
    glowMesh.visible = at(0) + at(3) > .02;
    renderer.setRenderTarget(fogRT); renderer.render(fogScene, flat);
    renderer.setRenderTarget(null); renderer.render(backScene, flat);
    renderer.clearDepth();
    renderer.render(scene, camera);
  }
  const v = new THREE.Vector3();
  // Position écran d'un point donné dans le repère d'une forme.
  function project(state, x, y, z) {
    v.set(x, y, z).applyMatrix4(spots[state].matrix).project(camera);
    return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height, z: v.z };
  }
  return {
    renderer, camera, spots, uniforms: shared, fog: fogU, data, resize, render, project,
    get quality() { return quality; },
    lower() { if (quality <= .8) return false; quality = Math.max(.75, quality * .78); resize(width, height); return true; },
  };
}
export { clamp, smooth, mix, TAU };
