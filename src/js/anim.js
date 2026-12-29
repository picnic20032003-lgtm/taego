// 사람 동작 재생기: 이동 동작 섞기 + 전신/상체 동작 덧씌우기 (동작: Quaternius Universal Animation Library, CC0)
import { clamp } from './util.js';
import { pack } from './pack.js';
let data = null;
export async function loadHeroAnim() { if (data) return data; const { h: { J }, sl, D } = await pack('anim.bin'); const C = {}, n = J.bones.length; for (const c of J.clips) { const u = new Uint8Array(c.f * n * 8); D.decodeVertexBuffer(u, c.f * n, 8, sl(...c.qe)); C[c.n] = { ...c, Q: new Int16Array(u.buffer), P: new Float32Array(sl(...c.pe).slice().buffer) }; } return data = { bones: J.bones, C }; }
const UP = { Spine: .35, Spine1: .75, Spine2: 1, Neck: 1, Head: 1 }; const LOCO = { Walk: 1, Run: 1, Sprint: 1, CrouchWalk: 1, Climb: 1 };
export class HeroAnim {
  constructor(D, bone) { this.C = D.C; this.b = D.bones.map(k => bone[k]); const n = this.n = D.bones.length; this.up = Float32Array.from(D.bones, k => /Leg|Foot|Toe|Hips/.test(k) ? 0 : UP[k] ?? 1); this.w = { Idle: 1 }; this.t = {}; this.ph = 0; this.acts = []; this.A = new Float32Array(n * 4); this.T = new Float32Array(n * 4); this.hp = [0, 0, 0]; this.tp = [0, 0, 0]; }
  samp(c, t, out, pos) { const n4 = this.n * 4, x = c.loop ? (((t / c.d) % 1) + 1) % 1 * (c.f - 1) : clamp(t / c.d, 0, 1) * (c.f - 1); const i = Math.min(c.f - 1, Math.floor(x)), j = Math.min(c.f - 1, i + 1), k = x - i, Q = c.Q, a = i * n4, b = j * n4, s = 1 / 32767; for (let q = 0; q < n4; q++) out[q] = (Q[a + q] + (Q[b + q] - Q[a + q]) * k) * s; const P = c.P; for (let q = 0; q < 3; q++) pos[q] = P[i * 3 + q] + (P[j * 3 + q] - P[i * 3 + q]) * k; }
  /* o: rate, fade, out, up(상체만), from, to, hold */
  play(name, o = {}) { const c = this.C[name]; if (!c) return null; for (const a of this.acts) if (!!a.up === !!o.up || !o.up) a.end = true; const a = { name, c, t: o.from || 0, to: o.to ?? c.d, rate: o.rate || 1, fade: o.fade ?? .09, out: o.out ?? .2, up: o.up, hold: o.hold, loop: o.loop, w: 0 }; this.acts.push(a); return a; }
  stop(name) { for (const a of this.acts) if (!name || a.name === name) a.end = true; }
  is(name) { return this.acts.some(a => a.name === name && !a.end); }
  /* want: {동작: 비중}, cyc: 이번 프레임 걸음 위상 증가량 */
  update(dt, want, cyc, rate = 9) {
    const W = this.w, n = this.n; for (const k in want) W[k] ??= 0; let sum = 0; const kk = 1 - Math.exp(-rate * dt); for (const k in W) { W[k] += ((want[k] || 0) - W[k]) * kk; if (W[k] < .002 && !want[k]) { delete W[k]; continue; } sum += W[k]; } this.ph = (((this.ph + cyc) % 1) + 1) % 1; const A = this.A.fill(0), T = this.T; let hx = 0, hy = 0, hz = 0, first = true;
    for (const k in W) { const c = this.C[k]; if (!c) continue; const w = W[k] / sum; const t = LOCO[k] ? this.ph * c.d : this.t[k] = ((this.t[k] || 0) + dt) % (c.d * 64); this.samp(c, t, T, this.tp); hx += this.tp[0] * w; hy += this.tp[1] * w; hz += this.tp[2] * w; for (let i = 0; i < n * 4; i += 4) { const s = !first && A[i] * T[i] + A[i + 1] * T[i + 1] + A[i + 2] * T[i + 2] + A[i + 3] * T[i + 3] < 0 ? -w : w; A[i] += T[i] * s; A[i + 1] += T[i + 1] * s; A[i + 2] += T[i + 2] * s; A[i + 3] += T[i + 3] * s; } first = false; }
    const norm = i => { const l = 1 / (Math.hypot(A[i], A[i + 1], A[i + 2], A[i + 3]) || 1); A[i] *= l; A[i + 1] *= l; A[i + 2] *= l; A[i + 3] *= l; }; for (let i = 0; i < n * 4; i += 4) norm(i);
    for (let z = this.acts.length - 1; z >= 0; z--) { const a = this.acts[z]; a.t += dt * a.rate; if (a.loop && a.t > a.to) a.t -= a.to; const left = (a.to - a.t) / a.rate; if (a.end || !a.hold && !a.loop && left < a.out) a.w -= dt / a.out; else a.w = Math.min(1, a.w + dt / a.fade); if (a.w <= 0) this.acts.splice(z, 1); }
    for (const a of this.acts) { this.samp(a.c, Math.min(a.t, a.to), T, this.tp); const w0 = a.w * a.w * (3 - 2 * a.w); for (let b = 0; b < n; b++) { const w = a.up ? w0 * this.up[b] : w0; if (w <= 0) continue; const i = b * 4; const s = A[i] * T[i] + A[i + 1] * T[i + 1] + A[i + 2] * T[i + 2] + A[i + 3] * T[i + 3] < 0 ? -w : w; A[i] = A[i] * (1 - w) + T[i] * s; A[i + 1] = A[i + 1] * (1 - w) + T[i + 1] * s; A[i + 2] = A[i + 2] * (1 - w) + T[i + 2] * s; A[i + 3] = A[i + 3] * (1 - w) + T[i + 3] * s; norm(i); } if (!a.up) { hx += (this.tp[0] - hx) * w0; hy += (this.tp[1] - hy) * w0; hz += (this.tp[2] - hz) * w0; } }
    for (let b = 0; b < n; b++) this.b[b].quaternion.set(A[b * 4], A[b * 4 + 1], A[b * 4 + 2], A[b * 4 + 3]); this.b[0].position.set(hx, hy, hz);
  }
}
