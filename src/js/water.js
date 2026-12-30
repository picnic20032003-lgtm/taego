// 물: 바다/강/호수(굴절·흡수·화면공간 반사·해안 거품), 폭포
import * as THREE from 'three';
import { G, GLSL_COMMON, PHONE } from './gfx.js';
const DEP = `uniform highp sampler2D tDepth; uniform sampler2D tScene; uniform mat4 uInvProj,uInvView,uProj,uView; uniform vec2 uNF,uRes;
float linZ(float d){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x));}`;
const WAVE = `
vec3 gw(vec2 p,vec2 d,float L,float A,float Q,inout vec3 n){float k=6.2831853/L;float w=sqrt(9.8*k);float f=k*dot(d,p)-w*uTime;float c=cos(f),s=sin(f);n.xz-=d*k*A*c;n.y-=Q*k*A*s;return vec3(d.x*Q*A*c,A*s,d.y*Q*A*c);}
vec3 waves(vec2 p,float amp,out vec3 n){n=vec3(0.,1.,0.);vec3 r=vec3(0.);r+=gw(p,normalize(vec2(1.,.35)),46.,.55*amp,.7,n);r+=gw(p,normalize(vec2(.6,1.)),27.,.32*amp,.7,n);r+=gw(p,normalize(vec2(-.3,.9)),15.,.16*amp,.7,n);r+=gw(p,normalize(vec2(.9,-.5)),8.3,.08*amp,.7,n);return r;}`;
export class Water {
  constructor(pipe, world, nTex) {
    this.pipe = pipe; const D = pipe.dep; nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping; nTex.anisotropy = 8;
    const U = this.U = { ...G, ...D, tScene: { value: null }, tN: { value: nTex }, uSteps: { value: 18 }, uLevel: { value: 0 }, uWaveK: { value: 1 }, uPool: { value: new THREE.Vector2() } };
    const vs = `${GLSL_COMMON}${WAVE} uniform float uLevel,uWaveK; varying vec3 vP;varying vec3 vNw;varying float vA; void main(){vec4 w=modelMatrix*vec4(position,1.);float dep=uLevel-hAt(w.xz);float amp=uWaveK*clamp(dep/14.,0.,1.)*(.55+uWind.z*.75);if(max(abs(w.x),abs(w.z))>1000.)amp=uWaveK*(.55+uWind.z*.75);float dc=distance(w.xz,uCam.xz);amp*=smoothstep(900.,200.,dc);vA=amp;vec3 n;w.xyz+=waves(w.xz,amp,n);w.y=uLevel+(w.y-uLevel);vNw=n;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    const fs = `${GLSL_COMMON}${DEP} uniform sampler2D tN; uniform int uSteps; uniform vec2 uPool; uniform float uLevel; varying vec3 vP;varying vec3 vNw;varying float vA;
      vec3 nm(vec2 u){vec3 t=texture2D(tN,u).xyz*2.-1.;return vec3(t.x,t.z,t.y);}
      vec3 vpos(vec2 uv,float d){vec4 p=uInvProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
      void main(){vec2 uv=gl_FragCoord.xy/uRes;float sd=texture2D(tDepth,uv).r;vec3 V=vP-uCam;float dist=length(V);V/=dist;float myZ=-(viewMatrix*vec4(vP,1.)).z;float scZ=linZ(sd);if(scZ<myZ-.02)discard;
       bool under=uCam.y<vP.y-.02&&!gl_FrontFacing; float bed=hAt(vP.xz);float dep=max(vP.y-bed,0.);if(max(abs(vP.x),abs(vP.z))>1022.)dep=50.;
       float fl=smoothstep(180.,20.,dist);vec2 q=vP.xz;float t=uTime;vec3 n=nm(q*.021+t*vec2(.012,.008))*.9+nm(q*.063-t*vec2(.016,-.011))*.8+nm(q*.19+t*vec2(.03,.021))*.65*fl;n.xz*=.24*(.5+uWind.z*.75)*mix(.42,1.,smoothstep(40.,4.,dist));
       if(uRain>.05){vec2 c=floor(q*2.2),f=fract(q*2.2)-.5;vec2 r=hash22(c+floor(t*1.6+hash12(c)*9.));float ph=fract(t*1.6+hash12(c)*9.);float dd=length(f-(r-.5)*.5);n.xz+=normalize(f+1e-4)*sin((dd-ph*.5)*42.)*exp(-abs(dd-ph*.5)*22.)*(1.-ph)*.5*uRain*fl;}
       vec3 N=normalize(vec3(vNw.x+n.x,vNw.y,vNw.z+n.z)); if(under)N=-N;
       // 굴절
       vec2 ro=uv+(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy*clamp(dep*.10,.0,.055)*min(1.,9./dist+.12);ro=clamp(ro,.002,.998);float rz=linZ(texture2D(tDepth,ro).r);if(rz<myZ){ro=uv;rz=scZ;}
       vec3 sc=texture2D(tScene,ro).rgb;float k=dist/myZ;float th=clamp((rz-myZ)*k,0.,200.);vec3 L=uSunCol*max(uSunDir.y,.0)*cloudShadow(vP)+skyPano(vec3(0.,1.,0.),6.).rgb*.9;
       vec3 ab=exp(-th*vec3(.42,.105,.075)*.85);vec3 scat=vec3(.010,.105,.115)*L*.62;float cyan=exp(-dep*.13);scat=mix(vec3(.004,.032,.052)*L*.62,scat,cyan);
       vec3 body=sc*ab+scat*(1.-exp(-th*.16));
       float nv=max(dot(N,-V),0.02);float F=.02+.98*pow(1.-nv,5.);
       if(under){float s=smoothstep(.60,.74,nv);vec3 up=mix(scat*1.4,skyPano(normalize(vec3(V.x*.7,abs(V.y),V.z*.7)),2.).rgb,s);gl_FragColor=vec4(applyFog(up,uCam,V,dist),1.);return;}
       vec3 R=reflect(V,N);R.y=abs(R.y)+.012;vec3 rc=skyPano(normalize(R),clamp(1.+dist*.004,1.,4.)).rgb;
       if(uSteps>0&&dist<420.){vec3 o=(viewMatrix*vec4(vP,1.)).xyz,d=mat3(viewMatrix)*R;float st=.35+dist*.022;float jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 p=o+d*st*(.35+.3*jt);float hit=0.;vec2 hu;
        for(int i=0;i<uSteps;i++){p+=d*st;st*=1.27;vec4 c=uProj*vec4(p,1.);if(c.w<=0.)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=linZ(texture2D(tDepth,u).r);float dz=-p.z-z;if(dz>0.&&dz<st*1.5+1.){hu=u;hit=1.;for(int j=0;j<4;j++){st*=.5;p+=d*st*(dz>0.?-.5:.5);c=uProj*vec4(p,1.);u=c.xy/c.w*.5+.5;z=linZ(texture2D(tDepth,u).r);dz=-p.z-z;if(dz>0.)hu=u;}break;}}
        if(hit>.5){vec2 e=smoothstep(vec2(0.),vec2(.1),hu)*smoothstep(vec2(1.),vec2(.9),hu);vec3 h=texture2D(tScene,hu).rgb;rc=mix(rc,h,e.x*e.y*smoothstep(420.,300.,dist));}}
       vec3 c=mix(body,rc,clamp(F,0.,1.));
       // 태양 스펙큘러
       vec3 H=normalize(uSunDir-V);float nh=max(dot(N,H),0.);float a=.0035+dist*.00003;float dn=nh*nh*(a-1.)+1.;c+=uSunCol*min(a/(3.14159*dn*dn),90.)*F*.9*cloudShadow(vP)*step(.0,uSunDir.y);
       // 거품
       float fn=texture2D(uNoise,q*.11+t*.012).g,f2=texture2D(uNoise,q*.33-t*.02).g;float sh=th*mix(1.,-V.y*1.6+.25,.6);float wv=sin(dep*3.2-t*1.15+fn*5.)*.5+.5;
       float fo=smoothstep(.55,.0,sh)*smoothstep(.36,.62,f2+.25*wv)+smoothstep(1.7,.2,dep)*smoothstep(.72,.95,wv)*smoothstep(.42,.70,fn)*.9;fo+=smoothstep(.20,.62,vA*(1.-vNw.y)*7.)*smoothstep(.55,.8,f2)*.6;
       float wf=smoothstep(24.,3.,distance(vP.xz,uPool))*step(uLevel,1.);fo+=wf*smoothstep(.3,.62,f2+fn*.35);
       c=mix(c,vec3(.86,.93,.95)*(L*.36),clamp(fo,0.,1.)*.88);
       if(uGlow>0.&&uDay<.35){float g=smoothstep(.6,.85,f2)*smoothstep(3.,.2,dep);c+=vec3(.02,.5,.62)*g*(1.-uDay*2.8)*.7;}
       c=applyFog(c,uCam,V,dist);float edge=smoothstep(0.,.10,(scZ-myZ)*k);
       gl_FragColor=vec4(min(c,vec3(60.)),edge);}`;
    this.mk = (level, wk) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, uLevel: { value: level }, uWaveK: { value: wk } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    // 방사형 격자
    const P = [], I = [], RN = PHONE ? 76 : 130, SN = PHONE ? 88 : 160; P.push(0, 0, 0); for (let r = 1; r <= RN; r++) { const R = (PHONE ? 1.35 : .8) * r + Math.pow(r / RN, 5.5) * 7000; for (let s = 0; s < SN; s++) { const a = s / SN * 6.28318; P.push(Math.cos(a) * R, 0, Math.sin(a) * R); } }
    for (let s = 0; s < SN; s++) I.push(0, 1 + (s + 1) % SN, 1 + s); for (let r = 0; r < RN - 1; r++) for (let s = 0; s < SN; s++) { const a = 1 + r * SN + s, b = 1 + r * SN + (s + 1) % SN; I.push(a, b, a + SN, b, b + SN, a + SN); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.sea = new THREE.Mesh(g, this.mk(0, 1)); this.sea.frustumCulled = false; this.sea.renderOrder = 1; pipe.waterScene.add(this.sea);
    const L = world.info.upperLake; const g2 = new THREE.CircleGeometry(128, 72, 0, 6.2832); g2.rotateX(-Math.PI / 2); this.lake = new THREE.Mesh(g2, this.mk(L.y, .0)); this.lake.position.set(L.x, L.y, L.z); this.lake.renderOrder = 2; pipe.waterScene.add(this.lake);
    this.lake.onBeforeRender = () => { };
    // 폭포
    const fd = new THREE.Vector2(.62, .785); let lip = 0; const P0 = [-112, -186]; for (; lip < 70; lip += .5) if (world.height(P0[0] + fd.x * lip, P0[1] + fd.y * lip) < 69) break; const at = (s, y) => new THREE.Vector3(P0[0] + fd.x * s, y, P0[1] + fd.y * s); this.lip = at(lip, 73);
    const pts = [at(lip - 26, 74.02), at(lip - 14, 73.95), at(lip - 6, 73.85), at(lip - 1.5, 73.5), at(lip + 1.0, 71.6), at(lip + 2.8, 64), at(lip + 4.6, 46), at(lip + 6.0, 24), at(lip + 7.2, 0), at(lip + 7.6, -2.5)]; this.pool = at(lip + 8, 0); const cv = new THREE.CatmullRomCurve3(pts); const VP = [], VU = [], VI = []; const NS = 90, NW = 14; const side = new THREE.Vector3(.785, 0, -.62);
    for (let i = 0; i <= NS; i++) { const p = cv.getPoint(i / NS); const w = 7.4 + (i / NS) * 4.5; for (let j = 0; j <= NW; j++) { const u = j / NW * 2 - 1; const bul = (1 - u * u) * (i / NS > .35 ? 1.6 : 0); VP.push(p.x + side.x * u * w + bul * .7, p.y - (i / NS < .35 ? 0 : 0), p.z + side.z * u * w + bul * .7); VU.push(u, i / NS); } }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NW; j++) { const a = i * (NW + 1) + j; VI.push(a, a + 1, a + NW + 1, a + 1, a + NW + 2, a + NW + 1); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(VP, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(VU, 2)); fg.setIndex(VI);
    this.fall = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `${GLSL_COMMON} varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec3 p=position;float n=texture2D(uNoise,vec2(uv.x*.3,uv.y*1.5-uTime*.32)).r-.5;p.xz+=vec2(.7)*n*2.2*smoothstep(.4,.6,uv.y);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `${GLSL_COMMON}${DEP} varying vec2 vU;varying vec3 vP;void main(){float sd=linZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r);float z=-(viewMatrix*vec4(vP,1.)).z;if(sd<z-.05)discard;vec3 V=vP-uCam;float d=length(V);V/=d;float sp=mix(.12,1.,smoothstep(.36,.5,vU.y));float s=vP.y*.03;
        float a=texture2D(uNoise,vec2(vU.x*1.5+.1,s+uTime*.42*sp)).g,b=texture2D(uNoise,vec2(vU.x*3.7,s*2.3+uTime*.71*sp)).r,c=texture2D(uNoise,vec2(vU.x*8.,s*3.+uTime*1.05*sp)).b;float n=a*.5+b*.35+c*.3;float fallk=smoothstep(.36,.46,vU.y);
        vec3 L=uSunCol*max(uSunDir.y,.05)*.62*cloudShadow(vP)+skyPano(vec3(0.,1.,0.),6.).rgb*.95;vec3 col=mix(vec3(.10,.34,.38),vec3(.93,.98,1.),smoothstep(.34,.72,n+fallk*.12))*L*.75;float e=smoothstep(1.,.72,abs(vU.x)+(.5-a)*.35);float al=e*mix(.35,smoothstep(.22,.62,n+.10)*.96,fallk);col=applyFog(col,uCam,V,d);gl_FragColor=vec4(col,al*smoothstep(0.,.4,sd-z));}` }));
    U.uPool.value.set(this.pool.x, this.pool.z); this.fall.frustumCulled = false; this.fall.renderOrder = 3; pipe.waterScene.add(this.fall);
  }
  update(cam) { this.U.tScene.value = this.pipe.rtS.texture; for (const m of [this.sea, this.lake]) m.material.uniforms.tScene.value = this.pipe.rtS.texture; this.U.uSteps.value = this.pipe.q.ssr; this.sea.position.set(Math.round(cam.x / 4) * 4, 0, Math.round(cam.z / 4) * 4); this.lake.visible = Math.hypot(cam.x + 165, cam.z + 235) < 900 && cam.y > 40; }
}
