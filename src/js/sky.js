// 하늘: 대기 산란 + 볼륨 구름 + 별/달/오로라 → 파노라마(시분할) → 하늘돔·안개·반사·환경광
import * as THREE from 'three';
import { G, FS, GLSL_COMMON, PHONE } from './gfx.js';

const PANO = /* glsl */`varying vec2 vUv; ${GLSL_COMMON}
uniform vec3 uSunReal,uMoon; uniform float uNight,uAurora;
const float RP=6371e3,RA=6471e3;
vec2 rsi(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 atmos(vec3 d,vec3 s,float I){vec3 o=vec3(0.,RP+120.,0.);float te=rsi(o,d,RA).y;const vec3 kr=vec3(5.5e-6,13.0e-6,22.4e-6);const float km=9e-6;
 float ds=te/18.;vec3 R=vec3(0.),M=vec3(0.);float oR=0.,oM=0.;float mu=dot(d,s),g=.76;float pR=3./50.265*(1.+mu*mu),pM=3./25.13*((1.-g*g)*(mu*mu+1.))/(pow(1.+g*g-2.*mu*g,1.5)*(2.+g*g));
 for(int i=0;i<18;i++){vec3 p=o+d*ds*(float(i)+.5);float h=length(p)-RP;float a=exp(-h/8000.)*ds,b=exp(-h/1200.)*ds;oR+=a;oM+=b;
  float tl=rsi(p,s,RA).y,dl=tl/6.;float jR=0.,jM=0.;float gb=rsi(p,s,RP).x;float shade=(gb>0.&&gb<1e8)?exp(-3.):1.;
  for(int j=0;j<6;j++){float hh=max(length(p+s*dl*(float(j)+.5))-RP,0.);jR+=exp(-hh/8000.)*dl;jM+=exp(-hh/1200.)*dl;}
  vec3 at=exp(-(km*(oM+jM)+kr*(oR+jR)))*shade;R+=a*at;M+=b*at;}
 return I*(pR*kr*R+pM*km*M*.75);}
float cov(vec2 q){float n=textureLod(uNoise,q/9000.+uCloudOff,1.5).r;float w=textureLod(uNoise,q/3400.+uCloudOff*1.7,2.6).g;return n*.62+w*.38;}
float gML=0.;
float dens(vec3 p,float lo,float hi){float h=(p.y-lo)/(hi-lo);if(h<0.||h>1.)return 0.;float c=cov(p.xz+p.y*vec2(.7,-.5));float shape=smoothstep(0.,.12,h)*smoothstep(1.,.25,h);
 float base=c-(1.-uCloud)*.62-.06;base=base*shape*2.8-(1.-shape)*.10;if(base<=0.)return 0.;
 float d=sqrt(textureLod(uNoise,(p.xz+p.y*vec2(.85,.35))/1700.+uCloudOff*2.6,gML).g*textureLod(uNoise,(p.xz-p.y*vec2(.4,.9))/1500.+uCloudOff*2.1+.37,gML).g)*.62+sqrt(textureLod(uNoise,(p.zx+p.y*vec2(.3,-.9))/620.,gML+.5).g*textureLod(uNoise,(p.xz+p.y*vec2(-.8,.45))/560.+.21,gML+.5).g)*.38;
 return clamp(base-(1.-d)*.66*mix(.75,1.15,h),0.,1.);}
void main(){float el=vUv.y*vUv.y*1.5707963,az=(vUv.x-.5)*6.2831853;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
 vec3 sky=atmos(d,uSunReal,30.); 
 vec3 ns=mix(vec3(.022,.036,.070),vec3(.0065,.0125,.032),smoothstep(0.,.6,d.y));ns+=vec3(.02,.03,.05)*pow(max(dot(d,uMoon),0.),24.)*.6;sky+=ns*uNight;
 if(uAurora>.01&&uNight>.3){vec3 au=vec3(0.);float aj=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<${PHONE ? 26 : 52};i++){float h=7.+(float(i)+aj)*${PHONE ? '.62' : '.31'};vec2 q=d.xz/(d.y+.16)*h;float n=textureLod(uNoise,q*.011+vec2(uTime*.0009,0.),0.).r;float n2=textureLod(uNoise,q*.034+vec2(-uTime*.0016,uTime*.0006)+n*.25,0.).r;
   float r=exp(-abs(n2-.52)*42.)*smoothstep(.38,.62,n);float k=float(i)/${PHONE ? '26.;au+=1.' : '52.;au+=.5'}*mix(vec3(.05,.95,.42),vec3(.42,.16,.95),smoothstep(.15,.9,k))*r*exp(-k*2.1);}
  sky+=au*.055*uAurora*uNight*smoothstep(.03,.28,d.y);}
 float T=1.;vec3 C=vec3(0.);
 if(d.y>.012){float lo=1100.,hi=2150.;float t0=lo/d.y,t1=hi/d.y;float mx=34000.;if(t0<mx){t1=min(t1,t0+9000.);const int N=${PHONE ? 28 : 46};float dt=(t1-t0)/float(N);float mu=dot(d,uSunDir);
   float ph=mix((1.-.36)/pow(1.36-1.2*mu,1.5),(1.-.04)/pow(1.04+.4*mu,1.5),.45)*.42;vec3 amb=mix(vec3(.2,.25,.34),vec3(1.),.0)*(.10+uDay*1.55)+ns*uNight*6.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float ml=clamp(log2(dt/40.),0.,4.);gML=ml;
   for(int i=0;i<N;i++){vec3 p=d*(t0+dt*(float(i)+j));float n=dens(p,lo,hi);if(n>.004){float sg=n*.030;float od=0.;for(int k=1;k<=${PHONE ? 3 : 5};k++){float s=float(k)*float(k)*${PHONE ? '40.' : '22.'};od+=dens(p+uSunDir*s,lo,hi)*float(k)*${PHONE ? '92.' : '44.'}*.030;}
     float beer=max(exp(-od),exp(-od*.22)*.42);float pw=1.-exp(-n*9.);vec3 L=uSunCol*beer*ph*mix(.7,1.4,pw)+amb*(.42+.58*(p.y-lo)/(hi-lo))*.62;float a=exp(-sg*dt);C+=T*(1.-a)*L;T*=a;if(T<.012)break;}}
   float fade=exp(-t0/8500.);T=mix(1.,T,fade);C*=fade;}}
 gl_FragColor=vec4(sky*T+C,T);}`;

const DOME = /* glsl */`varying vec2 vUv; ${GLSL_COMMON} uniform mat4 uInvProj,uInvView; uniform vec3 uSunReal,uMoon; uniform float uNight;
void main(){vec4 p=uInvProj*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(mat3(uInvView)*(p.xyz/p.w));
 vec3 dd=normalize(vec3(d.x,max(d.y,0.),d.z));vec2 pu=panoUV(dd);pu.y=clamp(pu.y,.004,.996);vec2 px=vec2(1./2048.,1./768.);vec4 s=textureLod(uPano,pu,0.)*.28+(textureLod(uPano,pu+px*vec2(1.2,.4),0.)+textureLod(uPano,pu+px*vec2(-.4,1.2),0.)+textureLod(uPano,pu+px*vec2(-1.2,-.4),0.)+textureLod(uPano,pu+px*vec2(.4,-1.2),0.))*.18;vec3 c=s.rgb;float T=s.a;
 float mu=dot(d,uSunReal);c+=uSunCol*T*(smoothstep(.99988,.99996,mu)*34.+pow(max(mu,0.),900.)*.7)*step(0.,d.y+.01)*(1.-uNight);
 if(uNight>.02&&d.y>0.){vec3 q=d*210.;vec3 id=floor(q);float h=fract(sin(dot(id,vec3(12.99,78.23,37.7)))*43758.5);vec3 f=fract(q)-.5;float st=smoothstep(.988,1.,h)*smoothstep(.30,.0,length(f))*(.6+.4*sin(uTime*(2.+h*5.)+h*90.));
  float mw=pow(textureLod(uNoise,vec2(d.x*.6+d.y*.3,d.z*.6),0.).r,2.)*exp(-pow(dot(d,normalize(vec3(.5,.35,-.8))),2.)*7.);c+=(vec3(st)*vec3(.8,.9,1.2)*.75+vec3(.020,.022,.034)*mw)*uNight*T*smoothstep(0.,.15,d.y);
  float m=dot(d,uMoon);float disc=smoothstep(.99955,.99968,m);vec3 mx=normalize(cross(vec3(0.,1.,0.),uMoon)),my=cross(uMoon,mx);vec2 mu2=vec2(dot(d,mx),dot(d,my))*34.;float cr=textureLod(uNoise,mu2*.24+.3,0.).r;c+=(disc*vec3(.95,.97,1.)*(.35+.9*cr)*1.7+pow(max(m,0.),1400.)*.14)*uNight*T;}
 float haze=smoothstep(.05,-.02,d.y);c=mix(c,fogColor(vec3(d.x,max(d.y,0.),d.z)),haze*.85);
 ${PHONE ? 'c*=1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.03;' : ''} gl_FragColor=vec4(c,1.);}`;

export class Sky {
  constructor(pipe) {
    this.pipe = pipe; this.r = pipe.r; this.t = 8.2; this.dayLen = 26 * 60; this.weather = { cloud: .42, rain: 0, wind: .5, fog: 1 }; this.wT = { ...this.weather }; this.wTimer = 160;
    this.u = { uSunReal: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uNight: { value: 0 }, uAurora: { value: 0 } };
    const mk = () => new THREE.WebGLRenderTarget(this.W = PHONE ? 1536 : 2048, this.H = PHONE ? 576 : 768, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
    this.rt = [mk(), mk()]; this.cur = 0; this.strip = 0; this.strips = PHONE ? 96 : 24;
    this.pano = new FS(PANO, { ...G, ...this.u });
    this.dome = new FS(DOME, { ...G, ...this.u, uInvProj: pipe.dep.uInvProj, uInvView: pipe.dep.uInvView });
    const g = this.dome.scene.children[0].geometry;
    this.domeMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: DOME, uniforms: this.dome.mat.uniforms, depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth }));
    this.domeMesh.frustumCulled = false; this.domeMesh.renderOrder = 1000;
    // 환경맵용 작은 씬
    this.envScene = new THREE.Scene();
    this.envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...G, uGround: { value: new THREE.Color(.1, .12, .06) } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD;${GLSL_COMMON} uniform vec3 uGround;void main(){vec3 d=normalize(vD);vec3 s=min(skyPano(normalize(vec3(d.x,max(d.y,.01),d.z)),4.).rgb,vec3(6.));vec3 g=uGround*(skyPano(vec3(0.,1.,0.),7.).rgb*1.4+uSunCol*max(uSunDir.y,0.)*.24);gl_FragColor=vec4(mix(g,s,smoothstep(-.12,.06,d.y))*.92,1.);}` });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), this.envMat));
    this.pm = new THREE.PMREMGenerator(this.r); this.envRT = null; this.envTimer = 0; this.sunVis = 1;
    const mkL = (n, s) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.camera.near = 1; l.shadow.camera.far = 900; const c = l.shadow.camera; c.left = c.bottom = -n; c.right = c.top = n; l.shadow.mapSize.set(s, s); return l; };
    this.n0 = PHONE ? 32 : 24; this.L0 = mkL(this.n0, 2048); this.L1 = mkL(120, 2048); this.L0.shadow.normalBias = .035; this.L1.shadow.normalBias = .22; this.L0.shadow.bias = -.0002; this.L1.shadow.bias = -.0006; this.L0.shadow.radius = 1.4; this.L1.shadow.radius = 1.2;
    this.L1.shadow.autoUpdate = false; this.frame = 0; this.flash = 0;
  }
  setShadow(q) { for (const [l, s] of [[this.L0, q.shadow], [this.L1, q.shadowFar]]) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } this.L1.shadow.needsUpdate = true; }
  add(scene) { scene.add(this.L0, this.L0.target, this.L1, this.L1.target, this.domeMesh); this.scene = scene; }
  setCelestial() {
    const a = (this.t / 24) * Math.PI * 2 - Math.PI / 2; const lat = .92; const s = this.u.uSunReal.value;
    s.set(Math.cos(a), Math.sin(a) * Math.cos(lat), Math.sin(a) * Math.sin(lat) * .8 + .10).normalize();
    const am = a + Math.PI * .97; this.u.uMoon.value.set(Math.cos(am), Math.sin(am) * .9, Math.sin(am) * .3 - .25).normalize();
    const e = s.y; const day = THREE.MathUtils.smoothstep(e, -.07, .22); G.uDay.value = day; const night = 1 - THREE.MathUtils.smoothstep(e, -.16, .02); this.u.uNight.value = night; this.night = night;
    const W = this.weather; const od = 1 / Math.max(e + .035, .028); const dim = 1 - Math.max(0, W.cloud - .55) * 1.55;
    const sc = new THREE.Color(Math.exp(-.030 * od), Math.exp(-.095 * od), Math.exp(-.225 * od)).multiplyScalar(8.2 * THREE.MathUtils.smoothstep(e, -.03, .06) * Math.max(.08, dim));
    const D = G.uSunDir.value;
    if (e > -.02) { D.copy(s); if (D.y < .05) { D.y = .05; D.normalize(); } G.uSunCol.value.copy(sc); this.sunVis = THREE.MathUtils.smoothstep(e, -.02, .1) * Math.max(0, dim); }
    else { const m = this.u.uMoon.value; D.copy(m); if (D.y < .15) { D.y = .15; D.normalize(); } const k = .21 * THREE.MathUtils.smoothstep(-e, .02, .12) * THREE.MathUtils.smoothstep(m.y, -.05, .2) * Math.max(.2, dim); G.uSunCol.value.setRGB(.62 * k, .78 * k, 1.15 * k); this.sunVis = 0; }
    this.L0.color.copy(G.uSunCol.value); this.L0.intensity = 1; this.L1.color.setRGB(0, 0, 0);
    this.night2 = night;
  }
  fit(l, n, cam, fwd, back) {
    const s = l.shadow.mapSize.x; const D = G.uSunDir.value; const c = _a.copy(cam).addScaledVector(fwd, back);
    // 텍셀 스냅
    _q.setFromRotationMatrix(_m.lookAt(D, _z, _u)); _qi.copy(_q).invert(); c.applyQuaternion(_qi); const tx = 2 * n / s; c.x = Math.round(c.x / tx) * tx; c.y = Math.round(c.y / tx) * tx; c.applyQuaternion(_q);
    l.target.position.copy(c); l.position.copy(c).addScaledVector(D, 420); l.target.updateMatrixWorld(); l.updateMatrixWorld();
  }
  renderPano(full) {
    const r = this.r, back = this.rt[1 - this.cur]; const n = full ? this.strips : 1;
        if (full) { back.texture.generateMipmaps = true; back.scissorTest = false; back.scissor.set(0, 0, this.W, this.H); this.pano.render(r, back); this.strip = this.strips; }
    else { const w = Math.ceil(this.W / this.strips); back.texture.generateMipmaps = this.strip === this.strips - 1; back.scissorTest = true; back.scissor.set(this.strip * w, 0, w, this.H); this.pano.render(r, back); this.strip++; }
    if (this.strip >= this.strips) { this.cur = 1 - this.cur; G.uPano.value = back.texture; this.strip = 0; back.scissorTest = false; return true; }
  }
  /* 산 그림자: 해 방향으로 능선을 훑어 '그림자 높이'를 만든다 */
  initTerrain(world) { const N = this.tN = 512, h = this.tH = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = world.height(i * 4 - 1022, j * 4 - 1022); this.tS = new Float32Array(N * N); const t = new THREE.DataTexture(new Uint16Array(N * N), N, N, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; G.uTSh.value = this.tT = t; this.tD = new THREE.Vector3(9, 9, 9); this.terrainShadow(true); }
  terrainShadow(force) {
    if (!this.tH) return; const N = this.tN; let J = this.tJ; if (!J) { const D = G.uSunDir.value; if (!force && this.tD.distanceTo(D) < .008) return; this.tD.copy(D); const ax = Math.abs(D.x), az = Math.abs(D.z), hl = Math.hypot(D.x, D.z) || 1e-3, m = Math.max(ax, az), st = 4 * hl / m; J = this.tJ = { a: 0, major: ax > az, drop: st * Math.min(6, D.y / hl), sx: D.x / m, sz: D.z / m }; }
    const { major, drop, sx, sz } = J, H = this.tH, S = this.tS, O = this.tT.image.data, T = THREE.DataUtils.toHalfFloat, e = force ? N : Math.min(N, J.a + (PHONE ? 10 : 24));
    for (let a = J.a; a < e; a++) { const p = (major ? sx : sz) > 0 ? N - 1 - a : a; for (let q = 0; q < N; q++) { const i = major ? p : q, j = major ? q : p, o = j * N + i, x = i + sx, z = j + sz; let v = -40; if (x >= 0 && z >= 0 && x <= N - 1 && z <= N - 1) { let o0, o1, f; if (major) { const z0 = z | 0, u = Math.round(x); f = z - z0; o0 = z0 * N + u; o1 = Math.min(N - 1, z0 + 1) * N + u; } else { const x0 = x | 0, u = Math.round(z); f = x - x0; o0 = u * N + x0; o1 = u * N + Math.min(N - 1, x0 + 1); } const s0 = S[o0], h0 = H[o0], s1 = S[o1], h1 = H[o1]; v = (s0 > h0 ? s0 : h0) * (1 - f) + (s1 > h1 ? s1 : h1) * f - drop; } S[o] = v; O[o] = T(v < -60 ? -60 : v); } }
    J.a = e; if (e >= N) { this.tJ = null; this.tT.needsUpdate = true; }
  }
  updateEnv() { const old = this.envRT, P = this.r.info.programs, hold = Array.prototype.push; P.push = function (p) { p.usedTimes++; return hold.call(this, p); }; /* 환경광용 셰이더를 버리지 않고 계속 쓴다 */ this.envRT = this.pm.fromScene(this.envScene, 0, .1, 50, { size: 64 }); delete P.push; this.scene.environment = this.envRT.texture; old?.dispose(); }
  farDue(cam, fwd) { const q = this.fq ||= { x: 1e9, z: 0, fx: 0, fz: 0, d: new THREE.Vector3(), f: 0 }; const x = cam.x + fwd.x * 70, z = cam.z + fwd.z * 70; if (Math.hypot(x - q.x, z - q.z) < 22 && q.d.distanceToSquared(G.uSunDir.value) < 1e-5 && this.frame - q.f < 900 || this.frame - q.f < 8) return false; q.x = x; q.z = z; q.d.copy(G.uSunDir.value); q.f = this.frame; return true; }
  init() { this.setCelestial(); this.renderPano(true); this.updateEnv(); }
  update(dt, cam, fwd, freeze) {
    if (!freeze) this.t = (this.t + dt * 24 / this.dayLen * (this.night > .8 ? 1.7 : 1)) % 24;
    // 날씨 변화
    this.wTimer -= dt; if (this.wTimer < 0) { const x = Math.random(); this.wTimer = 130 + Math.random() * 170; this.wT = x < .5 ? { cloud: .3 + Math.random() * .2, rain: 0, wind: .35 + Math.random() * .3, fog: 1 } : x < .72 ? { cloud: .58, rain: 0, wind: .7, fog: 1.4 } : x < .88 ? { cloud: .86, rain: 1, wind: 1.35, fog: 3.2 } : { cloud: .5, rain: 0, wind: .2, fog: 5.5 }; }
    const k = 1 - Math.exp(-dt * .06), W = this.weather; for (const q in W) W[q] += (this.wT[q] - W[q]) * k;
    G.uCloud.value = W.cloud; G.uRain.value = Math.max(0, W.rain - .35) / .65; G.uWet.value += ((G.uRain.value > .15 ? 1 : 0) - G.uWet.value) * (1 - Math.exp(-dt * (G.uRain.value > .15 ? .06 : .012)));
    G.uWind.value.z = W.wind; G.uCloudOff.value.x += dt * .00042 * (1 + W.wind); G.uCloudOff.value.y += dt * .00017;
    this.setCelestial(); const dawn = Math.exp(-Math.pow((this.t - 6.6) / 1.3, 2));
    G.uFog.value.set(.00030 * W.fog * (1 + dawn * 2.6 + this.night * .5), .021,   .000058 * (1 + (W.fog - 1) * .5), 0);
    this.u.uAurora.value = Math.max(0, this.night - .3) * 1.4 * Math.max(0, 1 - W.cloud * .9);
    if (this.renderPano(false)) { this.envTimer--; if (this.envTimer <= 0) { this.updateEnv(); this.envTimer = 4; } }
    this.fit(this.L0, this.n0, cam, fwd, this.n0 * .62); this.frame++; if (this.tJ || this.frame % 20 === 5) this.terrainShadow();
    // 먼 그림자: PC는 3프레임마다, 폰은 충분히 움직였을 때만(움직이는 것은 가까운 그림자가 맡는다)
    if (PHONE ? this.farDue(cam, fwd) : this.frame % 3 === 1) { this.fit(this.L1, 120, cam, fwd, 70); this.L1.shadow.needsUpdate = true; }
  }
}
const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m = new THREE.Matrix4(), _z = new THREE.Vector3(), _u = new THREE.Vector3(.01, 1, .02);
