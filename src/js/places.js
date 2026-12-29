// 섬의 비밀 장소들: 좌표표, 해저 지형, 공중 발판(하늘섬·전망탑·난파선)
import { ss, clamp } from './util.js';
export const SEA = {
  coral: { x: 330, z: 905, r: 105 }, kelp: { x: 640, z: 800, r: 95 }, city: { x: -135, z: 912, r: 98 }, abyss: { x: 868, z: 872, r: 128 }, wreck: { x: 448, z: 752, r: 40, yaw: 2.35 }, vents: { x: -640, z: 880, r: 90 }, west: { x: -930, z: -60, r: 110 }, north: { x: 160, z: -960, r: 90 }
};
export const ISLES = [ // 하늘섬: 중심, 윗면 높이, 반지름
  { x: 118, z: -30, y: 205, r: 46, k: 'main', s: 11 }, { x: 206, z: 26, y: 181, r: 22, k: 'low', s: 23 }, { x: 40, z: -112, y: 232, r: 27, k: 'high', s: 37 }, { x: 188, z: -122, y: 219, r: 18, k: 'nest', s: 51 }, { x: 26, z: 40, y: 172, r: 15, k: 'step', s: 67 }, { x: -46, z: -40, y: 262, r: 20, k: 'top', s: 83 }];
export const TOWERS = [{ n: '해안 전망탑', x: 108, z: 628 }, { n: '초원 전망탑', x: 664, z: 128 }, { n: '빛의 숲 전망탑', x: -262, z: 176 }, { n: '밀림 전망탑', x: -372, z: 636 }, { n: '설산 전망탑', x: -96, z: -520 }, { n: '화산 전망탑', x: 662, z: -300 }, { n: '서쪽 끝 전망탑', x: -742, z: -210 }];
// 부드러운 값 잡음
const hs = (a, b) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vn(x, z) { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hs(i, j), b = hs(i + 1, j), c = hs(i, j + 1), d = hs(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const fbm = (x, z) => vn(x, z) * .55 + vn(x * 2.13 + 7, z * 2.13 + 3) * .28 + vn(x * 4.3 + 1, z * 4.3 + 9) * .17;
const S5 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/* 밋밋한 모래 바닥(-20m)을 산호 언덕·골짜기·심해 구덩이로 바꾼다 */
export function carveSea(H, N, HALF) {
  const L = Object.values(SEA);
  for (let j = 0; j < N; j++) for (let i = 0, o = j * N; i < N; i++, o++) {
    const h0 = H[o]; if (h0 > -7) continue; const x = i - HALF, z = j - HALF; const k = S5(-7, -16, h0); let h = h0; const n1 = fbm(x / 120, z / 120), n2 = fbm(x / 26 + 40, z / 26); h += ((n1 - .5) * 17 + (n2 - .5) * 4.2) * k;
    { const rd = 1 - Math.abs(fbm(x / 70 + 9, z / 70 + 4) * 2 - 1); h += S5(.80, .97, rd) * 6.5 * k; } // 바위 능선
    let a = SEA.coral, d = Math.hypot(x - a.x, z - a.z); if (d < a.r) { const w = S5(a.r, a.r * .55, d) * k; const m = fbm(x / 19 + 3, z / 19 + 8); h += (-15.5 + S5(.38, .72, m) * 9.5 + (n2 - .5) * 3 - h) * w; }
    a = SEA.kelp; d = Math.hypot(x - a.x, z - a.z); if (d < a.r) { const w = S5(a.r, a.r * .6, d) * k; h += (-19.5 + (n2 - .5) * 5 - h) * w; }
    a = SEA.city; d = Math.hypot(x - a.x, z - a.z); if (d < a.r + 26) { const w = S5(a.r + 26, a.r * .72, d) * k; const st = d < 34 ? 2.2 : d < 40 ? 2.2 * S5(40, 34, d) : 0; h += (-31 + st + (n2 - .5) * 1.1 - h) * w; }
    a = SEA.abyss; d = Math.hypot(x - a.x, z - a.z) + (n1 - .5) * 46 + (n2 - .5) * 13; if (d < a.r) { const w = S5(a.r, a.r * .42, d); const st = Math.floor(w * 4.2) / 4.2 * .45 + w * .55; h -= st * (58 + (n2 - .5) * 9) * k; }
    a = SEA.vents; d = Math.hypot(x - a.x, z - a.z); if (d < a.r) { const w = S5(a.r, a.r * .4, d) * k; h += (-26 + S5(.6, .8, n2) * 9 - h) * w; }
    a = SEA.wreck; d = Math.hypot(x - a.x, z - a.z); if (d < a.r) { const w = S5(a.r, a.r * .5, d) * k; h += (-7.6 + (n2 - .5) * 1.6 - h) * w; }
    H[o] = h;
  }
}
/* 공중 발판: 하늘섬·탑·갑판. y가 발판보다 살짝이라도 위면 그 높이를 돌려준다 */
export class Decks {
  constructor() { this.L = []; }
  add(d) { this.L.push(d); return d; } // {x,z,r,f(x,z)->높이|null, step}
  at(x, z, y) { let b = -1e9; for (const d of this.L) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz > d.r * d.r) continue; const h = d.f(x, z, y); if (h !== null && h > b && y > h - (d.step || .9)) b = h; } return b; }
  /* 머리 위 천장(탑 바닥 밑면) */
  hit(x, z, y0, y1) { for (const d of this.L) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz > d.r * d.r) continue; const h = d.f(x, z, y0); if (h !== null && y0 > h && y1 <= h) return h; } return null; }
}
/* 하늘섬 윗면 높이 */
export function isleTop(s, x, z) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx); const R = s.r * (.84 + .28 * vn(Math.cos(a) * 1.6 + s.s, Math.sin(a) * 1.6 + s.s * 2)); if (d > R) return null; const e = d / R; return s.y + (fbm(x / 17 + s.s, z / 17) - .5) * 5.5 * (1 - e * e) + (s.k === 'main' || s.k === 'top' ? S5(.42, .0, e) * 3 : 0) - S5(.86, 1, e) * 1.6; }
export function isleR(s, a) { return s.r * (.84 + .28 * vn(Math.cos(a) * 1.6 + s.s, Math.sin(a) * 1.6 + s.s * 2)); }
