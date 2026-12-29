// 탐험가 캐릭터: 실제 사람 체형 + 필드 재킷 + 천 물리(코트 자락·스카프)
import * as THREE from 'three';
import { G, patch } from './gfx.js';
import { tex } from './veg.js';
import { loadBin } from './util.js';
const V3 = THREE.Vector3;
let shared = null;
export async function loadHeroAsset(base) {
  if (shared) return shared; const T = (n, s, o = {}) => tex(`${base}hero/${n}`, s, { flipY: false, ...o });
  const [J, buf, sc, fc, fn, bc, bn, hc, hn, hair, brow, lash, eye, cc, cn, lc, ln] = await Promise.all([fetch(base + 'hero2.json').then(r => r.json()), loadBin(base + 'hero2.bin.json'), T('skin_c.jpg', 1), T('fit_c.jpg', 1), T('fit_n.jpg', 0), T('boots_c.jpg', 1), T('boots_n.jpg', 0), T('hat_c.jpg', 1), T('hat_n.jpg', 0), T('hair.webp', 1), T('brow.webp', 1), T('lash.webp', 1), T('eyes.webp', 1), T('canvas_c.jpg', 1), T('canvas_n.jpg', 0), T('leather_c.jpg', 1), T('leather_n.jpg', 0)]);
  const AO = { fHead: 'varying vec4 vHC;', vHead: 'attribute vec4 aCol; varying vec4 vHC;', vMain: 'vHC=aCol;' }; const wet = 'diffuseColor.rgb*=mix(1.,.66,uWet);';
  const M = (key, o, p = {}) => patch(new THREE.MeshStandardMaterial(o), { key: 'h_' + key, ...AO, fColor: (p.col || '') + wet, fRough: `float roughnessFactor=mix(${(o.roughness ?? .8).toFixed(2)}${p.rgh || ''},.34,uWet*.8);`, fLight: `reflectedLight.indirectDiffuse*=mix(.12,1.,vHC.a); reflectedLight.indirectSpecular*=vHC.a*vHC.a; reflectedLight.directDiffuse*=mix(.55,1.,vHC.a);` + (p.light || ''), fNormal: p.nrm });
  const tint = 'diffuseColor.rgb*=vHC.rgb*vHC.rgb*1.25;';
  const m = {
    skin: M('skin', { map: sc, roughness: .52 }, { col: 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.10))*vec3(.86,.80,.76)*vHC.rgb;', light: 'reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.50,.13,.07)*directionalLights[0].color*.045*gShadow*smoothstep(-.45,.15,dot(normal,directionalLights[0].direction))*(1.-smoothstep(.0,.6,dot(normal,directionalLights[0].direction)));' }),
    fit: M('fit', { map: fc, normalMap: fn, roughness: .82, normalScale: new THREE.Vector2(1.35, 1.35) }, { light: '{float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); reflectedLight.indirectDiffuse*=1.+rm*.6;}' }),
    boots: M('boots', { map: bc, normalMap: bn, roughness: .55 }), hat: M('hat', { map: hc, normalMap: hn, roughness: .9 }),
    eyes: M('eyes', { map: eye, roughness: .07 }, { col: 'diffuseColor.rgb*=1.25;' }), canvas: M('canvas', { map: cc, normalMap: cn, roughness: .88 }, { col: tint }), leather: M('leather', { map: lc, normalMap: ln, roughness: .56 }, { col: tint }),
    hair: M('hair', { map: hair, roughness: .48, side: THREE.DoubleSide, alphaTest: .42 }, { col: 'diffuseColor.rgb*=.55;' }), brow: M('hair', { map: brow, roughness: .8, side: THREE.DoubleSide, alphaTest: .35 }, { col: 'diffuseColor.rgb*=.55;' }), lash: M('hair', { map: lash, roughness: .8, side: THREE.DoubleSide, alphaTest: .35 }, { col: 'diffuseColor.rgb*=.55;' }),
    cloth: patch(new THREE.MeshStandardMaterial({ map: cc, normalMap: cn, roughness: .86, side: THREE.DoubleSide, color: 0x7d6c4c }), { key: 'h_cloth', fColor: wet, fHead: 'varying float vAo;', vHead: 'attribute float aAo; varying float vAo;', vMain: 'vAo=aAo;', fRough: 'float roughnessFactor=mix(.86,.4,uWet*.8);', fLight: 'reflectedLight.indirectDiffuse*=vAo; reflectedLight.directDiffuse*=mix(.7,1.,vAo); if(!gl_FrontFacing){reflectedLight.indirectDiffuse*=.45;}' }),
  }; m.scarf = m.cloth.clone(); m.scarf.onBeforeCompile = m.cloth.onBeforeCompile; m.scarf.customProgramCacheKey = m.cloth.customProgramCacheKey; m.scarf.color.set(0x8d3a26);
  const A = { float32: Float32Array, uint16: Uint16Array, uint8: Uint8Array, uint32: Uint32Array, int8: Int8Array }; const ar = r => new A[r[2]](buf, r[0], r[1]);
  const geos = J.parts.map(p => { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(ar(p.index), 1)); g.setAttribute('position', new THREE.BufferAttribute(ar(p.POSITION), 3)); g.setAttribute('normal', new THREE.BufferAttribute(ar(p.NORMAL), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(ar(p.UV), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(ar(p.COLOR), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(ar(p.JOINTS), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(ar(p.WEIGHTS), 4, true)); return { name: p.name, g }; });
  return shared = { J, ar, geos, m };
}
export function makeHero(S, tint) {
  const { J, ar, geos, m } = S; const jset = new Set(J.skin.joints);
  const nodes = J.nodes.map((n, i) => { const o = jset.has(i) ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name.replace(/[:]/g, ''); if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; }); J.nodes.forEach((n, i) => n.children?.forEach(k => nodes[i].add(nodes[k])));
  const ib = ar(J.skin.ibm); const skel = new THREE.Skeleton(J.skin.joints.map(q => nodes[q]), J.skin.joints.map((_, z) => new THREE.Matrix4().fromArray(ib, z * 16))); const mats = m; let fit = m.fit;
  if (tint != null) { fit = m.fit.clone(); fit.onBeforeCompile = m.fit.onBeforeCompile; fit.customProgramCacheKey = m.fit.customProgramCacheKey; fit.color.set(tint); }
  const meshes = geos.map(({ name, g }) => { const k = new THREE.SkinnedMesh(g, name === 'fit' ? fit : mats[name]); k.name = name; k.bind(skel, new THREE.Matrix4()); k.castShadow = name !== 'lash' && name !== 'brow'; k.receiveShadow = true; k.frustumCulled = false; nodes[0].add(k); return k; });
  const root = new THREE.Group(); root.add(nodes[0]); const mixer = null; const clips = {}; if (0) for (const A of J.anims) clips[A.name] = new THREE.AnimationClip(A.name, -1, A.ch.map(([n, p, i, o]) => { const N = nodes[n].name; return p === 'rotation' ? new THREE.QuaternionKeyframeTrack(`${N}.quaternion`, ar(i), ar(o)) : new THREE.VectorKeyframeTrack(`${N}.position`, ar(i), ar(o)); }));
  const bone = {}; nodes.forEach(n => bone[n.name.replace('mixamorig', '')] = n); const cloth = new ClothSet(J, skel, bone, m, tint); return { root, inner: nodes[0], mixer, clips, bone, meshes, mat: fit, cloth, h2: true };
}
/* 천 물리: 위쪽 가장자리는 옷에 고정, 나머지는 베를레 적분 + 다리·몸통 캡슐 충돌 */
const a = new V3(), b = new V3(), c = new V3(), d = new V3(), M4 = new THREE.Matrix4();
class ClothSet {
  constructor(J, skel, bone, m, tint) {
    this.skel = skel; this.bone = bone; this.group = new THREE.Group(); this.sheets = []; this.names = J.skin.names; this.first = true; this.acc = 0;
    for (const [k, o] of Object.entries(J.cloth)) { const cols = o.top.length, rows = o.rows, n = cols * rows; const s = { k, cols, rows, n, len: o.len, top: o.top.map(p => new V3(p[0] * 100, p[1] * 100, p[2] * 100)), w: o.w.map(w => { const L = w.map((x, i) => [i, x]).filter(q => q[1] > .02).sort((x, y) => y[1] - x[1]).slice(0, 4); const t = L.reduce((x, q) => x + q[1], 0); return L.map(q => [q[0], q[1] / t]); }), P: new Float32Array(n * 3), O: new Float32Array(n * 3), flare: k === 'coat' ? .30 : .02 };
      s.rx = []; for (let i = 0; i < cols - 1; i++) s.rx.push(s.top[i].distanceTo(s.top[i + 1]) * .01); s.dy = s.len / (rows - 1);
      const g = s.g = new THREE.BufferGeometry(); const uv = new Float32Array(n * 2), ao = new Float32Array(n), I = []; let u = 0; for (let i = 0; i < cols; i++) { for (let r = 0; r < rows; r++) { const q = r * cols + i; uv[q * 2] = u * 9; uv[q * 2 + 1] = r * s.dy * 9; ao[q] = k === 'coat' ? .45 + .55 * Math.min(1, r / 5) : .7 + .3 * r / rows; } u += (s.rx[i] || 0) * 1.1; }
      for (let r = 0; r < rows - 1; r++) for (let i = 0; i < cols - 1; i++) { const q = r * cols + i; I.push(q, q + cols, q + 1, q + 1, q + cols, q + cols + 1); } g.setIndex(I); s.pa = new THREE.BufferAttribute(s.P, 3); s.pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', s.pa); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1));
      let mt = k === 'coat' ? m.cloth : m.scarf; if (k === 'coat' && tint != null) { const base = mt; mt = base.clone(); mt.onBeforeCompile = base.onBeforeCompile; mt.customProgramCacheKey = base.customProgramCacheKey; mt.color.multiply(new THREE.Color(tint)); } s.mesh = new THREE.Mesh(g, mt); s.mesh.frustumCulled = false; s.mesh.castShadow = s.mesh.receiveShadow = true; this.group.add(s.mesh); this.sheets.push(s); }
    this.pin = []; this.caps = [['Hips', 'Spine1', .135, .125], ['LeftUpLeg', 'LeftLeg', .098, .072], ['RightUpLeg', 'RightLeg', .098, .072], ['LeftLeg', 'LeftFoot', .072, .055], ['RightLeg', 'RightFoot', .072, .055], ['Spine1', 'Neck', .15, .13]].map(q => ({ a: bone[q[0]], b: bone[q[1]], ra: q[2], rb: q[3], A: new V3(), B: new V3() })); this.o = new V3(); this.org = new V3();
  }
  pinPos(s, i, out) { out.set(0, 0, 0); for (const [j, w] of s.w[i]) { M4.multiplyMatrices(this.skel.bones[j].matrixWorld, this.skel.boneInverses[j]); a.copy(s.top[i]).applyMatrix4(M4); out.addScaledVector(a, w); } return out; }
  reset() { this.first = true; }
  update(dt, vel, extra = 0) { // 월드 좌표에서 계산. 그룹 원점은 캐릭터 근처(정밀도)
    if (!this.group.visible) return; const H = this.bone.Hips; b.setFromMatrixPosition(H.matrixWorld); if (b.distanceTo(this.org) > 3) this.first = true; const sh = c.copy(b).sub(this.org); this.org.copy(b); this.group.position.copy(b); const ox = b.x, oy = b.y, oz = b.z;
    for (const q of this.caps) { q.A.setFromMatrixPosition(q.a.matrixWorld).sub(this.org); q.B.setFromMatrixPosition(q.b.matrixWorld).sub(this.org); } const W = G.uWind.value, t = G.uTime.value; const n = Math.min(3, Math.max(1, Math.round(dt / .011))), h = Math.min(dt / n, .017); const fx = new V3(0, 0, 1).transformDirection(this.bone.Hips.parent.matrixWorld);
    for (const s of this.sheets) {
      const { P, O, cols, rows, dy } = s; const pins = s.pins ||= new Float32Array(cols * 3); for (let i = 0; i < cols; i++) { this.pinPos(s, i, d); pins[i * 3] = d.x - ox; pins[i * 3 + 1] = d.y - oy; pins[i * 3 + 2] = d.z - oz; }
      let mx = 0, mz = 0; for (let i = 0; i < cols; i++) { mx += pins[i * 3] / cols; mz += pins[i * 3 + 2] / cols; } if (this.first) { for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { const q = (r * cols + i) * 3; const dx = pins[i * 3] - mx, dz = pins[i * 3 + 2] - mz, l = Math.hypot(dx, dz) || 1; P[q] = O[q] = pins[i * 3] + dx / l * r * dy * s.flare; P[q + 1] = O[q + 1] = pins[i * 3 + 1] - r * dy; P[q + 2] = O[q + 2] = pins[i * 3 + 2] + dz / l * r * dy * s.flare; } } else for (let q = cols * 3; q < P.length; q += 3) { P[q] -= sh.x; P[q + 1] -= sh.y; P[q + 2] -= sh.z; O[q] -= sh.x; O[q + 1] -= sh.y; O[q + 2] -= sh.z; }
      for (let k = 0; k < n; k++) {
        for (let r = 1; r < rows; r++) for (let i = 0; i < cols; i++) { const q = (r * cols + i) * 3; const g = Math.sin(t * 3.1 + (P[q] + ox) * 5 + r * .5) * Math.sin(t * 1.7 + i * .45), gust = .55 + .75 * g; const vx = (P[q] - O[q]) * .982, vy = (P[q + 1] - O[q + 1]) * .982, vz = (P[q + 2] - O[q + 2]) * .982; O[q] = P[q]; O[q + 1] = P[q + 1]; O[q + 2] = P[q + 2]; const wx = (W.x * W.z * 5.2 * gust - vel.x * .95), wy = -vel.y * .8, wz = (W.y * W.z * 5.2 * gust - vel.z * .95); const k2 = s.k === 'coat' ? 1.55 : 2.6; const dx = P[q] - mx, dz = P[q + 2] - mz, l = Math.hypot(dx, dz) || 1, fl = s.k === 'coat' ? 1.5 : 0; P[q] += vx + (wx * k2 + dx / l * fl) * h * h; P[q + 1] += vy + (-9.8 + wy * k2 + g * extra) * h * h; P[q + 2] += vz + (wz * k2 + dz / l * fl) * h * h; }
        for (let it = 0; it < 4; it++) {
          for (let i = 0; i < cols; i++) { P[i * 3] = pins[i * 3]; P[i * 3 + 1] = pins[i * 3 + 1]; P[i * 3 + 2] = pins[i * 3 + 2]; }
          const lk = (p, q, L, k) => { const x = P[q] - P[p], y = P[q + 1] - P[p + 1], z = P[q + 2] - P[p + 2], D = Math.sqrt(x * x + y * y + z * z) || 1e-6; const f = (D - L) / D * k; const top = p < cols * 3; const f1 = top ? 0 : f * .5, f2 = top ? f : f * .5; P[p] += x * f1; P[p + 1] += y * f1; P[p + 2] += z * f1; P[q] -= x * f2; P[q + 1] -= y * f2; P[q + 2] -= z * f2; };
          for (let r = 0; r < rows - 1; r++) for (let i = 0; i < cols; i++) lk((r * cols + i) * 3, ((r + 1) * cols + i) * 3, dy, 1); for (let r = 1; r < rows; r++) for (let i = 0; i < cols - 1; i++) lk((r * cols + i) * 3, (r * cols + i + 1) * 3, s.rx[i] * (1 + s.flare * r / rows * 1.6), .8); for (let r = 0; r < rows - 2; r += 1) for (let i = 0; i < cols; i++) lk((r * cols + i) * 3, ((r + 2) * cols + i) * 3, dy * 2, .12);
          for (const C of this.caps) { const A = C.A, B = C.B; const ex = B.x - A.x, ey = B.y - A.y, ez = B.z - A.z, L = ex * ex + ey * ey + ez * ez; for (let q = cols * 3; q < P.length; q += 3) { let u = ((P[q] - A.x) * ex + (P[q + 1] - A.y) * ey + (P[q + 2] - A.z) * ez) / L; u = u < 0 ? 0 : u > 1 ? 1 : u; const x = P[q] - A.x - ex * u, y = P[q + 1] - A.y - ey * u, z = P[q + 2] - A.z - ez * u; const R = C.ra + (C.rb - C.ra) * u, D = x * x + y * y + z * z; if (D < R * R && D > 1e-9) { const l = Math.sqrt(D), f = (R - l) / l; P[q] += x * f; P[q + 1] += y * f; P[q + 2] += z * f; O[q] += (P[q] - O[q]) * .25; O[q + 2] += (P[q + 2] - O[q + 2]) * .25; } } }
        }
      }
      s.pa.needsUpdate = true; s.g.computeVertexNormals();
    } this.first = false;
  }
  dispose() { this.sheets.forEach(s => s.g.dispose()); this.group.removeFromParent(); }
}
