// 자산 받기: 압축 묶음(meshoptimizer, MIT) · webp 그림 · 내려받은 양 집계
import * as THREE from 'three';
import { MeshoptDecoder as D } from 'meshopt';
const V = globalThis.__ASSETS || {}; export const HAS = 'DecompressionStream' in globalThis;
export const net = { got: 0, need: 0, list: [] };
export const url = p => 'a/' + p + (V[p] ? '?v=' + V[p] : '');
const UA = navigator.userAgent, saf = /^((?!chrome|android|crios|fxios).)*safari/i.test(UA) ? +(UA.match(/Version\/(\d+)/) || [0, 17])[1] : 0;
const IB = 'createImageBitmap' in globalThis && !(saf && saf < 17); let wk = false; export function workers() { if (wk) return; wk = true; try { D.useWorkers(Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2))); } catch { } }
/* 끊긴 연결은 두 번까지 다시 */
export async function get(p, pri) { for (let i = 0; ; i++) try { const r = await fetch(url(p), pri ? { priority: pri } : undefined); if (!r.ok) throw new Error(`${p} ${r.status}`); const b = await r.arrayBuffer(); net.got += b.byteLength; return b; } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** i)); } }
export async function gunzip(b) { if (HAS) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const { gunzipSync } = await import('fflate'); const u = gunzipSync(new Uint8Array(b)); return u.byteOffset || u.byteLength !== u.buffer.byteLength ? u.slice().buffer : u.buffer; }
export const bin = async (p, pri) => gunzip(await get(p, pri));
export const json = async p => JSON.parse(new TextDecoder().decode(await bin(p)));
const T = { Float32: Float32Array, Uint16: Uint16Array, Int16: Int16Array, Uint8: Uint8Array, Int8: Int8Array, Uint32: Uint32Array };
/* 묶음 풀기 → { h: 머리, m: { 이름: { v, a: { 속성: {a, s} }, i: [인덱스…] } }, raw } */
export async function pack(p, pri) {
  const b = await bin(p, pri), hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o0 = 4 + hl, sl = (o, l) => new Uint8Array(b, o0 + o, l); await D.ready; const dec = (n, s, src, m) => D.decodeGltfBufferAsync ? D.decodeGltfBufferAsync(n, s, src, m) : Promise.resolve().then(() => { const u = new Uint8Array(n * s); D.decodeGltfBuffer(u, n, s, src, m); return u; });
  const m = {}; await Promise.all((h.m || []).map(async q => { const a = {}; const [ix] = await Promise.all([dec(q.ix[1], q.ix[0], sl(q.ix[2], q.ix[3]), 'TRIANGLES'), ...q.at.map(async ([k, t, c, st, o, l]) => { const u = await dec(q.v, st, sl(o, l), 'ATTRIBUTES'), X = T[t]; a[k] = { a: new X(u.buffer, u.byteOffset, u.byteLength / X.BYTES_PER_ELEMENT), s: st / X.BYTES_PER_ELEMENT }; })]); const I = new (q.ix[0] === 2 ? Uint16Array : Uint32Array)(ix.buffer, ix.byteOffset, q.ix[1]); let k = 0; m[q.n] = { ...q, a, i: q.g.map(n => I.subarray(k, k += n)) }; }));
  const raw = (k, X, n) => { const [t, o, l] = k; return new (X || T[t])(b.slice(o0 + o, o0 + o + l)); }; return { h, m, raw, sl, D };
}
/* 양자화 좌표 → 실수 3성분 */
export function pos3(q, mn, sz) { const n = q.a.length / q.s, o = new Float32Array(n * 3), A = q.a, s = q.s, kx = sz[0] / 65535, ky = sz[1] / 65535, kz = sz[2] / 65535; for (let i = 0, j = 0, k = 0; i < n; i++, j += s, k += 3) { o[k] = A[j] * kx + mn[0]; o[k + 1] = A[j + 1] * ky + mn[1]; o[k + 2] = A[j + 2] * kz + mn[2]; } return o; }
export function uv2(q, u0, us) { const n = q.a.length / q.s, o = new Float32Array(n * 2), A = q.a, s = q.s; for (let i = 0; i < n; i++) { o[i * 2] = A[i * s] / 65535 * us[0] + u0[0]; o[i * 2 + 1] = A[i * s + 1] / 65535 * us[1] + u0[1]; } return o; }
/* 그림: 다른 스레드에서 풀어 화면이 멈추지 않게 */
export async function image(p, flip, pri, pre) {
  const bl = new Blob([await get(p, pri)], { type: p.endsWith('.webp') ? 'image/webp' : 'image/png' }); if (IB) return createImageBitmap(bl, { premultiplyAlpha: pre ? 'premultiply' : 'none', colorSpaceConversion: 'none', ...(flip ? { imageOrientation: 'flipY' } : {}) });
  const i = new Image(), u = URL.createObjectURL(bl); await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error(p)); i.src = u; }); try { await i.decode(); } catch { } i._f = flip; URL.revokeObjectURL(u); return i;
}
/* 올린 뒤에는 CPU 쪽 원본을 버린다(휴대폰 메모리) */
export function drop(t) { t.onUpdate = () => { const i = t.source.data; if (i?.close) { t.source.data = { width: i.width, height: i.height }; i.close(); } t.onUpdate = null; }; return t; }
export async function tex(p, srgb, o = {}) { const { flipY = true, pri, pre, ...r } = o; const im = await image(p, flipY, pri, pre); const t = new THREE.Texture(im); t.flipY = im instanceof Image ? flipY : false; t.premultiplyAlpha = !!pre && im instanceof Image; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; Object.assign(t, r); t.needsUpdate = true; return drop(t); }
/* 같은 텍스처의 그림만 더 큰 것으로 교체 */
export async function upgrade(t, p, o = {}) { const im = await image(p, o.flipY ?? false); t.dispose(); t.source = new THREE.Source(im); t.needsUpdate = true; drop(t); return t; }
export const idle = (ms = 0) => new Promise(r => ms ? setTimeout(r, ms) : globalThis.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 16));
