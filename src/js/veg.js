// 식생: 나무 LOD + 임포스터, 하층 식물, 바위, 풀
import * as THREE from 'three';
import { mergeGeometries } from './util.js';
import { pack, pos3, uv2, tex } from './pack.js';
import { G, patch, depthMat, GLSL_COMMON, PHONE } from './gfx.js';
import { HALF } from './terrain.js';
import { SEA, ISLES, isleTop } from './places.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); s ^= s >>> 16; return (s >>> 0) / 4294967296; }; }
function rnd(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
export { tex };
const IGN = 'float ign_(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export const FADE_V = 'uniform vec4 uFade; varying float vFd; varying float vAO; varying vec3 vTint; varying float vLH;';
export const FADE_F = IGN + ' uniform vec4 uFade; varying float vFd; varying float vAO; varying vec3 vTint; varying float vLH;';
export const FADE_D = 'if(uFade.w>.5?ign_(gl_FragCoord.xy)>vFd:ign_(gl_FragCoord.xy)<=vFd)discard;';
// 바람 + 거리 페이드 (인스턴스 원점 기준)
const treeWorld = (leaf) => `vec3 io=vec3(modelMatrix*vec4(instanceMatrix[3].xyz,1.)); float dC=distance(uCam,io); vFd=clamp((dC-uFade.x)/max(uFade.y-uFade.x,.01),0.,1.); if(uFade.w>.5)vFd=1.-vFd;
 float hh=max(wp_.y-io.y,0.); vec3 wv=windAt(io,uTime); float bend=min(hh*hh*.0011,1.4); wp_.xz+=wv.xz*bend; ${leaf ? 'vec3 fl=sin(uTime*vec3(2.3,2.9,2.6)+wp_.zxy*vec3(1.3,1.7,1.1)); wp_.xyz+=fl*(.018+.035*uWind.z)*uFade.z;' : ''} float tr=hash12(floor(io.xz*7.)); vTint=mix(vec3(.80,.90,.78),vec3(1.16,1.06,.86),tr); vLH=hh;`;

export function leafMaterial(map, o = {}) {
  const u = { uFade: { value: new THREE.Vector4(1e5, 1e5 + 1, o.flutter ?? 1, 0) }, uTrans: { value: o.trans ?? .55 } };
  const m = new THREE.MeshStandardMaterial({ map, color: o.color ?? 0xffffff, roughness: o.rough ?? .72, side: THREE.DoubleSide, alphaTest: .42, metalness: 0, envMapIntensity: .55, vertexColors: false });
  patch(m, { key: 'leaf' + (o.key || ''), far: true, uniforms: u, vHead: FADE_V + 'attribute float aAO;', vMain: 'vAO=aAO;', vWorld: treeWorld(true),
    fHead: FADE_F + 'uniform float uTrans;', fMap: `${FADE_D}
      vec4 tx=texture2D(map,vMapUv); vec2 mu=vMapUv*512.; float ml=.5*log2(max(dot(dFdx(mu),dFdx(mu)),dot(dFdy(mu),dFdy(mu)))); tx.a*=(1.+max(ml,0.)*.28)*smoothstep(.7,2.8,distance(vWP,uCam)); diffuseColor*=vec4(tx.rgb*vTint,tx.a);`,
    fNormal: 'normal=normalize(vNormal); vec3 fn_=normalize(cross(dFdx(vWP),dFdy(vWP))); fn_=normalize((viewMatrix*vec4(fn_,0.)).xyz); if(dot(fn_,normal)<0.)fn_=-fn_; vec2 lj=(texture2D(map,vMapUv+vec2(.004,0.)).gg-texture2D(map,vMapUv-vec2(0.,.004)).gg)*1.6; normal=normalize(normal*.72+fn_*.38+vec3(lj.x,lj.y,0.)*.5); if(dot(normal,normalize(vViewPosition))<-.35)normal=normalize(normal+normalize(vViewPosition)*.8);',
    fLight: `reflectedLight.indirectDiffuse*=vAO; reflectedLight.indirectSpecular*=vAO*.6; reflectedLight.directDiffuse*=mix(.45,1.,vAO);
      vec3 Lw=normalize(vWP-uCam); float tl=pow(max(dot(Lw,uSunDir),0.),3.)*1.25+.24; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.2,1.25,.42)*uSunCol*gShadow*tl*uTrans*mix(.35,1.,vAO)*.46;` });
  m.userData.u = u; return m;
}
export function barkMaterial(map, normalMap, color = 0xffffff) {
  const u = { uFade: { value: new THREE.Vector4(1e5, 1e5 + 1, 0, 0) } };
  const m = new THREE.MeshStandardMaterial({ map, normalMap, color, roughness: .93 }); m.normalScale.set(1.2, 1.2);
  patch(m, { key: 'bark', far: true, uniforms: u, vHead: FADE_V + 'attribute float aAO;', vMain: 'vAO=aAO;', vWorld: treeWorld(false), fHead: FADE_F,
    fMap: `${FADE_D} diffuseColor*=texture2D(map,vMapUv); float ms=smoothstep(.45,.75,texture2D(uNoise,vWP.xz*.21+vWP.y*.13).r)*smoothstep(7.,.5,vLH); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.095,.022)*(.6+diffuseColor.g*2.5),ms*.75); diffuseColor.rgb*=mix(1.,.6,uWet);`, fLight: 'reflectedLight.indirectDiffuse*=vAO; reflectedLight.indirectSpecular*=vAO;' });
  m.userData.u = u; return m;
}
const fadeDepth = (map, leaf, u) => depthMat({ key: leaf ? 'tl' : 'tb', uniforms: u, vHead: FADE_V + 'attribute float aAO;', vMain: 'vAO=aAO;', vWorld: treeWorld(leaf) }, map, leaf ? .4 : 0);

const SK = new Uint8Array(4096), SC = new Uint16Array(65);
const a2c = (m, v) => { if (m.alphaToCoverage !== v) { m.alphaToCoverage = v; m.needsUpdate = true; } };
export class Layer {   // 동적 인스턴스 묶음
  constructor(parts, cap, scene, cast = true, smode = 3) {
    this.cap = cap; this.n = 0; this.arr = new Float32Array(cap * 16); this.attr = new THREE.InstancedBufferAttribute(this.arr, 16); this.attr.setUsage(THREE.DynamicDrawUsage);
    this.meshes = parts.map(([g, m, d]) => { const k = new THREE.InstancedMesh(g, m, 1); k.instanceMatrix = this.attr; k.count = 0; k.visible = false; k.matrixAutoUpdate = false; k.frustumCulled = false; k.castShadow = cast; k.receiveShadow = true; if (d) k.customDepthMaterial = d; if (smode !== 3) { k.onBeforeShadow = (r, o, c, sc) => { if (!((sc.right < 50 ? 1 : 2) & smode)) k.count = 0; }; k.onAfterShadow = () => { k.count = this.n; }; } scene.add(k); return k; });
  }
  setGeo(gs) { gs.forEach((g, i) => { this.meshes[i].geometry = g; }); }
  begin() { this.n = 0; }
  put(x, y, z, r, s, sy = s, tx = 0, tz = 0) { if (this.n >= this.cap) return; const a = this.arr, o = this.n++ * 16, c = Math.cos(r), n = Math.sin(r); a[o] = c * s; a[o + 1] = tx * s; a[o + 2] = -n * s; a[o + 3] = 0; a[o + 4] = -tx * sy * c; a[o + 5] = sy; a[o + 6] = -tz * sy; a[o + 7] = 0; a[o + 8] = n * s; a[o + 9] = tz * s; a[o + 10] = c * s; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; }
  /* 가까운 것부터 그리면 뒤에 가려진 잎은 색을 칠하지 않는다(1m 간격 계수 정렬) */
  near(p) {
    const n = this.n; if (n < 3 || n > SK.length) return; const a = this.arr, t = this.tmp ||= new Float32Array(this.cap * 16); SC.fill(0); let up = true, last = 0;
    for (let i = 0; i < n; i++) { const x = a[i * 16 + 12] - p.x, z = a[i * 16 + 14] - p.z, k = Math.min(63, Math.sqrt(x * x + z * z) | 0); SK[i] = k; SC[k + 1]++; if (k < last) up = false; last = k; }
    if (up) return; for (let k = 0; k < 64; k++) SC[k + 1] += SC[k];
    for (let i = 0; i < n; i++) { const o = SC[SK[i]]++ * 16, s = i * 16; for (let q = 0; q < 16; q++) t[o + q] = a[s + q]; }
    this.arr.set(n === this.cap ? t : t.subarray(0, n * 16));
  }
  end(p) { if (p) this.near(p); for (const m of this.meshes) { m.count = this.n; m.visible = this.n > 0; } if (!this.n) return; this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * 16); this.attr.needsUpdate = true; }
}
const geo = (P, N, U, I, AO) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aAO', new THREE.Float32BufferAttribute(AO || new Array(P.length / 3).fill(1), 1)); g.setIndex(I); return g; };
/* 휘어지는 잎 줄기 묶음 */
function fronds(n, L, W, o = {}) {
  const P = [], N = [], U = [], I = [], A = []; const R = rnd(o.seed || 5); const S = o.seg || 5;
  for (let f = 0; f < n; f++) {
    const a = f / n * 6.283 * (o.turns || 1) + R() * .5, l = L * (.75 + R() * .45), up = (o.up ?? 1.05) - (o.upv ?? .5) * R(), dr = (o.droop ?? 1.6) * (.8 + R() * .4); let x = 0, y = o.y || 0, r = o.r0 || .02, e = up; const ca = Math.cos(a), sa = Math.sin(a); const b0 = P.length / 3; const tw = (R() - .5) * .5;
    for (let i = 0; i <= S; i++) { const t = i / S; const w = W * l / L * .5; const cx = ca * r, cz = sa * r; const fold = o.fold ?? .25; for (let j = -1; j <= 1; j++) { const px = cx - sa * j * w * Math.cos(tw * t), pz = cz + ca * j * w * Math.cos(tw * t), py = y + Math.abs(j) * w * fold * (o.vdown ? -1 : 1) + j * w * Math.sin(tw * t); P.push(px, py, pz); const nx = ca * -Math.sin(e) * .6 - sa * j * -.35, nz = sa * -Math.sin(e) * .6 + ca * j * -.35, ny = .85; const q = Math.hypot(nx, ny, nz); N.push(nx / q, ny / q, nz / q); U.push((j + 1) / 2, t); A.push(.35 + .65 * Math.min(1, t * 1.6)); } r += Math.cos(e) * l / S; y += Math.sin(e) * l / S; e -= dr / S; }
    for (let i = 0; i < S; i++) for (let j = 0; j < 2; j++) { const q = b0 + i * 3 + j; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  return geo(P, N, U, I, A);
}
function tube(pts, rad, seg, vs = 1) { const P = [], N = [], U = [], I = [], A = []; const n = pts.length; for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832; const r = rad(i / (n - 1)); P.push(pts[i][0] + Math.cos(a) * r, pts[i][1], pts[i][2] + Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); U.push(j / seg * 2, pts[i][1] * vs); A.push(.6 + .4 * Math.min(1, i / 3)); } for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j; I.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); } return geo(P, N, U, I, A); }
export function rockGeo(seed, det = 3, flat = .75) {
  const g0 = new THREE.IcosahedronGeometry(1, det); const p = g0.attributes.position; const R = rnd(seed); const pl = []; for (let i = 0; i < 13; i++) { const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(); pl.push([v, .62 + R() * .3]); } const v = new THREE.Vector3(); const o = R() * 99; const sn = (x, y, z) => Math.sin(x * 3.1 + o) * Math.sin(y * 2.7 + o * 1.3) * Math.sin(z * 3.3 + o * .7);
  const map = new Map(); const P = [], I = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(t => t.toFixed(4)).join(); let id = map.get(k); if (id === undefined) { v.fromBufferAttribute(p, i); let r = 1; for (const [n, d] of pl) { const q = v.dot(n); if (q > .05) r = Math.min(r, d / q); } r = r * .93 + .07 + sn(v.x, v.y, v.z) * .10 + sn(v.x * 2.7, v.y * 2.9, v.z * 2.5) * .045; id = P.length / 3; map.set(k, id); P.push(v.x * r, v.y * r * flat, v.z * r * .86); } I.push(id); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aAO', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(1), 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function rockMaterial(world, layer = 2) {
  return patch(new THREE.MeshStandardMaterial({ roughness: .9 }), { key: 'rockB' + layer, far: true, uniforms: { tAlb: world.uAlb, tNrm: world.uNrm }, vHead: 'attribute float aAO; varying vec3 vOP,vON; varying float vRa,vRs;', vMain: `
      vOP=position; vON=normal; vRa=aAO; vRs=1.;
      #ifdef USE_INSTANCING
       float is_=length(instanceMatrix[0].xyz); vRs=is_; vOP=position*is_+instanceMatrix[3].xyz*.37;
      #endif`,
    fHead: `uniform mediump sampler2DArray tAlb,tNrm; varying vec3 vOP,vON; varying float vRa,vRs; float gRr=.88; vec3 gRn;
      vec3 t3(sampler2DArray t,vec3 q,vec3 b,float l){return texture(t,vec3(q.zy,l)).rgb*b.x+texture(t,vec3(q.xz,l)).rgb*b.y+texture(t,vec3(q.xy,l)).rgb*b.z;}`, fMap: `vec3 bw=pow(abs(normalize(vON)),vec3(5.));bw/=bw.x+bw.y+bw.z; vec3 q=vOP*.30; float volc=step(.45,texture2D(uCtrl,(vWP.xz+1025.)/2050.).g); float RL=volc>.5?5.:${layer}.;
      vec3 a=t3(tAlb,q,bw,RL); vec3 nq=t3(tNrm,q,bw,RL); vec3 a2=t3(tAlb,q*.21,bw,RL); vec3 mc=t3(tAlb,vOP*.062,bw,8.); float near=smoothstep(30.,7.,distance(uCam,vWP)); vec3 dq=t3(tNrm,q*4.3,bw,RL);
      if(volc>.5)a*=1.7; else {a*=.45+dot(a2,vec3(.3,.59,.11))*2.35; a=mix(a,mc*1.2,.18);} a*=.62+nq.z*.62; a*=mix(1.,.66+dq.z*.62,near);
      vec3 wn=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)); float hum=texture2D(uCtrl,(vWP.xz+1025.)/2050.).r; float nm=texture2D(uNoise,vWP.xz*.13+vWP.y*.05).r; float ms=smoothstep(.40,.78,wn.y*.72+nq.z*.28+(nm-.5)*.9+hum*.22-.10)*(1.-volc)*smoothstep(150.,110.,vWP.y); vec3 mo=t3(tAlb,q*.8,bw,6.)*vec3(.92,1.12,.62); mo=mix(mo,vec3(.085,.12,.026)*(.4+nq.z*1.4),smoothstep(.45,.9,ms)*.75); a=mix(a,mo,ms*.92);
      float gh=hAt(vWP.xz); float hg=vWP.y-gh; float lk=smoothstep(.55,.95,nm+.25-wn.y*.25); a=mix(a,a*vec3(1.35,1.02,.62),lk*.28*(1.-ms)); a*=mix(.50,1.,smoothstep(-.05,.42,hg)); float dry=1.-smoothstep(1.4,.0,vWP.y)*step(gh,2.); a*=mix(.55,1.,min(dry,1.-uWet*.75)); gRr=mix(.36,mix(.86,.97,ms),min(dry,1.-uWet));
      float sn=smoothstep(140.,175.,vWP.y)*smoothstep(.30,.62,wn.y+(nq.z-.5)*.5); a=mix(a,vec3(.80,.85,.93),sn); a*=mix(.55,1.,vRa); diffuseColor.rgb=a; gRn=vec3((nq.xy*2.-1.)*1.05+(dq.xy*2.-1.)*.55*near,0.)*(1.-sn*.7);`,
    fRough: 'float roughnessFactor=gRr;', fNormal: `{ vec3 wn2=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)); vec3 tx=normalize(abs(wn2.y)>.8?vec3(1.,0.,0.)-wn2*wn2.x:cross(vec3(0.,1.,0.),wn2)); vec3 ty=cross(wn2,tx); normal=normalize((viewMatrix*vec4(normalize(wn2+tx*gRn.x+ty*gRn.y),0.)).xyz); }`,
    fLight: 'reflectedLight.indirectDiffuse*=vRa; reflectedLight.indirectSpecular*=vRa*vRa; reflectedLight.directDiffuse*=mix(.6,1.,vRa);' });
}

const rd = q => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos3(q.a.p, q.mn, q.sz), 3)); const ib = new THREE.InterleavedBuffer(q.a.n.a, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('aAO', new THREE.InterleavedBufferAttribute(ib, 1, 3, true)); if (q.a.u) g.setAttribute('uv', new THREE.BufferAttribute(uv2(q.a.u, q.u0, q.us), 2)); g.setIndex(new THREE.BufferAttribute(q.i[0], 1)); return g; };

export class Vegetation {
  static fetch() { return Promise.all([pack('rocks.bin'), pack('trees.bin'), tex('t/bark_oak_c.webp', 1), tex('t/bark_oak_n.webp'), tex('t/bark_pine_c.webp', 1), tex('t/bark_pine_n.webp'), ...['oak', 'ash', 'pine', 'fern', 'palm', 'broad'].map(k => tex(`t/leaf_${k}.webp`, 1, { flipY: k === 'fern' || k === 'palm' || k === 'broad' })), ...['A', 'N'].map(k => tex(`t/imp${k}.webp`, 0, { flipY: false, pre: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 1 }))]); }
  async build(files, world, scene, pipe, step) {
    this.world = world; this.scene = scene; this.pipe = pipe;
    const [RK, TR, oakC, oakN, pineC, pineN, lOak, lAsh, lPine, lFern, lPalm, lBroad, iA, iN] = files;
    this.impA = iA; this.impN = iN; const RJ = RK.h.names.map(n => ({ name: n })); this.rd = rd; this.rockG = RJ.map(r => { const g = [1, 2].map(l => RK.m[r.name + l] && rd(RK.m[r.name + l])).filter(Boolean); return { name: r.name, cliff: r.name[0] === 'c', g: [g[0], ...g] }; });
    this.leafTex = { oak: lOak, ash: lAsh, pine: lPine, fern: lFern, palm: lPalm, broad: lBroad }; const barks = { oak: [oakC, oakN], pine: [pineC, pineN] };
    const tint = { jungle1: 0x8fa56a, jungle2: 0x7f9a5c, giant: 0x7d9a62, oak: 0xa3a968, pine1: 0x7f9270, pine2: 0x849a72, bush1: 0x9ab070, bush2: 0x8aa060, palm: 0xb4c084 };
    this.types = TR.h.types.map(t => { const l = [rd(TR.m[t.name + '.bark']), rd(TR.m[t.name + '.leaf'])]; return { ...t, geos: [l, l] }; });
    // 야자수
    const pp = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pp.push([1.9 * t * t, 10.5 * t, .5 * t * t]); } const pt = tube(pp, t => .26 - .10 * t + .12 * Math.exp(-t * 14), 8, .5), pf = fronds(17, 4.3, 1.7, { up: 1.0, upv: 1.0, droop: 2.1, fold: .28, vdown: true, seed: 8, turns: 1, seg: 6 }); pf.translate(1.9, 10.45, .5);
    this.types.push({ name: 'palm', h: 12, c: [1.6, 9.5, .4], r: [4.6, 3, 4.6], trunk: .3, leaf: 'palm', bark: 'oak', geos: [[pt, pf], [pt, pf]] });
    this.tIdx = Object.fromEntries(this.types.map((t, i) => [t.name, i]));
    for (const t of this.types) {
      const [bc, bn] = barks[t.bark]; t.bush = t.name.startsWith('bush'); t.layers = [0, 1].map(l => {
        const bm = barkMaterial(bc, bn, t.name === 'palm' ? 0xb8a88c : 0xd8d2c8), lm = leafMaterial(this.leafTex[t.leaf], { color: tint[t.name], trans: t.leaf === 'pine' ? .3 : .6 });
        const L = new Layer([[t.geos[l][0], bm, fadeDepth(null, false, bm.userData.u)], [t.geos[l][1], lm, fadeDepth(this.leafTex[t.leaf], true, lm.userData.u)]], l ? 500 : PHONE ? 1 : 130, scene, true, l && !PHONE ? 2 : 3); L.mats = [bm, lm]; return L;
      });
    }
    await step(); this.place(); await step(); this.bakeCanopy(); this.bakeImpostors(); await step(); this.initUnder(); this.initGrass(); this.setQuality(pipe.q); return this;
  }
  /* 가까운 나무·바위를 세밀한 모형으로 교체(플레이 중) */
  async refine(wait) {
    const T = await pack('trees.hd.bin'); for (const t of this.types) { if (!T.m[t.name + '.bark']) continue; const l = [rd(T.m[t.name + '.bark']), rd(T.m[t.name + '.leaf'])]; await wait(); t.geos = [l, t.geos[1]]; t.layers[0].setGeo(l); await wait(); }
    const R = await pack('rocks.hd.bin'); for (let i = 0; i < this.rockG.length; i++) { const q = R.m[this.rockG[i].name + '0']; if (!q) continue; const g = rd(q); this.rockG[i].g[0] = g; this.RL[i][0].setGeo([g]); await wait(); }
  }
  setQuality(q) {
    this.q = q; for (const t of this.types) t.layers.forEach((L, l) => { L.mats.forEach(m => { a2c(m, q.msaa > 0 && !!m.alphaTest); const f = m.userData.u.uFade.value; const end = t.bush ? q.tree1 * 1.05 : q.tree1; if (l === 0) f.set(q.tree0 - 4, q.tree0, f.z, 1), f.w = 1; else f.set(end - 5, end, f.z, 1); }); });
    // LOD1은 양쪽 페이드 → 시작은 겹쳐 그림
    if (this.impMat) { this.impMat.uniforms_.uFade.value.set(q.tree1 - 13, q.tree1 - 7, 0, 0); a2c(this.impMat, q.msaa > 0); }
    for (const m of this.underMats || []) a2c(m, q.msaa > 0); this.lastX = 1e9;
  }
  place() {
    const W = this.world, C = 32, cs = 64; this.C = C; this.cs = cs; this.cells = Array.from({ length: C * C }, () => []); this.rocks = Array.from({ length: C * C }, () => []); const R = rnd(4242), I = this.tIdx, nn = new THREE.Vector3(); this.trees = [];
    const put = (x, z, type, s, sink = .15) => { const y = W.height(x, z) - sink; const t = { x, y, z, r: R() * 6.283, s, type, hp: 100, id: this.trees.length, alive: true, tx: (R() - .5) * .08, tz: (R() - .5) * .08 }; this.trees.push(t); this.cells[((z + HALF) / cs | 0) * C + ((x + HALF) / cs | 0)].push(t); };
    const step = 8.6; for (let gz = -960; gz < 960; gz += step) for (let gx = -960; gx < 960; gx += step) {
      const x = gx + R() * step * .92, z = gz + R() * step * .92; const h = W.height(x, z); const a = R(), b = R(); if (h < 1.0 || (W.water(x, z) > 0 && h < W.water(x, z) + .8)) continue;
      const f = W.ctrlAt(x, z, 0), v = W.ctrlAt(x, z, 1), rd = W.ctrlAt(x, z, 2), gl = W.ctrlAt(x, z, 3); if (rd > .04 || W.ctrlAt(x + 4, z, 2) > .1 || W.ctrlAt(x - 4, z, 2) > .1 || W.ctrlAt(x, z + 4, 2) > .1 || W.ctrlAt(x, z - 4, 2) > .1) continue; if (Math.hypot(x + 84, z + 156) < 34) continue;
      W.normal(x, z, nn, 2); const sl = 1 - nn.y; const big = .8 + R() * .45;
      if (h < 5.2 && sl < .12) { if (a < .20 + f * .12 && W.noise(x, z, 190) > .40) put(x, z, I.palm, .75 + R() * .5, .2); else if (a > .93) put(x, z, I.bush1, .5 + R() * .4); continue; }
      const alp = THREE.MathUtils.smoothstep(h, 78, 128) + (z < -330 && x < 120 ? .35 : 0); if (h > 215 || sl > .42 || v > .55) { continue; }
      if (a < f * .97) { if (b < alp) { if (sl < .36) put(x, z, R() < .6 ? I.pine1 : I.pine2, big * (h > 150 ? .62 : .95), .4); } else if (sl < .30) { const west = Math.exp(-((x + 600) ** 2 + (z + 60) ** 2) / 52000) + gl * .55; if (R() < west * .42 + .012) { if (R() < .62) put(x, z, I.giant, .72 + R() * .42, 1.0); } else put(x, z, R() < .55 ? I.jungle1 : I.jungle2, .55 + R() * .62, .5); } if (R() < .32) put(x + 3.5, z + 2, R() < .5 ? I.bush1 : I.bush2, .55 + R() * .75); }
      else if (sl < .2) { const pn = W.noise(x, z, 320); if (a > .985 - pn * .03 && v < .3) put(x, z, I.oak, .7 + R() * .6, .2); else if (a > .93 && v < .4) put(x, z, R() < .6 ? I.bush1 : I.bush2, .4 + R() * .6); }
    }
    { const Q = rnd(5151); for (const s of ISLES) { const n = s.k === 'main' ? 46 : s.k === 'top' ? 7 : 11; for (let i = 0; i < n; i++) { const a = Q() * 6.28, d = s.r * (.25 + .62 * Math.sqrt(Q())), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = isleTop(s, x, z), q = Q(); if (y === null || Math.hypot(x - 92, z + 52) < 9 || Math.hypot(x - 134, z + 18) < 16 && s.k === 'main') continue; const ty = q < .30 ? I.oak : q < .5 ? I.pine1 : I.bush1; const t = { x, y: y - .25, z, r: Q() * 6.283, s: (ty === I.bush1 ? .5 + Q() * .5 : .42 + Q() * .4) * (s.k === 'main' ? 1.15 : .8), type: ty, hp: 100, id: this.trees.length, alive: true, tx: 0, tz: 0, sky: true }; this.trees.push(t); this.cells[((z + HALF) / cs | 0) * C + ((x + HALF) / cs | 0)].push(t); if (i % 3 === 0) { const x2 = x + 3, z2 = z - 2, y2 = isleTop(s, x2, z2); if (y2 !== null) this.rocks[((z2 + HALF) / cs | 0) * C + ((x2 + HALF) / cs | 0)].push({ x: x2, y: y2 - .2, z: z2, r: Q() * 6, s: .4 + Q() * 1.1, v: (Q() * 4) | 0, hp: 1e9, alive: true, rock: true, sky: true }); } } } }
    for (let i = 0; i < 5200; i++) { const x = (R() - .5) * 1900, z = (R() - .5) * 1900, h = W.height(x, z); if (h < -3 || W.ctrlAt(x, z, 2) > .02 || (Math.hypot(x - 205, z - 745) < 22)) continue; W.normal(x, z, nn, 2); const sl = 1 - nn.y; const p = .10 + sl * 1.7 + W.ctrlAt(x, z, 1) * .5 + (h < 3 ? .12 : 0); if (R() > p) continue; const s = Math.pow(R(), 3.2) * 3.1 + .28; this.rocks[((z + HALF) / cs | 0) * C + ((x + HALF) / cs | 0)].push({ x, y: h - s * .22, z, r: R() * 6.28, s, v: (R() * 4) | 0, hp: 60 + s * 60, alive: true, rock: true }); }
    // 절벽 덩어리: 가파른 비탈에 바깥을 보게 박는다
    this.cliffs = []; const clf = (x, z, s, v, sink, r) => { const y = W.height(x, z); const t = { x, y: y - s * sink, z, r, s: s * .5, ds: s, dy: .85 + R() * .4, v, hp: 1e9, alive: true, rock: true, cliff: true, tx: (R() - .5) * .16, tz: (R() - .5) * .16 }; this.cliffs.push(t); this.rocks[((z + HALF) / cs | 0) * C + ((x + HALF) / cs | 0)].push(t); };
    for (let gz = -980; gz < 980; gz += 10) for (let gx = -980; gx < 980; gx += 10) { const x = gx + R() * 9, z = gz + R() * 9, q = R(), q2 = R(), q3 = R(); const h = W.height(x, z); if (h < -4 || h > 262 || W.ctrlAt(x, z, 2) > .02 || W.water(x, z) > 1 && Math.hypot(x + 84, z + 156) < 40) continue; W.normal(x, z, nn, 5); const sl = 1 - nn.y; if (sl < .24) continue; const nz = W.noise(x, z, 130); if (q > (sl - .16) * 1.9 * (.45 + nz)) continue; const s = 2.4 + q2 * q2 * 7.5 * Math.min(1, sl * 1.9); clf(x - nn.x * s * .30, z - nn.z * s * .30, s, 4 + (q3 * 3 | 0), .12, Math.atan2(nn.x, nn.z) + (R() - .5) * .5); if (q2 > .6) { const a = R() * 6.28; const s2 = s * (.3 + R() * .3); clf(x + Math.cos(a) * s * .9 + nn.x * s * .4, z + Math.sin(a) * s * .9 + nn.z * s * .4, s2, (R() * 4) | 0, .25, R() * 6.28); } }
    // 평지의 바위 무리
    for (let i = 0; i < 240; i++) { const x = (R() - .5) * 1800, z = (R() - .5) * 1800, h = W.height(x, z); if (h < .3 || h > 200 || W.ctrlAt(x, z, 2) > .01 || Math.hypot(x - 208, z - 744) < 40) continue; W.normal(x, z, nn, 3); if (nn.y < .86) continue; const n = 3 + R() * 5 | 0, S0 = .9 + R() * R() * 3.4; for (let k = 0; k < n; k++) { const a = R() * 6.28, d = S0 * (k ? .7 + R() * 1.5 : 0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; const s = S0 * (k ? .25 + R() * .55 : 1); if (Math.abs(px) > 1000 || Math.abs(pz) > 1000 || W.ctrlAt(px, pz, 2) > .01) continue; this.rocks[((pz + HALF) / cs | 0) * C + ((px + HALF) / cs | 0)].push({ x: px, y: W.height(px, pz) - s * .24, z: pz, r: R() * 6.28, s, v: (R() * 4) | 0, hp: 60 + s * 60, alive: true, rock: true }); } }
    // 바다 밑 바위
    { const Q = rnd(991); for (let i = 0; i < 2600; i++) { const x = (Q() - .5) * 2000, z = (Q() - .5) * 2000, h = W.height(x, z), a = Q(), b = Q(), v = (Q() * 4) | 0; if (h > -4 || Math.hypot(x - SEA.city.x, z - SEA.city.z) < 50) continue; W.normal(x, z, nn, 2); const sl = 1 - nn.y; if (a > .22 + sl * 2 + (h < -28 ? .25 : 0)) continue; const s = .5 + Math.pow(b, 2.6) * 4.2; this.rocks[((z + HALF) / cs | 0) * C + ((x + HALF) / cs | 0)].push({ x, y: h - s * .2, z, r: a * 40, s, v, hp: 60 + s * 60, alive: true, rock: true }); } }
    for (const c of this.cells) c.sort((a, b) => a.type - b.type); this.rockL = []; for (const c of this.rocks) for (const r of c) { r.rid = this.rockL.length; this.rockL.push(r); }
  }
  bakeCanopy() {
    const c = this.world.canopy, N = 1024; const f = new Float32Array(N * N); for (const t of this.trees) { const T = this.types[t.type]; if (T.bush || t.sky) continue; const r = Math.max(2, (T.r[0] + T.r[2]) * .5 * t.s * .92) / 2, k = T.name === 'palm' ? .35 : T.name === 'oak' ? .75 : T.leaf === 'pine' ? .6 : .88; const cx = (t.x + HALF) / 2, cz = (t.z + HALF) / 2; for (let j = Math.max(0, cz - r | 0); j <= Math.min(N - 1, cz + r); j++) for (let i = Math.max(0, cx - r | 0); i <= Math.min(N - 1, cx + r); i++) { const d = Math.hypot(i - cx, j - cz) / r; if (d < 1) { const a = k * (1 - d * d * d); const o = j * N + i; f[o] = 1 - (1 - f[o]) * (1 - a); } } }
    for (let i = 0; i < N * N; i++) c[i] = f[i] * 255; this.world.canopyTex.needsUpdate = true;
  }
  canopyAt(x, z) { const i = Math.min(1023, Math.max(0, (x + HALF) / 2 | 0)), j = Math.min(1023, Math.max(0, (z + HALF) / 2 | 0)); return this.world.canopy[j * 1024 + i] / 255; }
  bakeImpostors() {
    const S = 256, types = this.types.filter(t => !t.bush), H = types.length * S; types.forEach((t, i) => { t.imp = i; const hw = t.hw = Math.max(t.r[0], t.r[2]) * 1.06 + Math.hypot(t.c[0], t.c[2]), h = t.h * 1.03; t.hh = [h * .5, (h * Math.cos(.8) + hw * 2 * Math.sin(.8)) * .5]; });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const L = this.trees.filter(t => this.types[t.type].imp !== undefined); const p = new Float32Array(L.length * 4), q = new Float32Array(L.length * 4), h = new Float32Array(L.length * 4); L.forEach((t, i) => { const T = this.types[t.type]; t.ii = i; p.set([t.x, t.y, t.z, t.s], i * 4); q.set([t.r, T.imp, T.hw, T.h], i * 4); h.set([T.hh[0], T.hh[1], 0, 0], i * 4); });
    this.impP = new THREE.InstancedBufferAttribute(p, 4); g.setAttribute('aP', this.impP); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(q, 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(h, 4)); g.instanceCount = L.length;
    const u = { uFade: { value: new THREE.Vector4(90, 105, 0, 0) }, tI: { value: this.impA }, tIN: { value: this.impN }, uRows: { value: H / S } };
    const m = patch(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, alphaTest: .4, envMapIntensity: .55 }), { key: 'imp', far: true, uniforms: u, vHead: 'attribute vec4 aP,aQ,aH; uniform vec4 uFade; uniform float uRows; varying vec2 vI; varying float vFd,vRot; varying vec3 vTint;',
      vMain: `vec3 bo=aP.xyz+vec3(0.,aQ.w*.5*aP.w,0.); vec3 tc=uCam-bo; float dl=length(tc); float d2=distance(uCam,aP.xyz); vFd=clamp((d2-uFade.x)/(uFade.y-uFade.x),0.,1.); vec3 td=tc/dl; float az=atan(td.z,td.x)+aQ.x; float ix=mod(floor(az/.7853982+.5),8.); float e=td.y>.42?1.:0.; vec3 rt=normalize(vec3(td.z,0.,-td.x)); vec3 up=e>.5?normalize(cross(td,rt)):vec3(0.,1.,0.); float hh=e>.5?aH.y:aH.x;
       transformed=bo+(rt*position.x*aQ.z+up*position.y*hh)*aP.w*(vFd>0.?1.:0.); transformed.xz+=windAt(aP.xyz,uTime).xz*max(position.y,0.)*.35; vI=vec2((e*8.+ix+uv.x)/16.,(aQ.y+uv.y)/uRows); vRot=aQ.x; float tr=hash12(floor(aP.xz*7.)); vTint=mix(vec3(.80,.90,.78),vec3(1.16,1.06,.86),tr);`,
      fHead: IGN + 'uniform sampler2D tI,tIN; varying vec2 vI; varying float vFd,vRot; varying vec3 vTint;', fMap: 'if(ign_(gl_FragCoord.xy)>vFd)discard; vec4 tx=texture2D(tI,vI); vec2 mu=vI*vec2(4096.,2048.); float ml=.5*log2(max(dot(dFdx(mu),dFdx(mu)),dot(dFdy(mu),dFdy(mu)))); vec3 ic=tx.rgb/max(tx.a,.05); diffuseColor=vec4(ic*ic*vTint,tx.a*(1.+max(ml,0.)*.35));',
      fNormal: 'vec4 nq=texture2D(tIN,vI); vec3 on=nq.rgb/max(nq.a,.05)*2.-1.; float cr=cos(vRot),sr=sin(vRot); on=vec3(cr*on.x+sr*on.z,on.y,-sr*on.x+cr*on.z); normal=normalize((viewMatrix*vec4(on,0.)).xyz);',
      fLight: 'vec3 Lw=normalize(vWP-uCam); float tl=pow(max(dot(Lw,uSunDir),0.),3.)*.9+.22; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.25,.5)*uSunCol*gShadow*tl*.2; reflectedLight.indirectDiffuse*=.8;' });
    m.uniforms_ = u; this.impMat = m; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; this.scene.add(mesh); this.impMesh = mesh;
  }
  initUnder() {
    const S = this.scene, T = this.leafTex; this.underMats = []; const lf = (t, c, o) => { const m = leafMaterial(t, { color: c, ...o }); m.userData.u.uFade.value.set(48, 60, .6, 1); this.underMats.push(m); return m; };
    const fern = fronds(11, 1.05, .62, { up: 1.15, upv: .55, droop: 1.75, fold: .12, seed: 3, seg: 5 }), broad = fronds(8, 1.5, .72, { up: 1.35, upv: .45, droop: 1.5, fold: .22, seed: 7, seg: 5 }), tuft = fronds(9, 1.9, .55, { up: 1.3, upv: .5, droop: 1.5, fold: .2, seed: 12, seg: 5 });
    const flowerG = (() => { const P = [], N = [], C = [], I = [], U = [], A = []; const R = rnd(9); for (let k = 0; k < 7; k++) { const x = (R() - .5) * .8, z = (R() - .5) * .8, h = .28 + R() * .3, s = .045 + R() * .03; const b = P.length / 3; P.push(x - .006, 0, z, x + .006, 0, z, x, h, z); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); C.push(.12, .25, .05, .12, .25, .05, .2, .35, .08); I.push(b, b + 1, b + 2); for (let p = 0; p < 6; p++) { const a = p / 6 * 6.283, c = P.length / 3, w = .5; const f = (q, r, y) => { P.push(x + Math.cos(q) * r * s, h + y * s, z + Math.sin(q) * r * s); N.push(0, 1, 0); }; f(a, .15, .1); f(a - w * .55, .9, .35); f(a, 1.35, .25); f(a + w * .55, .9, .35); C.push(1, .85, .3, 1, 1, 1, 1, 1, 1, 1, 1, 1); I.push(c, c + 1, c + 2, c, c + 2, c + 3); } } for (let i = 0; i < P.length / 3; i++) { U.push(0, 0); A.push(1); } const g = geo(P, N, U, I, A); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; })();
    const flm = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 }), { key: 'flower', vHead: 'varying vec3 vFc;', vWorld: 'float hf=max(wp_.y-instanceMatrix[3].y,0.); wp_.xz+=windAt(wp_.xyz,uTime).xz*hf*.35; float fc=hash12(floor(instanceMatrix[3].xz*.12)); vFc=fc<.25?vec3(.95,.25,.12):fc<.5?vec3(.42,.28,.95):fc<.75?vec3(1.,.72,.10):vec3(.95,.9,.98);', fHead: 'varying vec3 vFc;', fColor: 'if(vColor.r>.9)diffuseColor.rgb=vColor.g>.95?vFc:vec3(.9,.6,.1);' });
    const mg = (() => { const cap = new THREE.LatheGeometry([[0, .50], [.14, .485], [.27, .42], [.34, .32], [.345, .29], [.22, .315], [.04, .33]].map(p => new THREE.Vector2(...p)), 14), st = new THREE.CylinderGeometry(.035, .06, .36, 7, 1, true); st.translate(0, .16, 0); const a = [cap, st].map((g, i) => { const n = g.attributes.position.count; g.setAttribute('aCap', new THREE.Float32BufferAttribute(new Array(n).fill(i ? 0 : 1), 1)); return g; }); const g = mergeGeometries(a); return g; })();
    const mm = patch(new THREE.MeshStandardMaterial({ roughness: .45, color: 0xcfd8d0, side: THREE.DoubleSide }), { key: 'mush', vHead: 'attribute float aCap; varying float vCap; varying vec3 vOP; varying float vH2;', vMain: 'vCap=aCap; vOP=position;', vWorld: 'vH2=hash12(floor(instanceMatrix[3].xz*3.));', fHead: 'varying float vCap; varying vec3 vOP; varying float vH2;', fColor: 'vec3 mc=mix(vec3(.05,.42,.55),vec3(.40,.12,.62),step(.6,vH2)); diffuseColor.rgb=mix(vec3(.62,.66,.6),mc,vCap);', fEmis: 'float gill=vCap*smoothstep(.36,.29,vOP.y); float sp=vCap*smoothstep(.66,.72,texture2D(uNoise,vOP.xz*.9+vH2).g); totalEmissiveRadiance+=mix(vec3(.03,.75,1.),vec3(.65,.16,1.),step(.6,vH2))*(gill*1.3+sp*1.5+vCap*.16+(1.-vCap)*.10)*(.22+1.6*(1.-uDay))*(.8+.2*sin(uTime*1.3+vH2*20.));' });
    const dl = (t, m) => fadeDepth(t, true, m.userData.u); const m1 = lf(T.fern, 0x93a86a), m2 = lf(T.broad, 0x7d9c5c, { rough: .66 }), m3 = lf(T.palm, 0x93a868);
    this.U = { fern: new Layer([[fern, m1, dl(T.fern, m1)]], 1800, S, true, 1), broad: new Layer([[broad, m2, dl(T.broad, m2)]], 700, S, true, 1), tuft: new Layer([[tuft, m3, dl(T.palm, m3)]], 500, S, true, 1), flower: new Layer([[flowerG, flm]], 1800, S, false), mush: new Layer([[mg, mm]], 900, S, false) };
    const rm = this.rockMat = rockMaterial(this.world); this.RL = this.rockG.map(r => [new Layer([[r.g[0], rm]], 90, S), new Layer([[r.g[1], rm]], 420, S), new Layer([[r.g[2], rm]], 1400, S, true, 2)]); this.uc = new Map();
  }
  under(ci, cj) { // 32m 셀 하층식생
    const k = cj * 64 + ci; let c = this.uc.get(k); if (c) return c; if (this.uc.size > 260) this.uc.delete(this.uc.keys().next().value);
    const W = this.world, R = rnd(k * 7919 + 13), x0 = ci * 32 - HALF, z0 = cj * 32 - HALF, nn = new THREE.Vector3(); c = []; const N = 170;
    for (let i = 0; i < N; i++) { const x = x0 + R() * 32, z = z0 + R() * 32, a = R(), b = R(), s = .7 + R() * .7, r = R() * 6.283; const h = W.height(x, z); if (h < 1.6 || h > 165 || W.ctrlAt(x, z, 2) > .12) continue; const w = W.water(x, z); if (w && h < w + .3) continue; W.normal(x, z, nn); if (nn.y < .8) continue; const f = Math.max(W.ctrlAt(x, z, 0), this.canopyAt(x, z)), g = W.ctrlAt(x, z, 3), v = W.ctrlAt(x, z, 1); if (v > .5) continue; const cl = W.noise(x, z, 46);
      if (a < f * (.25 + cl * .75)) { if (g > .35 && b < .3) c.push(['mush', x, h - .02, z, r, s * (.5 + R() * 2.2)]); else if (b < .62) c.push(['fern', x, h - .04, z, r, s * 1.12]); else if (b < .82) c.push(['broad', x, h - .05, z, r, s]); else if (b < .95) c.push(['tuft', x, h - .05, z, r, s * .8]); else c.push(['mush', x, h - .02, z, r, s * .5]); }
      else if (f < .45 && cl > .44 && b < .72) c.push(['flower', x, h, z, r, s * 1.05]); }
    this.uc.set(k, c); return c;
  }
  initGrass() {
    const T = this.tile = 12; const mk = (n, seg, wMul, seed) => { const R = rnd(seed); const g = new THREE.InstancedBufferGeometry(); const P = [], I = [], N = []; for (let i = 0; i <= seg; i++) { const t = i / seg; const w = (1 - t * t * .92) * wMul; if (i < seg) { P.push(-w, t, 0, w, t, 0); N.push(0, 1, 0, 0, 1, 0); } else { P.push(0, 1, 0); N.push(0, 1, 0); } } for (let i = 0; i < seg - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = (seg - 1) * 2; I.push(a, a + 1, a + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const B = new Float32Array(n * 4); let cx = 0, cz = 0, cr = 0; for (let i = 0; i < n; i++) { if (i % 9 === 0) { cx = R() * T; cz = R() * T; cr = R(); } const sp = i % 9 < 6 ? .26 : 1.1; B.set([(cx + (R() - .5) * sp + T) % T, (cz + (R() - .5) * sp + T) % T, R() * 6.283, cr * .6 + R() * .4], i * 4); } g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.userData = { n }; return g; };
    this.gG = PHONE ? [mk(10500, 2, 1.35, 1), mk(5600, 1, 2.2, 2), mk(2500, 1, 3.1, 3), mk(1000, 1, 4.6, 4)] : [mk(11500, 4, .92, 1), mk(6400, 3, 1.25, 2), mk(2900, 2, 2.1, 3), mk(1050, 1, 3.9, 4)];
    const u = this.gU = { uGR: { value: new THREE.Vector2(62, 78) }, uAvg: { value: new THREE.Color(.10, .16, .035) } };
    this.gMat = patch(new THREE.MeshStandardMaterial({ roughness: .68, side: THREE.DoubleSide, envMapIntensity: .35 }), { key: 'grass', uniforms: u, vHead: 'attribute vec4 aB; uniform vec2 uGR; uniform vec4 uPush[6]; varying float vT; varying vec3 vGc; varying float vTr;',
      vMain: `vec2 wo=modelMatrix[3].xz+aB.xy; float H=hAt(wo); vec4 nt=textureLod(uNormalT,(wo+1024.5)/2048.,0.); vec2 nx=nt.xy*2.-1.; float ny=sqrt(max(1.-dot(nx,nx),.02)); vec4 ct=textureLod(uCtrl,(wo+1025.)/2050.,0.); float n1=textureLod(uNoise,wo/210.,0.).r,n2=textureLod(uNoise,wo/31.,0.).r,n3=textureLod(uNoise,wo/940.+.37,0.).r,n5=textureLod(uNoise,wo/13.,0.).r; float cn=textureLod(uCanopy,wuv(wo),0.).r;
        float d=distance(uCam,vec3(wo.x,H,wo.y)); float gk=smoothstep(2.6,4.2,H+(n1-.5)*2.6)*smoothstep(.27,.15,1.-ny)*smoothstep(.42,.2,ct.g+(n1-.5)*.4)*smoothstep(150.,125.,H+(n1-.5)*46.)*(1.-smoothstep(.18,.42,ct.b+(n2-.5)*.45)); float wl=length(wo-vec2(-165.,-235.))<140.&&H>50.?75.2:0.; gk*=step(wl,H);
        gk*=mix(1.,.32,smoothstep(.22,.62,ct.r+(n2-.5)*.55)); float keep=step(.75,distance(uCam.xz,wo)+abs(uCam.y-H-.4)*.6)*step(aB.w*.92+.04,gk)*step(hash12(wo*3.1),smoothstep(uGR.y,uGR.x,d)); 
        float tall=mix(.30,.62,smoothstep(.35,.8,n5))*mix(1.25,.72,cn)*(.65+aB.w*.7); tall*=mix(1.,1.45,smoothstep(.5,.75,n1)*(1.-ct.r)); float seed=step(.935,fract(aB.w*37.1))*smoothstep(.45,.6,n5*.5+n1*.5)*(1.-ct.r); tall*=1.+seed*.75; tall*=keep; float wd=.0088*(1.+d*.030);
        float t=position.y; float a=aB.z; vec2 fc=vec2(cos(a),sin(a)); vec2 sd=vec2(-fc.y,fc.x); 
        vec3 w=windAt(vec3(wo.x,H,wo.y),uTime); vec2 bend=fc*(.28+.35*fract(aB.w*7.3))+w.xz*.55; bend+=vec2(sin(uTime*4.1+wo.x*2.+aB.w*20.),cos(uTime*3.7+wo.y*2.3+aB.w*17.))*.05*uWind.z;
        for(int i=0;i<6;i++){vec2 q=wo-uPush[i].xy;float r=uPush[i].z;float k=1.-smoothstep(r*.35,r,length(q));k*=step(abs(uPush[i].w-H),r+1.2);bend+=normalize(q+1e-3)*k*2.4;tall*=1.-k*.45;}
        float bl=length(bend); float f=t*t; vec2 off=bend/max(bl,1e-3)*sin(min(bl,1.5)*t)*t*tall; float yy=cos(min(bl,1.5)*t*.8)*t*tall;
        transformed=vec3(aB.x+sd.x*position.x*wd+off.x,H+yy-.02,aB.y+sd.y*position.x*wd+off.y); if(keep<.5)transformed=vec3(0.,-500.,0.);
        vT=t; vec3 dry=vec3(1.45,1.12,.55),wet=vec3(.62,.80,.52); vGc=mix(wet,dry,smoothstep(.3,.75,n1*.6+n3*.5-ct.r*.35))*(.82+n2*.42); vGc=mix(vGc,vGc*vec3(.5,1.05,1.25),ct.a*.6); vGc*=mix(.78,1.24,fract(aB.w*13.7)); float cl_=hash12(floor(wo*1.4)); vGc*=mix(vec3(.80,.92,.70),vec3(1.12,1.04,.92),cl_); vTr=max(aB.w*.96,seed);
        vec3 gn=normalize(vec3(nx.x+sd.x*position.x*.5+bend.x*.25,ny*1.4,nx.y+sd.y*position.x*.5+bend.y*.25)); vNormal=normalize((viewMatrix*vec4(gn,0.)).xyz);`,
      fHead: 'uniform vec3 uAvg; varying float vT; varying vec3 vGc; varying float vTr;', fMap: 'diffuseColor.rgb=uAvg*vGc*mix(.20,1.38,pow(vT,.8)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.2,.6),smoothstep(.72,1.,vTr)*vT);', fNormal: 'normal=normalize(vNormal);',
      fLight: `float ga=mix(.22,1.,vT); reflectedLight.indirectDiffuse*=ga; reflectedLight.indirectSpecular*=ga*.5; reflectedLight.directDiffuse*=mix(.30,1.,vT); vec3 Lw=normalize(vWP-uCam); float tl=pow(max(dot(Lw,uSunDir),0.),4.)*1.6+.20; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.2,.45)*uSunCol*gShadow*tl*vT*.42;`,
    });
    G.uPush.value.forEach(v => v.set(0, 0, .01, -999)); u.uPush = G.uPush; this.gTiles = []; this.gGroup = new THREE.Group(); this.scene.add(this.gGroup);
    for (let i = 0; i < 230; i++) { const m = new THREE.Mesh(this.gG[0], this.gMat); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.matrixAutoUpdate = false; this.gGroup.add(m); this.gTiles.push(m); }
  }
  /* 이 칸에 풀이 날 수 있나(높이·비탈·바위·길) — 한 번 재면 기억한다 */
  grassy(ci, cj) { const k = (cj + 128) * 256 + ci + 128, M = this.gM ||= new Uint8Array(65536); if (M[k]) return M[k] > 1; const W = this.world, T = this.tile, n = _gn; let ok = false; for (let j = 0; j < 5 && !ok; j++) for (let i = 0; i < 5; i++) { const x = (ci + i / 4) * T, z = (cj + j / 4) * T, h = W.height(x, z); if (h < 1.6 || h > 176) continue; W.normal(x, z, n, 1); if (1 - n.y > .27 || W.ctrlAt(x, z, 1) > .62 || W.ctrlAt(x, z, 2) > .66) continue; ok = true; break; } M[k] = ok ? 2 : 1; return ok; }
  updateGrass(cam, fr) {
    const T = this.tile, q = this.q.grass; const R = 34 + 44 * Math.min(1.2, q); this.gU.uGR.value.set(R * .74, R); const cx = Math.floor(cam.position.x / T), cz = Math.floor(cam.position.z / T), n = Math.ceil(R / T); let k = 0; const W = this.world;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (cx + i) * T, z = (cz + j) * T; if (Math.abs(x) > 1000 || Math.abs(z) > 1000) continue; const dx = Math.max(x - cam.position.x, 0, cam.position.x - x - T), dz = Math.max(z - cam.position.z, 0, cam.position.z - z - T); const h = W.height(x + T / 2, z + T / 2); const d = Math.hypot(dx, dz, Math.max(0, Math.abs(cam.position.y - h) - 8)); if (d > R || h > 200 || !this.grassy(cx + i, cz + j)) continue; _s.center.set(x + T / 2, h, z + T / 2); _s.radius = T * .8 + 3; if (!fr.intersectsSphere(_s)) continue; if (k >= this.gTiles.length) break;
      const m = this.gTiles[k++]; m.geometry = this.gG[d < 9 ? 0 : d < 22 ? 1 : d < 44 ? 2 : 3]; m.matrix.makeTranslation(x, 0, z); m.matrixWorld.copy(m.matrix); m.visible = true; }
    for (const g of this.gG) g.instanceCount = Math.round(g.userData.n * Math.min(1, .25 + q * .62)); for (; k < this.gTiles.length; k++) this.gTiles[k].visible = false;
  }
  update(cam, fr) {
    this.updateGrass(cam, fr); const p = cam.position; cam.getWorldDirection(_d); if (Math.hypot(p.x - this.lastX, p.y - this.lastY, p.z - this.lastZ) < 1.2 && _d.dot(this.lastD) > .9985) return; this.lastX = p.x; this.lastY = p.y; this.lastZ = p.z; (this.lastD ||= new THREE.Vector3()).copy(_d);
    const q = this.q, cs = this.cs, C = this.C; for (const t of this.types) t.layers.forEach(l => l.begin()); this.RL.forEach(r => r.forEach(l => l.begin()));
    const D1 = q.tree1 * 1.06, D0 = PHONE ? -1 : q.tree0; const RR = Math.max(D1, 230); const i0 = Math.max(0, (p.x - RR + HALF) / cs | 0), i1 = Math.min(C - 1, (p.x + RR + HALF) / cs | 0), j0 = Math.max(0, (p.z - RR + HALF) / cs | 0), j1 = Math.min(C - 1, (p.z + RR + HALF) / cs | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = this.cells[j * C + i]; for (const t of c) { if (!t.alive) continue; const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d > D1) continue; const T = this.types[t.type]; if (d > 46) { _s.center.set(t.x, t.y + T.h * .5 * t.s, t.z); _s.radius = T.h * .75 * t.s; if (!fr.intersectsSphere(_s)) continue; } if (d < D0) T.layers[0].put(t.x, t.y, t.z, t.r, t.s, t.s, t.tx, t.tz); if (d > D0 - 4) T.layers[1].put(t.x, t.y, t.z, t.r, t.s, t.s, t.tx, t.tz); }
      for (const t of this.rocks[j * C + i]) { if (!t.alive || t.cliff) continue; const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d > 40 + t.s * 120 * q.veg) continue; if (d > 40) { _s.center.set(t.x, t.y, t.z); _s.radius = t.s * 1.5; if (!fr.intersectsSphere(_s)) continue; } this.RL[t.v][d < 9 + t.s * 7 * q.veg ? 0 : d < 30 + t.s * 26 * q.veg ? 1 : 2].put(t.x, t.y, t.z, t.r, t.s); }
    }
    for (const t of this.types) t.layers.forEach((l, i) => l.end(i ? null : p)); { const cf = 1000 * Math.min(1, .55 + q.veg * .45); for (const t of this.cliffs) { const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z), s = t.ds; if (d > Math.min(cf, 60 + s * 130)) continue; if (d > 24 + s) { _s.center.set(t.x, t.y, t.z); _s.radius = s * 1.9; if (!fr.intersectsSphere(_s)) continue; } const l = d < 14 + s * 3.4 * q.veg ? 0 : d < 45 + s * 14 * q.veg ? 1 : 2; this.RL[t.v][l].put(t.x, t.y, t.z, t.r, s, s * t.dy, t.tx, t.tz); } } this.RL.forEach(r => r.forEach(l => l.end()));
    for (const k in this.U) this.U[k].begin(); const RU = 60; for (let j = Math.floor((p.z - RU + HALF) / 32); j <= (p.z + RU + HALF) / 32; j++) for (let i = Math.floor((p.x - RU + HALF) / 32); i <= (p.x + RU + HALF) / 32; i++) { if (i < 0 || j < 0 || i > 63 || j > 63) continue; const u = this.under(i, j); const m = Math.round(u.length * Math.min(1, q.veg)); for (let k = 0; k < m; k++) { const e = u[k]; const d = Math.hypot(e[1] - p.x, e[2] - p.y, e[3] - p.z); if (d > RU) continue; if (d > 14) { _s.center.set(e[1], e[2] + .6, e[3]); _s.radius = 2.4; if (!fr.intersectsSphere(_s)) continue; } this.U[e[0]].put(e[1], e[2], e[3], e[4], e[5]); } }
    for (const k in this.U) this.U[k].end(p);
  }
  near(x, z, r, cb) { const cs = this.cs, C = this.C; for (let j = Math.max(0, (z - r + HALF) / cs | 0); j <= Math.min(C - 1, (z + r + HALF) / cs | 0); j++) for (let i = Math.max(0, (x - r + HALF) / cs | 0); i <= Math.min(C - 1, (x + r + HALF) / cs | 0); i++) { for (const t of this.cells[j * C + i]) if (t.alive && !t.sky && Math.abs(t.x - x) < r && Math.abs(t.z - z) < r) cb(t, this.types[t.type].bush ? 0 : Math.max(.22, this.types[t.type].trunk * t.s * .9)); for (const t of this.rocks[j * C + i]) if (t.alive && !t.sky && Math.abs(t.x - x) < r + 3 && Math.abs(t.z - z) < r + 3) cb(t, t.s * .82); } }
  kill(t) { t.alive = false; if (t.ii !== undefined) { this.impP.array[t.ii * 4 + 3] = 0; this.impP.needsUpdate = true; } this.lastX = 1e9; }
  revive(t) { t.alive = true; t.hp = 100; if (t.ii !== undefined) { this.impP.array[t.ii * 4 + 3] = t.s; this.impP.needsUpdate = true; } this.lastX = 1e9; }
}
const _s = new THREE.Sphere(), _d = new THREE.Vector3(), _gn = new THREE.Vector3();
