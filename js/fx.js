// 입자: 연기·먼지·물보라·불꽃·피·반딧불·비 (소프트 파티클, 인스턴싱)
import * as THREE from 'three';
import { G, GLSL_COMMON } from './gfx.js';
const MAX = 2600;
export class FX {
  constructor(pipe, world) {
    this.world = world; this.p = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const [k, v] of [['aP', this.a], ['aC', this.b], ['aE', this.c]]) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); } g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({ uniforms: { ...G, ...pipe.dep }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `${GLSL_COMMON} attribute vec4 aP,aC,aE; varying vec2 vU;varying vec4 vC,vE;varying vec3 vP;varying float vZ; void main(){vU=position.xy;vC=aC;vE=aE;vec4 v=viewMatrix*vec4(aP.xyz,1.);float r=aE.x;vec2 q=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy;if(aE.z<0.){vec3 vel=vec3(uWind.x*2.,-20.,uWind.y*2.);vec3 vv=normalize(mat3(viewMatrix)*vel);vec2 s=normalize(vec2(vv.y,-vv.x)+1e-4);v.xyz+=vv*position.y*.5;v.xy+=s*position.x*.006;}else v.xy+=q*aP.w;vP=aP.xyz;vZ=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `${GLSL_COMMON} uniform highp sampler2D tDepth;uniform vec2 uNF,uRes;varying vec2 vU;varying vec4 vC,vE;varying vec3 vP;varying float vZ;float linZ(float d){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x));}
       void main(){float z=linZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r);float r=length(vU);if(r>1.&&vE.z>=0.)discard;float soft=clamp((z-vZ)/max(vE.y,.02),0.,1.);if(soft<=0.)discard;vec3 V=normalize(vP-uCam);float d=distance(vP,uCam);
        vec3 L=uSunCol*.42*cloudShadow(vP)+skyPano(vec3(0.,1.,0.),6.).rgb*.95;
        if(vE.z<0.){gl_FragColor=vec4(L*.30,.30)*vC.a;return;}
        float a;vec3 c;if(vE.z<.5){float n=texture2D(uNoise,vU*.16+vE.w).g*.75+texture2D(uNoise,vU*.4+vE.w*1.7).r*.45;a=smoothstep(1.,.12,r+(.62-n)*.9)*vC.a;c=vC.rgb*L*(.72+.28*vU.y);c=mix(c,fogColor(V),fogAmount(uCam,V,d));gl_FragColor=vec4(c*a,a)*soft;}
        else if(vE.z<1.5){a=pow(max(1.-r,0.),1.8)*vC.a;gl_FragColor=vec4(vC.rgb*a*soft,0.);}
        else if(vE.z<2.5){float n=texture2D(uNoise,vU*.13+vec2(vE.w,vE.w-uTime*.35)).g;a=smoothstep(.95,.1,r+(.55-n)*1.3)*vC.a;c=mix(vec3(5.,.75,.06),vec3(9.,4.2,.8),smoothstep(.3,.9,a));gl_FragColor=vec4(c*a*soft,a*.3*soft);}
        else{a=smoothstep(1.,.6,r)*vC.a;gl_FragColor=vec4(vC.rgb*L*a,a)*soft;}}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; pipe.fxScene.add(this.mesh); this.rain = 0;
  }
  // kind 0 연기/먼지/안개 1 발광 2 불 3 불투명 점
  add(o) { if (this.p.length > MAX - 420) return; this.p.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: .3, s1: .6, life: 1, t: 0, r: 1, g: 1, b: 1, a: 1, rot: Math.random() * 6.3, vr: (Math.random() - .5) * .8, kind: 0, soft: .5, grav: 0, drag: 0, seed: Math.random(), floor: false }, o)); }
  burst(n, x, y, z, f) { for (let i = 0; i < n; i++) { const o = f(i); o.x = (o.x || 0) + x; o.y = (o.y || 0) + y; o.z = (o.z || 0) + z; this.add(o); } }
  dust(x, y, z, k = 1, n = 5, col) { const c = col || [.42, .34, .25]; this.burst(n, x, y, z, () => ({ x: (Math.random() - .5) * k, z: (Math.random() - .5) * k, vx: (Math.random() - .5) * 1.6 * k, vy: .3 + Math.random() * .8 * k, vz: (Math.random() - .5) * 1.6 * k, s0: .25 * k, s1: 1.3 * k, life: .8 + Math.random() * .8, r: c[0], g: c[1], b: c[2], a: .34, drag: 1.4, soft: .6 })); }
  blood(x, y, z, k = 1) { this.burst(9, x, y, z, () => ({ vx: (Math.random() - .5) * 4 * k, vy: Math.random() * 3 * k, vz: (Math.random() - .5) * 4 * k, s0: .05 * k, s1: .02, life: .7, r: .28, g: .012, b: .01, a: .95, grav: 9, kind: 3, soft: .05 })); this.burst(3, x, y, z, () => ({ vx: (Math.random() - .5) * k, vy: .5, vz: (Math.random() - .5) * k, s0: .12 * k, s1: .5 * k, life: .45, r: .25, g: .02, b: .015, a: .5, soft: .2 })); }
  splash(x, y, z, k = 1) { if (G.uUnder.value > .5) { this.burst(9, x, y, z, () => ({ x: (Math.random() - .5) * k, y: -Math.random() * .8 * k, z: (Math.random() - .5) * k, vx: (Math.random() - .5) * k, vy: .4 + Math.random(), vz: (Math.random() - .5) * k, s0: .02 + Math.random() * .05 * k, s1: .05 * k, life: .9, r: .8, g: 1, b: 1.1, a: .6, kind: 3, soft: .02 })); return; } this.burst(12, x, y, z, () => ({ vx: (Math.random() - .5) * 4 * k, vy: 1.5 + Math.random() * 4 * k, vz: (Math.random() - .5) * 4 * k, s0: .022 * k, s1: .05 * k, life: .7, r: .62, g: .72, b: .76, a: .6, grav: 9.8, kind: 3, soft: .1 })); this.burst(5, x, y, z, () => ({ vx: (Math.random() - .5) * 1.5, vy: .8 * k, vz: (Math.random() - .5) * 1.5, s0: .25 * k, s1: 1.1 * k, life: .8, r: .7, g: .78, b: .82, a: .2 })); }
  update(dt, cam) {
    const A = this.a.array, B = this.b.array, C = this.c.array, P = this.p; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.t += dt; if (q.t >= q.life) { P[i] = P[P.length - 1]; P.pop(); continue; } q.vy -= q.grav * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.vr * dt; }
    if (P.length < 900) P.sort((a, b) => ((b.x - cam.x) ** 2 + (b.y - cam.y) ** 2 + (b.z - cam.z) ** 2) - ((a.x - cam.x) ** 2 + (a.y - cam.y) ** 2 + (a.z - cam.z) ** 2));
    for (const q of P) { const k = q.t / q.life, i = n * 4; A[i] = q.x; A[i + 1] = q.y; A[i + 2] = q.z; A[i + 3] = q.s0 + (q.s1 - q.s0) * Math.sqrt(k); B[i] = q.r; B[i + 1] = q.g; B[i + 2] = q.b; B[i + 3] = q.a * Math.min(1, k * 8) * (1 - k) * (q.tw ? .4 + .6 * Math.sin(q.t * q.tw + q.seed * 9) : 1); C[i] = q.rot; C[i + 1] = q.soft; C[i + 2] = q.kind; C[i + 3] = q.seed; n++; }
    const R = Math.floor(G.uRain.value * 400); const T = G.uTime.value;
    for (let i = 0; i < R; i++) { const h = (i * .618034) % 1, k = (i * .381966 + .17) % 1; const S = 26; const x = ((h * S * 7.3 - cam.x * .999) % S + S) % S - S / 2, z = ((k * S * 5.1 - cam.z * .999) % S + S) % S - S / 2; const y = ((i * .7549 * 18 - T * 20 - cam.y) % 18 + 18) % 18 - 7; const j = n * 4; A[j] = cam.x + x; A[j + 1] = cam.y + y; A[j + 2] = cam.z + z; A[j + 3] = 1; B[j] = B[j + 1] = B[j + 2] = 1; B[j + 3] = .8; C[j] = 0; C[j + 1] = .1; C[j + 2] = -1; C[j + 3] = 0; n++; }
    this.g.instanceCount = n; for (const v of [this.a, this.b, this.c]) { v.clearUpdateRanges(); v.addUpdateRange(0, n * 4); v.needsUpdate = true; }
  }
}
