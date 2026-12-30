// 공룡 메시 로더: 양자화된 .bin → SkinnedMesh(LOD 포함)
import * as THREE from 'three';
import { pack, pos3, tex, upgrade } from './pack.js';
import { PHONE } from './gfx.js';

/* 먼저 가벼운 모형(중간 LOD부터)과 작은 그림, 가까이 오면 hdDino로 세밀하게 */
const geoOf = (q, meta) => { const A = q.a, at = { position: new THREE.BufferAttribute(pos3(A.p, meta.min, meta.size), 3), normal: new THREE.BufferAttribute(A.n.a, 4, true), uv: new THREE.BufferAttribute(A.u.a, 2, true), aMat: new THREE.BufferAttribute(A.m.a, 4, true), skinIndex: new THREE.BufferAttribute(A.j.a, 4), skinWeight: new THREE.BufferAttribute(A.w.a, 4, true) }; const sph = new THREE.Sphere(new THREE.Vector3(meta.min[0] + meta.size[0] / 2, meta.min[1] + meta.size[1] / 2, meta.min[2] + meta.size[2] / 2), Math.hypot(...meta.size) * .6); return q.i.map(I => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = sph; return g; }); };
/* 단계별 인덱스를 이어 붙인 한 모형. 그릴 범위만 바꿔 단계를 고른다 */
function joinLod(gs) { const L = gs.map(g => g.index.array), n = L.reduce((a, l) => a + l.length, 0), I = new L[0].constructor(n), r = []; let o = 0; for (const l of L) { I.set(l, o); r.push([o, l.length]); o += l.length; } const g = new THREE.BufferGeometry(); for (const k in gs[0].attributes) g.setAttribute(k, gs[0].attributes[k]); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = gs[0].boundingSphere; g.userData.r = r; return g; }
export async function loadDinoAsset(name) {
  const [K, map, normalMap] = await Promise.all([pack(`d/${name}.bin`), tex(`d/${name}_c.webp`, true, { flipY: false }), tex(`d/${name}_n.webp`, false, { flipY: false })]); const g = geoOf(K.m.l, K.h); return { name, meta: K.h, geos: [g[0], ...g], all: joinLod(g), map, normalMap, info: K.h.info, ar: map.image.width / map.image.height };
}
export async function hdDino(as, wait, apply) { if (as.hd) return; as.hd = 1; try { if (!PHONE) { const K = await pack(`d/${as.name}.hd.bin`); await wait(); const g = geoOf(K.m.h, as.meta)[0]; as.geos[0] = g; apply(g); await wait(); } await upgrade(as.map, `d/${as.name}_c.hd.webp`); await wait(); await upgrade(as.normalMap, `d/${as.name}_n.hd.webp`); as.hd = 2; } catch (e) { as.hd = 0; throw e; } }

/* 뼈대 있는 모형 전용 그림자 재질: 일반 물체와 섞어 쓰면 매번 셰이더를 다시 고르느라 느려진다 */
export const skinDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); skinDepth.customProgramCacheKey = () => 'skinD';
export const dinoShared = { uWetD: { value: 0 }, uTimeD: { value: 0 } };
export function dinoMaterial(asset, tint) {
  const m = new THREE.MeshStandardMaterial({ map: asset.map, normalMap: asset.normalMap, roughness: 1, metalness: 0, envMapIntensity: 1 });
  m.normalScale.set(1.15, 1.15);
  if (tint) m.color.set(tint);
  const u = { uFlash: { value: 0 }, uGlowC: { value: new THREE.Color(0, 0, 0) } }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, dinoShared);
    s.vertexShader = 'attribute vec4 aMat; varying vec2 vMat; varying vec3 vBind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=aMat.xy; vBind=position;');
    s.fragmentShader = 'varying vec2 vMat; varying vec3 vBind; uniform float uWetD,uFlash; uniform vec3 uGlowC;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float lumA = dot(diffuseColor.rgb, vec3(.3,.6,.1));`)
      .replace('#include <roughnessmap_fragment>', `
        float skinR = mix(.62, .86, smoothstep(.0,.35,lumA));
        float roughnessFactor = vMat.y > .95 ? skinR : vMat.y;
        roughnessFactor = mix(roughnessFactor, roughnessFactor*.45, uWetD); diffuseColor.rgb *= mix(1., .72, uWetD);`)
      .replace('#include <aomap_fragment>', `
        float ambientOcclusion = mix(1., vMat.x, .85);
        reflectedLight.indirectDiffuse *= ambientOcclusion; reflectedLight.indirectSpecular *= ambientOcclusion*ambientOcclusion;
#include <aomap_fragment>`)
      .replace('#include <emissivemap_fragment>', `
        if (vMat.y < .1) {}
        totalEmissiveRadiance += vec3(.9,.12,.05)*uFlash; if(uGlowC.r>0.){ float gn=texture2D(uNoise,vBind.zy*.33+vBind.x*.11).r; float gl=smoothstep(.90,.985,1.-abs(gn-.5)*2.); totalEmissiveRadiance += uGlowC*gl*(.55+.45*sin(uTime*2.+vBind.z)); }`);
  };
  m.customProgramCacheKey = () => 'dino1';
  return m;
}

/* 털·깃털: 셸(겹) 렌더링. aMat.z = 부위별 털 길이 */
let strandTex = null; export const furU = { uFurN: { value: PHONE ? 6 : 12 } };
function strands() {
  if (strandTex) return strandTex; const N = 256, C = 64, D = new Uint8Array(N * N * 4), P = []; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < C * C; i++) P.push([R(), R(), .35 + .65 * R(), R()]); const c = N / C;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let b = 9, q = null; const cx = x / c | 0, cy = y / c | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((cy + j + C) % C) * C + (cx + i + C) % C, p = P[k]; const d = Math.hypot(cx + i + .15 + p[0] * .7 - (x + .5) / c, cy + j + .15 + p[1] * .7 - (y + .5) / c); if (d < b) { b = d; q = p; } } const o = (y * N + x) * 4; D[o] = 255 * q[2] * Math.max(0, 1 - Math.pow(b / .78, 2)); D[o + 1] = 255 * q[3]; D[o + 2] = 0; D[o + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return strandTex = t;
}
export function uvScale(asset) { // UV 1칸이 몇 m인지
  if (asset.uvm) return asset.uvm; const g = asset.geos[1] || asset.geos[0], P = g.attributes.position, U = g.attributes.uv, I = g.index.array; let A = 0, B = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); A += b.cross(c).length(); const u0 = U.getX(I[i]), v0 = U.getY(I[i]); B += Math.abs((U.getX(I[i + 1]) - u0) * (U.getY(I[i + 2]) - v0) - (U.getX(I[i + 2]) - u0) * (U.getY(I[i + 1]) - v0)); }
  return asset.uvm = Math.sqrt(A / Math.max(B, 1e-6));
}
export function furMaterial(asset, base, len, den = 1) {
  const m = new THREE.MeshStandardMaterial({ map: asset.map, roughness: .86, metalness: 0, envMapIntensity: .8, alphaToCoverage: true }); m.color.copy(base.color); const ar = asset.ar;
  const u = { tStr: { value: strands() }, uFur: { value: new THREE.Vector4(len, uvScale(asset) / den, ar, 0) }, uFurV: { value: new THREE.Vector3() }, ...furU, uFlash: base.userData.u.uFlash }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, dinoShared);
    s.vertexShader = 'attribute vec4 aMat; uniform vec4 uFur; uniform vec3 uFurV; uniform float uFurN; varying vec4 vFu;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float sh=(float(gl_InstanceID)+.6)/uFurN; float fl=aMat.z*uFur.x; vec3 nn=normalize(normal); vec3 cd=vec3(0.,-.34,-1.)-uFurV*sh; cd-=nn*dot(cd,nn); cd/=max(length(cd),.05);
        float gust=sin(uTime*2.6+position.z*4.+position.y*3.)*.10*uWind.z; transformed+=nn*fl*sh*(.62-.2*sh)+cd*fl*sh*sh*(.95+gust)+vec3(gust*.4,0.,0.)*fl*sh; vFu=vec4(sh,aMat.z,aMat.x,0.); }`);
    s.fragmentShader = 'uniform sampler2D tStr; uniform vec4 uFur; uniform float uWetD,uFlash,uFurN; varying vec4 vFu;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        if(vFu.y<.05)discard; vec2 su=vMapUv*vec2(1.,1./uFur.z)*uFur.y; vec4 st=texture2D(tStr,su); float big=texture2D(uNoise,su*.11).b; float h=st.r*(.72+.5*big); float th=vFu.x*(.62+.25*vFu.x); float fw=max(fwidth(h),.02); float al=smoothstep(th-fw,th+fw,h); if(vFu.x<.09)al=1.; if(al<.06)discard; diffuseColor.a=al;
        diffuseColor.rgb*=mix(.30,1.28,pow(vFu.x,.72))*(.80+.42*st.g)*mix(1.,.62,uWetD);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,.5,uWetD);')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse*=mix(.35,1.,vFu.x)*mix(.3,1.,vFu.z); reflectedLight.indirectSpecular*=vFu.x*.35; reflectedLight.directSpecular*=.45*vFu.x;
        { float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*rim*.055*vFu.x*gShadow; }
#include <aomap_fragment>`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.9,.12,.05)*uFlash;');
  };
  m.customProgramCacheKey = () => 'fur1'; return m;
}
export function addFur(D, asset, mat) {
  const g0 = asset.geos[PHONE ? 2 : 1] || asset.geos[0]; let g = asset.furGeo; if (!g) { g = asset.furGeo = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'uv', 'aMat', 'skinIndex', 'skinWeight']) g.setAttribute(k, g0.attributes[k]); g.boundingSphere = g0.boundingSphere; g.instanceCount = furU.uFurN.value; }
  const m = new THREE.SkinnedMesh(g, mat); m.bind(D.skel, new THREE.Matrix4()); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; m.renderOrder = 2; D.root.add(m); D.fur = m; return m;
}

/* 자세가 바뀐 프레임에만 뼈 행렬을 다시 계산한다(공룡 300마리 × 뼈 30개) */
const UMW = THREE.Object3D.prototype.updateMatrixWorld, rest = (root, skel) => { root.updateMatrixWorld = function (f) { if (f) return UMW.call(this, true); if (!skel.dirty || !this.visible) return; const e = this.matrixWorld.elements, p = this.position; /* 움직임 계산이 끝날 때 이미 맞춰 두었으면 건너뛴다 */ if (e[12] !== p.x || e[13] !== p.y || e[14] !== p.z) UMW.call(this, true); }; };
export function buildDino(asset, mat, lod) {
  const bones = [], byName = {};
  for (const b of asset.meta.bones) {
    const bo = new THREE.Bone(); bo.name = b.name; bones.push(bo); byName[b.name] = bo; bo.userData.bind = new THREE.Vector3(...b.pos);
    if (b.parent) { const p = byName[b.parent]; p.add(bo); bo.position.copy(bo.userData.bind).sub(p.userData.bind); } else bo.position.copy(bo.userData.bind);
    bo.userData.rest = bo.position.clone();
  }
  const root = new THREE.Group(); root.add(bones[0]); root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones); skel.dirty = true; skel.update = function () { if (!this.dirty) return; this.dirty = false; THREE.Skeleton.prototype.update.call(this); }; if (lod) rest(root, skel);
  if (lod && asset.all) { // [세밀(HD), 단계별]
    const mk = g => { const m = new THREE.SkinnedMesh(g, mat); m.bind(skel, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; m.customDepthMaterial = skinDepth; root.add(m); return m; }, a = mk(asset.geos[0]), b = mk(asset.all); b.userData.l = 0; const set = l => (r, o, c, g) => { const q = b.geometry.userData.r[l()]; b.geometry.setDrawRange(q[0], q[1]); };
    b.onBeforeRender = set(() => b.userData.l); const sh = set(() => Math.min(2, Math.max(b.userData.l + 1, PHONE ? 2 : 1))); b.onBeforeShadow = (r, o, c, sc) => { if (PHONE && sc.right > 50) b.geometry.setDrawRange(0, 0); else sh(); }; return { root, bones, byName, skel, meshes: [a, b], mat };
  }
  const meshes = asset.geos.map((g, i) => {
    const m = new THREE.SkinnedMesh(g, mat); m.bind(skel, new THREE.Matrix4()); m.castShadow = true; m.receiveShadow = true; m.visible = i === 0; m.frustumCulled = false; m.customDepthMaterial = skinDepth; root.add(m); return m;
  });
  return { root, bones, byName, skel, meshes, mat };
}
