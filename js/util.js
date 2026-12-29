import * as THREE from 'three';
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ss = THREE.MathUtils.smoothstep;
export const angd = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function mergeGeometries(gs) { // 공통 속성만 병합
  gs = gs.map(g => g.index ? g : (() => { const c = g.clone(); c.setIndex([...Array(g.attributes.position.count).keys()]); return c; })()); const keys = Object.keys(gs[0].attributes).filter(k => gs.every(g => g.attributes[k])); const out = new THREE.BufferGeometry(); let I = [], o = 0; for (const g of gs) { for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; }
  for (const k of keys) { const s = gs[0].attributes[k].itemSize; const a = new Float32Array(o * s); let p = 0; for (const g of gs) { const q = g.attributes[k]; for (let i = 0; i < q.count; i++) for (let c = 0; c < s; c++) a[p++] = q.getComponent(i, c); } out.setAttribute(k, new THREE.BufferAttribute(a, s)); } out.setIndex(I); return out;
}
/* 이진 자산: ["gzip+base64"] JSON → ArrayBuffer (공개 링크에서도 열리도록 텍스트로 싣는다) */
export async function loadBin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const [s] = await r.json(); let u; if (Uint8Array.fromBase64) u = Uint8Array.fromBase64(s); else { const b = atob(s); u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); }
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
