// 지형: 1m 해상도 높이맵, 쿼드트리 LOD(모핑), 6레이어 스플랫 + 삼면투영 절벽
import * as THREE from 'three';
import { G, patch, depthMat } from './gfx.js';
import { loadBin } from './util.js';
import { carveSea, Decks } from './places.js';

const img = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
const pixels = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };

export const LAYERS = ['grass', 'forest', 'rock', 'sand', 'snow', 'ash', 'moss', 'gravel', 'aerial', 'meadow'];
export const N1 = 2049, HALF = 1024;
export class World {
  async load(base, onp = () => {}) {
    const [info, bh, bm, inz, ...lay] = await Promise.all([fetch(base + 'world.json').then(r => r.json()), loadBin(base + 'world_h.json'), loadBin(base + 'world_m.json'), img(base + 'tex/noise.png'), ...LAYERS.flatMap(l => [img(`${base}tex/${l}_c.jpg`), img(`${base}tex/${l}_n.jpg`)])]);
    this.info = info; const n = info.n, dh = new Uint8Array(bh), dm = new Uint8Array(bm), nn = n * n; const hv = new Uint16Array(nn); for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = z * n + x; hv[i] = (dh[i] + dh[nn + i] * 256 + (x ? hv[i - 1] : z ? hv[i - n] : 0)) & 65535; } const S = (info.hi - info.lo) / 65535; onp(.3);
    const h0 = new Float32Array(n * n); this.ctrl = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) { h0[i] = info.lo + hv[i] * S; this.ctrl[i * 4] = dm[i]; this.ctrl[i * 4 + 1] = dm[nn + i]; this.ctrl[i * 4 + 2] = dm[3 * nn + i]; this.ctrl[i * 4 + 3] = dm[2 * nn + i]; }
    this.n0 = n;
    // 2배 업샘플(캣멀롬) + 미세 굴곡
    const nz = pixels(inz), NS = inz.width; const H = this.H = new Float32Array(N1 * N1);
    const cr = (a, b, c, d) => (-a + 9 * b + 9 * c - d) / 16; const g0 = (x, z) => h0[Math.min(n - 1, Math.max(0, z)) * n + Math.min(n - 1, Math.max(0, x))];
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const v = h0[z * n + x]; H[(z * 2) * N1 + x * 2] = v; if (x < n - 1) H[(z * 2) * N1 + x * 2 + 1] = cr(g0(x - 1, z), v, g0(x + 1, z), g0(x + 2, z)); }
    for (let z = 0; z < n - 1; z++) { const r = z * 2 + 1; for (let x = 0; x < N1; x++) { const a = H[Math.max(0, r - 3) * N1 + x], b = H[(r - 1) * N1 + x], c = H[(r + 1) * N1 + x], d = H[Math.min(N1 - 1, r + 3) * N1 + x]; H[r * N1 + x] = cr(a, b, c, d); } }
    carveSea(H, N1, HALF); this.decks = new Decks();
    this.crag(H, info, nz, NS);
    const D = new Float32Array(N1 * N1);
    for (let z = 1; z < N1 - 1; z++) for (let x = 1; x < N1 - 1; x++) {
      const i = z * N1 + x; const sx = (H[i + 1] - H[i - 1]) * .5, sz = (H[i + N1] - H[i - N1]) * .5; const s = Math.hypot(sx, sz); const road = this.ctrl[((z >> 1) * n + (x >> 1)) * 4 + 2] / 255; const k = Math.min(1.5, Math.max(0, s - .45) * 2.2) * (1 - road);
      const nx = nz[(((z * 5) % NS) * NS + (x * 5) % NS) * 4] / 255 - .5, n2 = nz[(((z * 11 + 77) % NS) * NS + (x * 11 + 31) % NS) * 4] / 255 - .5, n3 = nz[(((z * 2) % NS) * NS + (x * 2) % NS) * 4] / 255 - .5;
      D[i] = (nx * 2.6 + n2 * 1.3) * k + (n3 * .55 + nx * .22) * (1 - road) * (H[i] > .4 ? 1 : .4);
    }
    for (let i = 0; i < N1 * N1; i++) H[i] += D[i]; onp(.5);
    // 걷기·탑승·주행용 지면: 자잘한 턱을 다듬은 높이
    { const S = this.S = new Float32Array(H), T = new Float32Array(N1 * N1); for (let k = 0; k < 3; k++) { for (let z = 0; z < N1; z++) for (let x = 0, i = z * N1; x < N1; x++, i++) T[i] = (S[x ? i - 1 : i] + 2 * S[i] + S[x < N1 - 1 ? i + 1 : i]) * .25; for (let z = 0; z < N1; z++) { const u = z ? -N1 : 0, d = z < N1 - 1 ? N1 : 0; for (let x = 0, i = z * N1; x < N1; x++, i++) S[i] = (T[i + u] + 2 * T[i] + T[i + d]) * .25; } } }
    // 노멀 텍스처
    const NT = new Uint8Array(2048 * 2048 * 4);
    for (let z = 0; z < 2048; z++) for (let x = 0; x < 2048; x++) { const i = z * N1 + x; const xm = x ? i - 1 : i, zm = z ? i - N1 : i; const dx = (H[i + 1] - H[xm]) * (x ? .5 : 1), dz = (H[i + N1] - H[zm]) * (z ? .5 : 1); const l = 1 / Math.hypot(dx, 1, dz); const o = (z * 2048 + x) * 4; NT[o] = (-dx * l * .5 + .5) * 255; NT[o + 1] = (-dz * l * .5 + .5) * 255;
      const c = z > 3 && x > 3 && z < 2044 && x < 2044 ? H[i] - (H[i - 4] + H[i + 4] + H[i - 4 * N1] + H[i + 4 * N1]) * .25 : 0; NT[o + 2] = Math.max(0, Math.min(255, 128 + c * 60)); NT[o + 3] = 255; }
    const dt = (d, w, h, f, t, mip) => { const q = new THREE.DataTexture(d, w, h, f, t); q.magFilter = THREE.LinearFilter; q.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; q.generateMipmaps = !!mip; q.wrapS = q.wrapT = THREE.ClampToEdgeWrapping; q.anisotropy = mip ? 4 : 1; q.needsUpdate = true; return q; };
    const ht = dt(H, N1, N1, THREE.RedFormat, THREE.FloatType); ht.magFilter = ht.minFilter = THREE.NearestFilter; G.uHeight.value = ht; G.uNormalT.value = dt(NT, 2048, 2048, THREE.RGBAFormat, THREE.UnsignedByteType, true); G.uCtrl.value = dt(this.ctrl, n, n, THREE.RGBAFormat, THREE.UnsignedByteType, true);
    const nt = new THREE.Texture(inz); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.flipY = false; nt.needsUpdate = true; nt.anisotropy = 4; G.uNoise.value = nt; this.noisePx = nz; this.noiseN = NS;
    this.canopy = new Uint8Array(1024 * 1024); const ct = this.canopyTex = dt(this.canopy, 1024, 1024, THREE.RedFormat, THREE.UnsignedByteType, true); G.uCanopy.value = ct;
    const arr = (k, srgb) => { const D = new Uint8Array(1024 * 1024 * 4 * LAYERS.length); LAYERS.forEach((_, i) => D.set(pixels(lay[i * 2 + k]), i * 1024 * 1024 * 4)); const t = new THREE.DataArrayTexture(D, 1024, 1024, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    this.tAlb = arr(0, true); this.tNrm = arr(1, false); onp(.8);
    this.buildLOD(); return this;
  }
  /* 가파른 비탈을 진짜 암반처럼 깎는다: 지층 턱 + 갈라진 바위 블록 */
  crag(H, info, nz, NS) {
    const n = this.n0, M = new Float32Array(N1 * N1), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let z = 4; z < N1 - 4; z++) for (let x = 4; x < N1 - 4; x++) { const i = z * N1 + x; const sx = (H[i + 4] - H[i - 4]) / 8, sz = (H[i + 4 * N1] - H[i - 4 * N1]) / 8; const s2 = sx * sx + sz * sz; if (s2 < .3) continue; M[i] = ss(.58, 1.0, Math.sqrt(s2)); }
    const o = { id: 0, dx: 0, dy: 0, dz: 0, e: 0 }; const hs = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return (h ^ (h >>> 16)) >>> 0; };
    const vor = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let f1 = 1e9, f2 = 1e9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const h = hs(ix + a, iy + b, iz + c); const dx = ix + a + (h & 1023) / 1023 - x, dy = iy + b + ((h >>> 10) & 1023) / 1023 - y, dz = iz + c + ((h >>> 20) & 1023) / 1023 - z; const d = dx * dx + dy * dy + dz * dz; if (d < f1) { f2 = f1; f1 = d; o.id = h; o.dx = dx; o.dy = dy; o.dz = dz; } else if (d < f2) f2 = d; } o.e = Math.sqrt(f2) - Math.sqrt(f1); return o; };
    const nx = (x, z, k, q) => nz[(((z * k + q) % NS) * NS + (x * k + q * 3) % NS) * 4] / 255 - .5; const fall = info.fall, C = this.ctrl; const out = new Float32Array(N1 * N1);
    for (let z = 4; z < N1 - 4; z++) for (let x = 4; x < N1 - 4; x++) {
      const i = z * N1 + x; let m = M[i]; if (m <= 0) continue; const c = ((z >> 1) * n + (x >> 1)) * 4; let road = C[c + 2]; if (x > 12 && z > 12 && x < N1 - 12 && z < N1 - 12) road = Math.max(road, C[c + 18], C[c - 14], C[c + 2 + 16 * n], C[c + 2 - 16 * n]); m *= 1 - Math.min(1, road / 90); const wx = x - HALF, wz = z - HALF; const fd = Math.hypot(wx - fall.x, wz - fall.z); m *= ss(26, 46, fd); const h = H[i]; m *= Math.max(ss(-14, -2, h), ss(-21, -26, h) * .8); if (m <= .01) continue;
      const w1 = nx(x, z, 1, 11), w2 = nx(x, z, 1, 401), w3 = nx(x, z, 3, 77); let d = 0;
      let v = vor((x + w1 * 26) / 15, h / 12, (z + w2 * 26) / 15), r1 = (v.id & 255) / 255 - .5, r2 = ((v.id >>> 8) & 255) / 255 - .5, r3 = ((v.id >>> 16) & 255) / 255 - .5; d += r1 * 7.5 + (v.dx * r2 + v.dz * r3) * 11 - ss(.16, 0, v.e) * 2.6;
      v = vor((x + w2 * 12) / 5.6, (h + d) / 4.6, (z + w1 * 12) / 5.6); r1 = (v.id & 255) / 255 - .5; r2 = ((v.id >>> 8) & 255) / 255 - .5; r3 = ((v.id >>> 16) & 255) / 255 - .5; d += r1 * 2.6 + (v.dx * r2 + v.dz * r3) * 4.2 - ss(.2, 0, v.e) * 1.1;
      const q = 6.2, hh = (h + d * .6 + w1 * 16 + w3 * 3) / q, fr = hh - Math.floor(hh); d += (ss(.5, .88, fr) - fr) * q * .62;
      out[i] = d * m;
    }
    for (let i = 0; i < N1 * N1; i++) H[i] += out[i];
    // 한 칸짜리 가시 제거
    for (let k = 0; k < 3; k++) for (let z = 4; z < N1 - 4; z++) for (let x = 4; x < N1 - 4; x++) { const i = z * N1 + x; if (!M[i] && !M[i + 1] && !M[i - 1]) continue; const a = H[i - 1], b = H[i + 1], c = H[i - N1], d = H[i + N1]; const hi = Math.max(Math.min(a, b), Math.min(c, d)) + .7, lo = Math.min(Math.max(a, b), Math.max(c, d)) - .9; if (H[i] > hi) H[i] = hi; else if (H[i] < lo) H[i] = lo; }
  }
  height(x, z) { const gx = Math.min(2047.999, Math.max(0, x + HALF)), gz = Math.min(2047.999, Math.max(0, z + HALF)); const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, H = this.H, o = j * N1 + i; const a = H[o], b = H[o + 1], c = H[o + N1], d = H[o + N1 + 1]; return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz; }
  smooth(x, z) { const gx = Math.min(2047.999, Math.max(0, x + HALF)), gz = Math.min(2047.999, Math.max(0, z + HALF)); const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, H = this.S, o = j * N1 + i; const a = H[o], b = H[o + 1], c = H[o + N1], d = H[o + N1 + 1]; return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz; }
  walk(x, z) { const h = this.height(x, z), s = this.smooth(x, z); return s < h - .22 ? h - .22 : s > h + .38 ? h + .38 : s; }
  walkN(x, z, out, e = 1) { return out.set(this.smooth(x - e, z) - this.smooth(x + e, z), 2 * e, this.smooth(x, z - e) - this.smooth(x, z + e)).normalize(); }
  /* 비탈 이동: 못 오를 만큼 가파르면 멈추지 않고 등고선을 따라 흘려보낸다. 반환 = 오르막 기울기 */
  glide(x, z, v, lim) { const e = .9, gx = (this.smooth(x + e, z) - this.smooth(x - e, z)) / (2 * e), gz = (this.smooth(x, z + e) - this.smooth(x, z - e)) / (2 * e); const g = Math.hypot(gx, gz); if (g < .02) return 0; const ux = gx / g, uz = gz / g, up = v.x * ux + v.z * uz, sp = Math.hypot(v.x, v.z) || 1; if (g > lim && up > 0) { const k = Math.min(1, (g - lim) / .5); const n0 = sp; v.x -= ux * up * k; v.z -= uz * up * k; const n1 = Math.hypot(v.x, v.z); if (n1 > .05) { const q = Math.min(1.35, Math.max(n1, n0 * .55) / n1); v.x *= q; v.z *= q; } } return g * up / sp; }
  normal(x, z, out, e = .75) { return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); }
  ctrlAt(x, z, c) { const n = this.n0; const i = Math.min(n - 1, Math.max(0, Math.round((x + HALF) / 2))), j = Math.min(n - 1, Math.max(0, Math.round((z + HALF) / 2))); return this.ctrl[(j * n + i) * 4 + c] / 255; }
  noise(x, z, s, c = 0) { const N = this.noiseN; const u = ((Math.floor(x * N / s) % N) + N) % N, v = ((Math.floor(z * N / s) % N) + N) % N; return this.noisePx[(v * N + u) * 4 + c] / 255; }
  water(x, z) { const L = this.info.upperLake; const d = Math.hypot(x - L.x, z - L.z); if (d < 150 && this.height(x, z) < L.y + .2 && this.height(x, z) > 50) return L.y; return 0; }
  buildLOD() {
    const LV = 7, leaf = 32; this.mm = []; let s = 2048 / leaf; let lo = new Float32Array(s * s), hi = new Float32Array(s * s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { let a = 1e9, b = -1e9; for (let z = 0; z <= leaf; z += 2) for (let x = 0; x <= leaf; x += 2) { const h = this.H[(j * leaf + z) * N1 + i * leaf + x]; if (h < a) a = h; if (h > b) b = h; } lo[j * s + i] = a - 1; hi[j * s + i] = b + 1; }
    this.mm.push({ s, lo, hi });
    for (let l = 1; l < LV; l++) { const p = this.mm[l - 1], q = p.s / 2, a = new Float32Array(q * q), b = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const k = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (j * 2 + y) * p.s + i * 2 + x); a[j * q + i] = Math.min(...k.map(v => p.lo[v])); b[j * q + i] = Math.max(...k.map(v => p.hi[v])); } this.mm.push({ s: q, lo: a, hi: b }); }
    const R = 32, g = new THREE.BufferGeometry(), P = [], I = []; for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) P.push(i / R, 0, j / R); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i; if ((i + j) & 1) I.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); else I.push(a, a + R + 2, a + 1, a, a + R + 1, a + R + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    this.MAXN = 1500; this.aN = new THREE.InstancedBufferAttribute(new Float32Array(this.MAXN * 4), 4); this.aN.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', this.aN);
    const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal); ig.setAttribute('aNode', this.aN); ig.instanceCount = 0; this.geo = ig;
    const vHead = 'attribute vec4 aNode; varying float vMorph; uniform mediump sampler2DArray tNrm;\n';
    const vMain = `float rg=aNode.w; vec2 gp=position.xz; vec2 wq=aNode.xy+gp*aNode.z; float h0_=hAt(wq); float dd_=distance(uCam,vec3(wq.x,h0_,wq.y)); float mk=clamp((dd_-rg*.72)/(rg*.26),0.,1.);
      vec2 fr=fract(gp*16.)*2./32.; gp-=fr*mk; wq=aNode.xy+gp*aNode.z; transformed=vec3(wq.x,hAt(wq),wq.y);
      float dk_=smoothstep(78.,30.,dd_); if(dk_>0.){ vec4 nq=textureLod(uNormalT,(wq+1024.5)/2048.,0.); vec3 dn=vec3(nq.x*2.-1.,0.,nq.y*2.-1.); dn.y=sqrt(max(1.-dot(dn.xz,dn.xz),.02)); float sl_=1.-dn.y; float rk_=smoothstep(.17,.36,sl_); vec4 cq=textureLod(uCtrl,(wq+1025.)/2050.,0.); float lm_=clamp(log2(max(dd_,1.)*.16),0.,5.);
        if(rk_>.01){ vec3 bw=pow(abs(dn),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 q=transformed*.16; float rl=cq.g>.45?5.:2.; float hh=textureLod(tNrm,vec3(q.zy,rl),lm_+1.5).b*bw.x+textureLod(tNrm,vec3(q.xz,rl),lm_+1.5).b*bw.y+textureLod(tNrm,vec3(q.xy,rl),lm_+1.5).b*bw.z; float bg=textureLod(uNoise,(q.xz+q.y*.7)*.23,1.).r; transformed+=dn*((hh-.62)*.60+(bg-.5)*.6)*rk_*dk_; }
        else { float hh=textureLod(tNrm,vec3(wq*.34,1.),lm_+1.).b; transformed.y+=(hh-.5)*.07*dk_*smoothstep(.2,.6,cq.r)*(1.-smoothstep(.2,.5,cq.b)); } }`;
    const U = { tAlb: { value: this.tAlb }, tNrm: { value: this.tNrm }, uLava: { value: 1 } };
    this.mat = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      key: 'terrain', far: true, uniforms: U, vHead, vMain,
      fHead: `uniform mediump sampler2DArray tAlb,tNrm; float gR=.9; vec3 gN; vec3 tri(sampler2DArray t,vec3 q,vec3 b,float l,float o){return textureLod(t,vec3(q.zy,l),o).rgb*b.x+textureLod(t,vec3(q.xz,l),o).rgb*b.y+textureLod(t,vec3(q.xy,l),o).rgb*b.z;}
        vec4 smp(sampler2DArray t,vec2 u,vec2 dx,vec2 dy,float l){return textureGrad(t,vec3(u,l),dx,dy);}
        vec2 ov(vec2 b,vec2 d){return b+d;}`,
      fMap: `
        vec2 xz=vWP.xz; vec4 nt=texture2D(uNormalT,(xz+1024.5)/2048.); vec3 N0; N0.xz=nt.xy*2.-1.; N0.y=sqrt(max(1.-dot(N0.xz,N0.xz),.02)); N0=normalize(N0);
        vec4 ct=texture2D(uCtrl,(xz+1025.)/2050.); float H=vWP.y; float dist=length(vWP-uCam);
        float n1=texture2D(uNoise,xz/210.).r, n2=texture2D(uNoise,xz/31.).r, n3=texture2D(uNoise,xz/940.+.37).r, n4=texture2D(uNoise,xz/6.3).b;
        float sl=1.-N0.y; float cur=nt.b-.5;
        float w[10]; w[6]=0.;w[7]=0.;w[8]=0.;w[9]=0.;
        w[3]=smoothstep(3.6,1.7,H+(n1-.5)*2.6+(n2-.5)*.9)*step(H,30.); 
        float up=smoothstep(3.,1.2,abs(H-74.6))*step(length(xz-vec2(-165.,-235.)),140.); w[3]=max(w[3],up*.9);
        w[2]=smoothstep(.17,.33,sl+(n2-.5)*.14+(n1-.5)*.06); 
        w[4]=smoothstep(132.,178.,H+(n1-.5)*46.+(n2-.5)*16.-sl*70.)*(1.-ct.g); w[4]=smoothstep(.28,.62,w[4]+(n4-.5)*.25);
        w[5]=smoothstep(.22,.62,ct.g+(n1-.5)*.4+(n2-.5)*.18);
        w[1]=clamp(smoothstep(.22,.62,ct.r+(n2-.5)*.55)*.95+ct.b*0.,0.,1.);
        float road=smoothstep(.25,.75,ct.b+(n2-.5)*.45);
        w[0]=1.;
        w[1]=max(w[1],road); w[0]*=1.-w[1]; w[0]*=1.-w[5];w[1]*=1.-w[5]*(1.-road*.6); w[0]*=1.-w[3];w[1]*=1.-w[3]*(1.-road*.4);w[5]*=1.-w[3]; float rk=w[2]; w[0]*=1.-rk;w[1]*=1.-rk;w[3]*=1.-rk; w[2]=rk*(1.-w[5]); w[5]=max(w[5],ct.g*rk*.0);
        { float mo=smoothstep(.42,.72,n2*.6+n1*.35+ct.r*.45)*smoothstep(.40,.20,sl)*smoothstep(110.,70.,H); w[6]=w[2]*mo*.95; w[2]-=w[6]; }
        { float gv=max(road*.62,smoothstep(.52,.66,n4*.35+n2*.65)*smoothstep(4.6,2.2,H)*step(H,20.)*.9); gv=max(gv,smoothstep(.10,.19,sl)*smoothstep(.36,.22,sl)*smoothstep(.45,.7,n2)*.8); w[7]=gv*(w[0]+w[1]+w[3]); float r_=1.-gv; w[0]*=r_; w[1]*=r_; w[3]*=r_; }
        { float md=smoothstep(.40,.66,n1*.55+n4*.25+n3*.3); w[9]=w[0]*md; w[0]-=w[9]; }
        for(int i=0;i<10;i++)if(i!=4)w[i]*=1.-w[4];
        vec3 alb=vec3(0.),nd=vec3(0.);float tw=0.;
        vec2 ux=dFdx(xz),uy=dFdy(xz); float far=smoothstep(18.,75.,dist);
        for(int i=0;i<10;i++){ float wi=w[i]; if(wi<.012)continue; float L=float(i); float sc=i==0?.30:i==1?.34:i==2?.16:i==3?.26:i==4?.10:i==5?.19:i==6?.21:i==7?.30:i==8?.05:.27;
          vec4 a,n; 
          if((i==2||i==5||i==6)&&sl>.10){ vec3 bw=pow(abs(N0),vec3(5.));bw/=bw.x+bw.y+bw.z; vec3 q=vWP*sc; vec3 qx=dFdx(q),qy=dFdy(q); a=vec4(0.);n=vec4(0.); vec3 nn=vec3(0.);
            if(bw.x>.02){a+=smp(tAlb,q.zy,qx.zy,qy.zy,L)*bw.x;vec4 t=smp(tNrm,q.zy,qx.zy,qy.zy,L);n.b+=t.b*bw.x;nn+=vec3(0.,t.y*2.-1.,t.x*2.-1.)*bw.x;}
            if(bw.y>.02){a+=smp(tAlb,q.xz,qx.xz,qy.xz,L)*bw.y;vec4 t=smp(tNrm,q.xz,qx.xz,qy.xz,L);n.b+=t.b*bw.y;nn+=vec3(t.x*2.-1.,0.,t.y*2.-1.)*bw.y;}
            if(bw.z>.02){a+=smp(tAlb,q.xy,qx.xy,qy.xy,L)*bw.z;vec4 t=smp(tNrm,q.xy,qx.xy,qy.xy,L);n.b+=t.b*bw.z;nn+=vec3(t.x*2.-1.,t.y*2.-1.,0.)*bw.z;}
            vec3 q3=vWP*.034; float lo=log2(max(length(qx),length(qy))*1024./sc*.034+1e-4); vec3 mc=tri(tAlb,q3,bw,8.,max(lo,0.)); float ml=dot(mc,vec3(.3,.59,.11)); vec3 q4=vWP*sc*.19; vec3 a2=tri(tAlb,q4,bw,L,max(log2(max(length(qx),length(qy))*1024.*.19+1e-4),0.)); float al2=dot(a2,vec3(.3,.59,.11));
            if(i==5){ a.rgb*=.55+al2*14.; float rust=smoothstep(.5,.75,n2*.5+n1*.5); a.rgb=mix(a.rgb,a.rgb*vec3(1.9,1.05,.72),rust*.55); }
            else { a.rgb=mix(a.rgb,a.rgb*(.35+al2*(i==2?2.7:7.5)),.75); a.rgb*=mix(1.,.42+ml*4.2,.62); if(i==2)a.rgb=mix(a.rgb,mc*1.25,.16+.30*far); }
            float band=texture2D(uNoise,vec2(H*.021+n1*.12,n3*.5)).r; a.rgb*=.78+band*.44; float stk=texture2D(uNoise,vec2(dot(xz,vec2(N0.z,-N0.x))*.035,H*.004)).r; a.rgb*=mix(1.,.80+stk*.40,smoothstep(.3,.55,sl));
            if(dist<26.){ vec3 q5=q*4.7; vec3 dt=texture(tNrm,vec3(q5.zy,L)).xyz*bw.x+texture(tNrm,vec3(q5.xy,L)).xyz*bw.z+texture(tNrm,vec3(q5.xz,L)).xyz*bw.y; float fk=smoothstep(26.,6.,dist); nn+=vec3((dt.x*2.-1.)*.55,0.,(dt.y*2.-1.)*.55)*fk; a.rgb*=mix(1.,.72+dt.z*.5,fk); }
            float h=n.b; wi*=.35+h*1.3; alb+=a.rgb*wi; nd+=nn*wi; tw+=wi; continue; }
          vec2 q=xz*sc; a=smp(tAlb,q,ux*sc,uy*sc,L); n=smp(tNrm,q,ux*sc,uy*sc,L);
          vec2 r=mat2(.8,.6,-.6,.8)*xz*sc*.27; vec3 a2=smp(tAlb,r,ux*sc*.27,uy*sc*.27,L).rgb; a.rgb=mix(a.rgb,a2,.34+.34*far);
          if(i==0){ vec3 dry=vec3(1.30,1.05,.55),wet=vec3(.52,.70,.44); a.rgb*=.86*mix(wet,dry,smoothstep(.3,.75,n1*.6+n3*.5-ct.r*.35))*(.82+n2*.42); a.rgb=mix(a.rgb,a.rgb*vec3(.5,1.05,1.25),ct.a*.6);}
          if(i==1){ a.rgb=mix(a.rgb,vec3(.23,.165,.105)*(.6+a.g*2.2),road*.85); a.rgb*=vec3(.92,.95,.82)*(.7+n2*.5); if(road<.5)a.rgb=mix(a.rgb,vec3(.055,.085,.025)*(.5+a.g*4.),smoothstep(.5,.72,n1)*.7); }
          if(i==9){ a.rgb*=mix(vec3(.40,.56,.34),vec3(.80,.72,.46),smoothstep(.35,.8,n3*.5+n1*.55-ct.r*.3)); } if(i==7){ a.rgb*=mix(vec3(.62,.60,.58),vec3(.90,.84,.78),smoothstep(6.,1.5,H)); }
          if(i==3){a.rgb=mix(a.rgb,vec3(dot(a.rgb,vec3(.4,.5,.1))),.45)*vec3(1.22,1.13,.98)*(.86+n2*.24);n.xy=mix(vec2(.5),n.xy,.55);}
          wi*=.25+n.b*1.5; alb+=a.rgb*wi; nd+=vec3(n.x*2.-1.,0.,n.y*2.-1.)*wi*(i==4?.5:1.); tw+=wi; }
        alb/=max(tw,1e-3); nd/=max(tw,1e-3);
        alb*=1.+cur*mix(.9,1.75,clamp(w[2]+w[5]+w[6],0.,1.)); { float gnear=smoothstep(60.,18.,dist)*(w[0]+w[9])*(1.-smoothstep(.09,.17,sl)); alb*=1.-gnear*.42; } 
        // 젖음: 물가 + 비
        float wl=length(xz-vec2(-165.,-235.))<140.&&H>50.?74.:0.; float shore=smoothstep(wl+1.1+n2*.5,wl+.1,H)*step(wl-3.,H+4.); float wet=max(shore,uWet*.85*(1.-sl*.6)); alb*=mix(1.,.52,wet);
        float pud=uWet*smoothstep(.55,.72,n2+road*.18-sl*4.)*step(sl,.04); gR=mix(mix(.93,.78,w[2]),.38,wet); gR=mix(gR,.06,pud); nd*=1.-pud;
        gR=mix(gR,.55,w[4]);
        if(H<wl-.2){float d=wl-H; float ca=texture2D(uNoise,xz*.075+vec2(uTime*.012,0.)).g*texture2D(uNoise,xz*.092-vec2(0.,uTime*.014)).g; alb*=1.+pow(ca*1.7,5.)*2.6*exp(-d*.16)*uDay;}
        { float rv0=smoothstep(.952,.98,1.-abs(texture2D(uNoise,xz/170.).r+(texture2D(uNoise,xz/23.).g-.5)*.05-.5)*2.)*smoothstep(.5,.9,ct.g)*smoothstep(150.,70.,H)*smoothstep(12.,30.,H); alb*=mix(1.,.28,rv0); } diffuseColor.rgb=alb; gN=normalize(N0+vec3(nd.x,0.,nd.z)*mix(1.15,.30,far)+vec3(0.,nd.y,0.)*1.1*smoothstep(.12,.3,sl)*mix(1.,.35,far));`,
      fRough: 'float roughnessFactor=gR;',
      fNormal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
      fEmis: `{ float lv=smoothstep(58.,40.,length(vWP.xz-vec2(480.,-450.))); if(lv>0.&&vWP.y>150.){ float a=texture2D(uNoise,vWP.xz/46.+uTime*.0016).g,b=texture2D(uNoise,vWP.xz/17.-uTime*.0031).r; float c=smoothstep(.42,.70,a*.6+b*.5); totalEmissiveRadiance+=mix(vec3(6.5,1.25,.10),vec3(.25,.02,.0),c)*lv; }
        float vn_=1.-abs(texture2D(uNoise,vWP.xz/170.).r+(texture2D(uNoise,vWP.xz/23.).g-.5)*.05-.5)*2.; float rv=smoothstep(.958,.988,vn_)*smoothstep(.5,.9,ct.g)*smoothstep(150.,70.,vWP.y)*smoothstep(12.,30.,vWP.y); if(rv>.003){ float fl=uTime*.02; float c1=texture2D(uNoise,vWP.xz/11.+vec2(fl,-fl*.6)).r, c2=texture2D(uNoise,vWP.xz/3.4+vec2(-fl*.5,fl)).g, c3=texture2D(uNoise,vWP.xz/1.1).b; float heat=rv*1.25-(c1*.55+c2*.45-.42)*1.9; float crk=1.-smoothstep(.0,.13,abs(c1*.6+c2*.4-.5)); heat=max(heat*.8+(c3-.5)*.25,crk*rv*.9); vec3 lc=mix(vec3(.16,.012,.0),vec3(2.6,.34,.02),smoothstep(.12,.55,heat)); lc=mix(lc,vec3(6.2,1.9,.22),smoothstep(.55,1.05,heat)); totalEmissiveRadiance+=lc*smoothstep(.02,.35,rv)*(.8+.2*sin(uTime*.7+n1*20.)); } }`,
    });
    this.mesh = new THREE.Mesh(ig, this.mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = depthMat({ key: 'terrain', vHead, vMain, side: THREE.BackSide, uniforms: { tNrm: { value: this.tNrm } } });
    this.mesh.onBeforeShadow = (r, o, c, sc) => { if (sc.right < 50) this.geo.instanceCount = 0; }; this.mesh.onAfterShadow = () => { this.geo.instanceCount = this.count; };
  }
  update(cam, frustum) {
    const A = this.aN.array; let c = 0; const cp = cam.position, mm = this.mm, max = this.MAXN; const R0 = 84; const box = _b;
    const dist2 = (x, z, s, lo, hi) => { const dx = Math.max(x - cp.x, 0, cp.x - x - s), dz = Math.max(z - cp.z, 0, cp.z - z - s), dy = Math.max(lo - cp.y, 0, cp.y - hi); return Math.sqrt(dx * dx + dy * dy + dz * dz); };
    const add = (x, z, s, l) => { if (c >= max) return; A[c * 4] = x; A[c * 4 + 1] = z; A[c * 4 + 2] = s; A[c * 4 + 3] = l >= 6 ? 1e6 : R0 * (1 << l); c++; };
    const RF = [84, 40, 17]; const fine = (x, z, s, k, lo, hi) => { const d = dist2(x, z, s, lo, hi); if (k === 2 || d > RF[k + 1]) { if (c >= max) return; A[c * 4] = x; A[c * 4 + 1] = z; A[c * 4 + 2] = s; A[c * 4 + 3] = RF[k]; c++; return; } const h = s / 2; fine(x, z, h, k + 1, lo, hi); fine(x + h, z, h, k + 1, lo, hi); fine(x, z + h, h, k + 1, lo, hi); fine(x + h, z + h, h, k + 1, lo, hi); };
    const rec = (i, j, l) => {
      const m = mm[l], k = j * m.s + i, s = 32 << l, x = i * s - HALF, z = j * s - HALF, lo = m.lo[k], hi = m.hi[k]; const d = dist2(x, z, s, lo, hi);
      box.min.set(x, lo, z); box.max.set(x + s, hi, z + s); if (d > 130 && !frustum.intersectsBox(box)) return;
      if (l === 0) { fine(x, z, 32, 0, lo, hi); return; } if (d > R0 * (1 << (l - 1))) { add(x, z, s, l); return; }
      rec(i * 2, j * 2, l - 1); rec(i * 2 + 1, j * 2, l - 1); rec(i * 2, j * 2 + 1, l - 1); rec(i * 2 + 1, j * 2 + 1, l - 1);
    };
    const T = mm.length - 1; for (let j = 0; j < mm[T].s; j++) for (let i = 0; i < mm[T].s; i++) rec(i, j, T);
    this.geo.instanceCount = c; this.aN.clearUpdateRanges(); this.aN.addUpdateRange(0, c * 4); this.aN.needsUpdate = true; this.count = c;
  }
}
const _b = new THREE.Box3();
