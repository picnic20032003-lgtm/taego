// 공룡 메시 로더: 양자화된 .bin → SkinnedMesh(LOD 포함)
import * as THREE from 'three';
import { loadBin } from './util.js';

const texLoader = new THREE.TextureLoader();
export function loadTex(url, srgb, aniso = 8) {
  return new Promise((ok, no) => texLoader.load(url, t => {
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    ok(t);
  }, undefined, no));
}

export async function loadDinoAsset(base, name) {
  const [meta, buf, map, normalMap] = await Promise.all([
    fetch(`${base}/${name}.json`).then(r => r.json()),
    loadBin(`${base}/${name}.bin.json`),
    loadTex(`${base}/${name}_c.jpg`, true), loadTex(`${base}/${name}_n.jpg`, false),
  ]);
  const n = meta.nv; let o = 0;
  const take = (T, c) => { const a = new T(buf, o, c); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const qp = take(Uint16Array, n * 4), qn = take(Int8Array, n * 4), qu = take(Uint16Array, n * 2), qa = take(Uint8Array, n * 4), qj = take(Uint8Array, n * 4), qw = take(Uint8Array, n * 4);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = qp[i * 4 + k] / 65535 * meta.size[k] + meta.min[k];
  const attrs = {
    position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(qn, 4, true), uv: new THREE.BufferAttribute(qu, 2, true),
    aMat: new THREE.BufferAttribute(qa, 4, true), skinIndex: new THREE.BufferAttribute(qj, 4), skinWeight: new THREE.BufferAttribute(qw, 4, true),
  };
  const geos = meta.lods.map(c => {
    const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, attrs[k]);
    g.setIndex(new THREE.BufferAttribute(take(meta.i32 ? Uint32Array : Uint16Array, c), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(meta.min[0] + meta.size[0] / 2, meta.min[1] + meta.size[1] / 2, meta.min[2] + meta.size[2] / 2), Math.hypot(...meta.size) * .6);
    return g;
  });
  return { name, meta, geos, map, normalMap, info: meta.info };
}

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
let strandTex = null; export const furU = { uFurN: { value: 12 } };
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
  const m = new THREE.MeshStandardMaterial({ map: asset.map, roughness: .86, metalness: 0, envMapIntensity: .8, alphaToCoverage: true }); m.color.copy(base.color); const img = asset.map.image, ar = img.width / img.height;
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
  const g0 = asset.geos[1] || asset.geos[0]; let g = asset.furGeo; if (!g) { g = asset.furGeo = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'uv', 'aMat', 'skinIndex', 'skinWeight']) g.setAttribute(k, g0.attributes[k]); g.boundingSphere = g0.boundingSphere; g.instanceCount = furU.uFurN.value; }
  const m = new THREE.SkinnedMesh(g, mat); m.bind(D.skel, new THREE.Matrix4()); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; m.renderOrder = 2; D.root.add(m); D.fur = m; return m;
}

export function buildDino(asset, mat) {
  const bones = [], byName = {};
  for (const b of asset.meta.bones) {
    const bo = new THREE.Bone(); bo.name = b.name; bones.push(bo); byName[b.name] = bo; bo.userData.bind = new THREE.Vector3(...b.pos);
    if (b.parent) { const p = byName[b.parent]; p.add(bo); bo.position.copy(bo.userData.bind).sub(p.userData.bind); } else bo.position.copy(bo.userData.bind);
    bo.userData.rest = bo.position.clone();
  }
  const root = new THREE.Group(); root.add(bones[0]); root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  const meshes = asset.geos.map((g, i) => {
    const m = new THREE.SkinnedMesh(g, mat); m.bind(skel, new THREE.Matrix4()); m.castShadow = true; m.receiveShadow = true; m.visible = i === 0; m.frustumCulled = false; root.add(m); return m;
  });
  return { root, bones, byName, skel, meshes, mat };
}
