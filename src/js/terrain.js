// 지형: 1m 해상도 높이맵, 쿼드트리 LOD(모핑), 6레이어 스플랫 + 삼면투영 절벽
import * as THREE from 'three';
import { G, patch, depthMat, PHONE } from './gfx.js';
import { bin, get, image } from './pack.js';
import { Decks } from './places.js';

export const LAYERS = ['grass', 'forest', 'rock', 'sand', 'snow', 'ash', 'moss', 'gravel', 'aerial', 'meadow'];
export const N1 = 2049, HALF = 1024;
/* 여러 장짜리 텍스처: 푼 그림을 CPU로 되읽지 않고 GPU로 바로 올린다 */
export class TexArr {
  constructor(r, size, n, srgb, an) { this.r = r; this.size = size; const t = this.t = new THREE.DataArrayTexture(null, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t); }
  bind() { const gl = this.r.getContext(); this.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.r.properties.get(this.t).__webglTexture); return gl; }
  put(i, im) { const gl = this.bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, this.size, this.size, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close?.(); }
  done() { const gl = this.bind(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return this.t; }
}
/* 지형 계산은 별도 스레드에서: 높이 복원 → 걷기용 다듬기 → 노멀 → LOD 상자 */
function job() {
  onmessage = e => {
    const { h, m, nz, lo, st, n } = e.data, N = 2049, E = 1025, b = new Uint8Array(h); let o = 0; const rd = c => { const a = o, d = o + c; o += 2 * c; return i => { const q = b[a + i] | b[d + i] << 8; return (q >>> 1) ^ -(q & 1); }; };
    const R = new Int32Array(N * N); { const f = rd(E * E); for (let z = 0, k = 0; z < E; z++) for (let x = 0; x < E; x++, k++) { const i = z * 2 * N + x * 2; const p = x && z ? R[i - 2] + R[i - 2 * N] - R[i - 2 * N - 2] : x ? R[i - 2] : z ? R[i - 2 * N] : 0; R[i] = p + f(k); } }
    { const f = rd(E * 1024); for (let z = 0, k = 0; z < E; z++) for (let x = 0; x < 1024; x++, k++) { const i = z * 2 * N + x * 2 + 1; R[i] = ((R[i - 1] + R[i + 1]) >> 1) + f(k); } } { const f = rd(1024 * N); for (let z = 0, k = 0; z < 1024; z++) for (let x = 0; x < N; x++, k++) { const i = (z * 2 + 1) * N + x; R[i] = ((R[i - N] + R[i + N]) >> 1) + f(k); } }
    const H = new Float32Array(N * N); for (let i = 0; i < N * N; i++) H[i] = lo + R[i] * st;
    const S = new Float32Array(H), T = new Float32Array(N * N); for (let k = 0; k < 3; k++) { for (let z = 0; z < N; z++) for (let x = 0, i = z * N; x < N; x++, i++) T[i] = (S[x ? i - 1 : i] + 2 * S[i] + S[x < N - 1 ? i + 1 : i]) * .25; for (let z = 0; z < N; z++) { const u = z ? -N : 0, d = z < N - 1 ? N : 0; for (let x = 0, i = z * N; x < N; x++, i++) S[i] = (T[i + u] + 2 * T[i] + T[i + d]) * .25; } }
    const NT = new Uint8Array(2048 * 2048 * 4); for (let z = 0; z < 2048; z++) for (let x = 0; x < 2048; x++) { const i = z * N + x, xm = x ? i - 1 : i, zm = z ? i - N : i, dx = (H[i + 1] - H[xm]) * (x ? .5 : 1), dz = (H[i + N] - H[zm]) * (z ? .5 : 1), l = 1 / Math.sqrt(dx * dx + 1 + dz * dz), q = (z * 2048 + x) * 4; NT[q] = (-dx * l * .5 + .5) * 255; NT[q + 1] = (-dz * l * .5 + .5) * 255; const c = z > 3 && x > 3 && z < 2044 && x < 2044 ? H[i] - (H[i - 4] + H[i + 4] + H[i - 4 * N] + H[i + 4 * N]) * .25 : 0; NT[q + 2] = Math.max(0, Math.min(255, 128 + c * 60)); NT[q + 3] = 255; }
    const nn = n * n, M = new Uint8Array(m), C = new Uint8Array(nn * 4); for (let i = 0, j = 0; i < nn; i++, j += 4) { C[j] = M[i]; C[j + 1] = M[nn + i]; C[j + 2] = M[3 * nn + i]; C[j + 3] = M[2 * nn + i]; }
    const K = 512, z0 = new Uint8Array(nz), Z = new Uint8Array(K * K * 4).fill(255); for (let c = 0; c < 3; c++) for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const i = (y * K + x) * 4 + c; const p = x && y ? Z[i - 4] + Z[i - K * 4] - Z[i - K * 4 - 4] : x ? Z[i - 4] : y ? Z[i - K * 4] : 0; Z[i] = (p + z0[c * K * K + y * K + x]) & 255; }
    const leaf = 32, s = 64, a = new Float32Array(s * s), d = new Float32Array(s * s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { let p = 1e9, q = -1e9; for (let z = 0; z <= leaf; z += 2) for (let x = 0; x <= leaf; x += 2) { const v = H[(j * leaf + z) * N + i * leaf + x]; if (v < p) p = v; if (v > q) q = v; } a[j * s + i] = p - 1; d[j * s + i] = q + 1; }
    postMessage({ H, S, NT, C, Z, a, d }, [H.buffer, S.buffer, NT.buffer, C.buffer, Z.buffer, a.buffer, d.buffer]);
  };
}
const runJob = msg => new Promise((ok, no) => { let w; const src = '(' + job + ')()'; try { w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => no(new Error(e.message || '지형 계산 실패')); w.postMessage(msg, [msg.h, msg.m, msg.nz]); } catch (e) { no(e); } });
const P_ = (a, b) => PHONE ? a : b;
const TR = PHONE ? 20 : 32; // 땅 한 조각의 칸 수
export class World {
  async load(r, onp = () => {}, an = 8) {
    this.r = r; const info = this.info = JSON.parse(new TextDecoder().decode(await get('world.json', 'high'))); const n = this.n0 = info.n; const lays = LAYERS.map((l, i) => Promise.all([image(`t/${l}_c.webp`), image(`t/${l}_n.webp`)]).then(q => [i, q]));
    const [h, m, nz] = await Promise.all(['world_h.bin', 'world_m.bin', 'noise.bin'].map(p => bin(p, 'high'))); onp(.4); const J = await runJob({ h, m, nz, lo: info.h[0], st: info.h[1], n }); const { H, S } = J; this.H = H; this.S = S; this.ctrl = J.C; this.mm0 = { s: 64, lo: J.a, hi: J.d }; this.decks = new Decks(); onp(.7);
    const dt = (d, w, h, f, t, mip) => { const q = new THREE.DataTexture(d, w, h, f, t); q.magFilter = THREE.LinearFilter; q.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; q.generateMipmaps = !!mip; q.wrapS = q.wrapT = THREE.ClampToEdgeWrapping; q.anisotropy = mip ? 4 : 1; q.needsUpdate = true; return q; };
    const free = t => { t.onUpdate = () => { t.source.data = { width: t.source.data.width, height: t.source.data.height, data: null }; t.onUpdate = null; }; return t; };
    const ht = dt(H, N1, N1, THREE.RedFormat, THREE.FloatType); ht.magFilter = ht.minFilter = THREE.NearestFilter; G.uHeight.value = ht; G.uNormalT.value = free(dt(J.NT, 2048, 2048, THREE.RGBAFormat, THREE.UnsignedByteType, true)); G.uCtrl.value = dt(this.ctrl, n, n, THREE.RGBAFormat, THREE.UnsignedByteType, true);
    const nt = dt(J.Z, 512, 512, THREE.RGBAFormat, THREE.UnsignedByteType, true); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; G.uNoise.value = nt; this.noisePx = J.Z; this.noiseN = 512;
    this.canopy = new Uint8Array(1024 * 1024); const ct = this.canopyTex = dt(this.canopy, 1024, 1024, THREE.RedFormat, THREE.UnsignedByteType, true); G.uCanopy.value = ct;
    this.an = an; const A = new TexArr(r, 512, LAYERS.length, true, an), B = new TexArr(r, 512, LAYERS.length, false, an); for (const p of lays) { const [i, [c, q]] = await p; A.put(i, c); B.put(i, q); } this.uAlb = { value: A.done() }; this.uNrm = { value: B.done() }; this.uTS = { value: .5 }; onp(1);
    this.buildLOD(); return this;
  }
  /* 플레이 중 선명한 땅으로 교체(PC) */
  async sharpen(wait) { const n = LAYERS.length, A = new TexArr(this.r, 1024, n, true, this.an), B = new TexArr(this.r, 1024, n, false, this.an); for (let i = 0; i < n; i++) for (const [T, k] of [[A, 'C'], [B, 'N']]) { const im = await image(`t/${LAYERS[i]}_${k}.webp`); await wait(); T.put(i, im); } await wait(); A.done(); await wait(); B.done(); await wait(); const a = this.uAlb.value, b = this.uNrm.value; this.uAlb.value = A.t; this.uNrm.value = B.t; this.uTS.value = 1; a.dispose(); b.dispose(); }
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
    const LV = 7; this.mm = [this.mm0];
    for (let l = 1; l < LV; l++) { const p = this.mm[l - 1], q = p.s / 2, a = new Float32Array(q * q), b = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const k = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (j * 2 + y) * p.s + i * 2 + x); a[j * q + i] = Math.min(...k.map(v => p.lo[v])); b[j * q + i] = Math.max(...k.map(v => p.hi[v])); } this.mm.push({ s: q, lo: a, hi: b }); }
    const R = TR, g = new THREE.BufferGeometry(), P = [], I = []; for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) P.push(i / R, 0, j / R); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i; if ((i + j) & 1) I.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); else I.push(a, a + R + 2, a + 1, a, a + R + 1, a + R + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    this.MAXN = 1500; this.aN = new THREE.InstancedBufferAttribute(new Float32Array(this.MAXN * 4), 4); this.aN.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', this.aN);
    const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal); ig.setAttribute('aNode', this.aN); ig.instanceCount = 0; this.geo = ig;
    const vHead = 'attribute vec4 aNode; varying float vMorph; uniform mediump sampler2DArray tNrm; uniform float uTS;\n';
    const vMain = `float rg=aNode.w; vec2 gp=position.xz; vec2 wq=aNode.xy+gp*aNode.z; float h0_=hAt(wq); float dd_=distance(uCam,vec3(wq.x,h0_,wq.y)); float mk=clamp((dd_-rg*.72)/(rg*.26),0.,1.);
      vec2 fr=fract(gp*${(TR / 2).toFixed(1)})*2./${TR.toFixed(1)}; gp-=fr*mk; wq=aNode.xy+gp*aNode.z; transformed=vec3(wq.x,hAt(wq),wq.y);
      float dk_=smoothstep(78.,30.,dd_); if(dk_>0.){ vec4 nq=textureLod(uNormalT,(wq+1024.5)/2048.,0.); vec3 dn=vec3(nq.x*2.-1.,0.,nq.y*2.-1.); dn.y=sqrt(max(1.-dot(dn.xz,dn.xz),.02)); float sl_=1.-dn.y; float rk_=smoothstep(.17,.36,sl_); vec4 cq=textureLod(uCtrl,(wq+1025.)/2050.,0.); float lm_=clamp(log2(max(dd_,1.)*.16*uTS),0.,5.);
        if(rk_>.01){ vec3 bw=pow(abs(dn),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 q=transformed*.16; float rl=cq.g>.45?5.:2.; float hh=textureLod(tNrm,vec3(q.zy,rl),lm_+1.5).b*bw.x+textureLod(tNrm,vec3(q.xz,rl),lm_+1.5).b*bw.y+textureLod(tNrm,vec3(q.xy,rl),lm_+1.5).b*bw.z; float bg=textureLod(uNoise,(q.xz+q.y*.7)*.23,1.).r; transformed+=dn*((hh-.62)*.60+(bg-.5)*.6)*rk_*dk_; }
        else { float hh=textureLod(tNrm,vec3(wq*.34,1.),lm_+1.).b; transformed.y+=(hh-.5)*.07*dk_*smoothstep(.2,.6,cq.r)*(1.-smoothstep(.2,.5,cq.b)); } }`;
    const U = { tAlb: this.uAlb, tNrm: this.uNrm, uTS: this.uTS, uLava: { value: 1 } };
    this.mat = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      key: 'terrain', far: true, uniforms: U, vHead, vMain,
      fHead: `uniform mediump sampler2DArray tAlb,tNrm; uniform float uTS; float gR=.9; vec3 gN; vec3 tri(sampler2DArray t,vec3 q,vec3 b,float l,float o){return textureLod(t,vec3(q.zy,l),o).rgb*b.x+textureLod(t,vec3(q.xz,l),o).rgb*b.y+textureLod(t,vec3(q.xy,l),o).rgb*b.z;}
        vec4 smp(sampler2DArray t,vec2 u,vec2 dx,vec2 dy,float l){return textureGrad(t,vec3(u,l),dx,dy);} vec4 sml(sampler2DArray t,vec2 u,float o,float l){return textureLod(t,vec3(u,l),o);}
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
        for(int i=0;i<10;i++){ float wi=w[i]; if(wi<${PHONE ? '.08' : '.012'})continue; float L=float(i); float sc=i==0?.30:i==1?.34:i==2?.16:i==3?.26:i==4?.10:i==5?.19:i==6?.21:i==7?.30:i==8?.05:.27;
          vec4 a,n; 
          if((i==2||i==5||i==6)&&sl>.10){ vec3 bw=pow(abs(N0),vec3(5.));bw/=bw.x+bw.y+bw.z; vec3 q=vWP*sc; vec3 qx=dFdx(q),qy=dFdy(q); ${P_('float lt=max(log2(max(length(qx),length(qy))*1024.*uTS+1e-6),0.);','')} a=vec4(0.);n=vec4(0.); vec3 nn=vec3(0.);
            if(bw.x>.02){a+=smp(tAlb,q.zy,qx.zy,qy.zy,L)*bw.x;vec4 t=${P_('sml(tNrm,q.zy,lt,L)','smp(tNrm,q.zy,qx.zy,qy.zy,L)')};n.b+=t.b*bw.x;nn+=vec3(0.,t.y*2.-1.,t.x*2.-1.)*bw.x;}
            if(bw.y>.02){a+=smp(tAlb,q.xz,qx.xz,qy.xz,L)*bw.y;vec4 t=${P_('sml(tNrm,q.xz,lt,L)','smp(tNrm,q.xz,qx.xz,qy.xz,L)')};n.b+=t.b*bw.y;nn+=vec3(t.x*2.-1.,0.,t.y*2.-1.)*bw.y;}
            if(bw.z>.02){a+=smp(tAlb,q.xy,qx.xy,qy.xy,L)*bw.z;vec4 t=${P_('sml(tNrm,q.xy,lt,L)','smp(tNrm,q.xy,qx.xy,qy.xy,L)')};n.b+=t.b*bw.z;nn+=vec3(t.x*2.-1.,t.y*2.-1.,0.)*bw.z;}
            vec3 q3=vWP*.034; float lo=log2(max(length(qx),length(qy))*1024.*uTS/sc*.034+1e-4); vec3 mc=tri(tAlb,q3,bw,8.,max(lo,0.)); float ml=dot(mc,vec3(.3,.59,.11)); vec3 q4=vWP*sc*.19; vec3 a2=tri(tAlb,q4,bw,L,max(log2(max(length(qx),length(qy))*1024.*uTS*.19+1e-4),0.)); float al2=dot(a2,vec3(.3,.59,.11));
            if(i==5){ a.rgb*=.55+al2*14.; float rust=smoothstep(.5,.75,n2*.5+n1*.5); a.rgb=mix(a.rgb,a.rgb*vec3(1.9,1.05,.72),rust*.55); }
            else { a.rgb=mix(a.rgb,a.rgb*(.35+al2*(i==2?2.7:7.5)),.75); a.rgb*=mix(1.,.42+ml*4.2,.62); if(i==2)a.rgb=mix(a.rgb,mc*1.25,.16+.30*far); }
            float band=texture2D(uNoise,vec2(H*.021+n1*.12,n3*.5)).r; a.rgb*=.78+band*.44; float stk=texture2D(uNoise,vec2(dot(xz,vec2(N0.z,-N0.x))*.035,H*.004)).r; a.rgb*=mix(1.,.80+stk*.40,smoothstep(.3,.55,sl));
            if(dist<26.){ vec3 q5=q*4.7; vec3 dt=texture(tNrm,vec3(q5.zy,L)).xyz*bw.x+texture(tNrm,vec3(q5.xy,L)).xyz*bw.z+texture(tNrm,vec3(q5.xz,L)).xyz*bw.y; float fk=smoothstep(26.,6.,dist); nn+=vec3((dt.x*2.-1.)*.55,0.,(dt.y*2.-1.)*.55)*fk; a.rgb*=mix(1.,.72+dt.z*.5,fk); }
            float h=n.b; wi*=.35+h*1.3; alb+=a.rgb*wi; nd+=nn*wi; tw+=wi; continue; }
          vec2 q=xz*sc; ${P_('float lo0=max(log2(max(length(ux),length(uy))*sc*1024.*uTS+1e-6),0.);','')} a=smp(tAlb,q,ux*sc,uy*sc,L); n=${P_('sml(tNrm,q,lo0,L)','smp(tNrm,q,ux*sc,uy*sc,L)')};
          vec2 r=mat2(.8,.6,-.6,.8)*xz*sc*.27; vec3 a2=${P_('sml(tAlb,r,max(lo0-1.89,0.),L)','smp(tAlb,r,ux*sc*.27,uy*sc*.27,L)')}.rgb; a.rgb=mix(a.rgb,a2,.34+.34*far);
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
    this.mesh = new THREE.Mesh(ig, this.mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = !PHONE;
    this.mesh.customDepthMaterial = depthMat({ key: 'terrain', vHead, vMain, side: THREE.BackSide, uniforms: { tNrm: { value: this.tNrm } } });
    this.mesh.onBeforeShadow = (r, o, c, sc) => { if (PHONE || sc.right < 50) this.geo.instanceCount = 0; }; this.mesh.onAfterShadow = () => { this.geo.instanceCount = this.count; };
  }
  update(cam, frustum) {
    const A = this.aN.array; let c = 0; const cp = cam.position, mm = this.mm, max = this.MAXN; const R0 = 84 * (this.lod || 1); const box = _b;
    const dist2 = (x, z, s, lo, hi) => { const dx = Math.max(x - cp.x, 0, cp.x - x - s), dz = Math.max(z - cp.z, 0, cp.z - z - s), dy = Math.max(lo - cp.y, 0, cp.y - hi); return Math.sqrt(dx * dx + dy * dy + dz * dz); };
    const add = (x, z, s, l) => { if (c >= max) return; A[c * 4] = x; A[c * 4 + 1] = z; A[c * 4 + 2] = s; A[c * 4 + 3] = l >= 6 ? 1e6 : R0 * (1 << l); c++; };
    const RF = [84, 40, 17], K1 = PHONE ? 1 : 2; const fine = (x, z, s, k, lo, hi) => { const d = dist2(x, z, s, lo, hi); if (k >= K1 || d > RF[k + 1]) { if (c >= max) return; A[c * 4] = x; A[c * 4 + 1] = z; A[c * 4 + 2] = s; A[c * 4 + 3] = RF[k]; c++; return; } const h = s / 2; fine(x, z, h, k + 1, lo, hi); fine(x + h, z, h, k + 1, lo, hi); fine(x, z + h, h, k + 1, lo, hi); fine(x + h, z + h, h, k + 1, lo, hi); };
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
