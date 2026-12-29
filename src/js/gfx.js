// 렌더러 핵심: 공용 유니폼, 재질 패치(캐스케이드 그림자·숲 차폐·투과광), HDR 파이프라인과 후처리
import * as THREE from 'three';

export const G = {   // 모든 셰이더가 공유하는 유니폼
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(.4, .6, .3) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uDay: { value: 1 },
  uWind: { value: new THREE.Vector3(1, .3, .5) }, uCam: { value: new THREE.Vector3() }, uHeight: { value: null }, uNormalT: { value: null }, uCtrl: { value: null }, uCanopy: { value: null },
  uNoise: { value: null }, uPano: { value: null }, uFog: { value: new THREE.Vector4(.0009, .012, .00016, 0) }, uWet: { value: 0 }, uRain: { value: 0 }, uCloud: { value: .42 },
  uCloudOff: { value: new THREE.Vector2() }, uCasc: { value: new THREE.Vector4(24, 120, 0, 0) }, uAmb: { value: 1 }, uUnder: { value: 0 }, uGlow: { value: 0 },
  uPush: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uFogTint: { value: new THREE.Color(1, 1, 1) }, uTSh: { value: null }, uSoft: { value: 1 },
};

export const GLSL_COMMON = /* glsl */`
uniform float uTime,uDay,uWet,uRain,uCloud,uAmb,uUnder,uGlow; uniform vec3 uSunDir,uSunCol,uWind,uCam,uFogTint; uniform vec4 uFog,uCasc; uniform vec2 uCloudOff;
uniform float uSoft; uniform highp sampler2D uHeight,uTSh; uniform sampler2D uNormalT,uCtrl,uCanopy,uNoise,uPano;
#define WORLD 2048.
float hash12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 hash22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
float hAt(vec2 xz){vec2 g=clamp(xz+1024.,vec2(0.),vec2(2047.999));ivec2 i=ivec2(g);vec2 f=g-vec2(i);
 float a=texelFetch(uHeight,i,0).r,b=texelFetch(uHeight,min(i+ivec2(1,0),ivec2(2048)),0).r,c=texelFetch(uHeight,min(i+ivec2(0,1),ivec2(2048)),0).r,d=texelFetch(uHeight,min(i+ivec2(1,1),ivec2(2048)),0).r;
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec2 wuv(vec2 xz){return (xz+1024.)/WORLD;}
vec2 panoUV(vec3 d){float el=asin(clamp(d.y,0.,1.));return vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(el/1.5707963));}
vec4 skyPano(vec3 d,float lod){vec2 u=panoUV(d);u.y=clamp(u.y,.004,.996);return textureLod(uPano,u,lod);}
vec3 fogColor(vec3 rd){vec3 d=normalize(vec3(rd.x,clamp(rd.y,.0,1.)*.5+.045,rd.z));vec3 c=skyPano(d,5.).rgb;
 float s=max(dot(rd,uSunDir),0.);return (c*.92+uSunCol*(.012*pow(s,6.)+.05*pow(s,48.)))*uFogTint;}
float fogAmount(vec3 ro,vec3 rd,float dist){float b=uFog.y;float k=rd.y*b;float f=abs(k)<1e-5?dist:(1.-exp(-clamp(dist*k,-40.,40.)))/k;
 float n=uFog.x*exp(-b*max(ro.y,-2.))*f;return 1.-exp(-(n+dist*uFog.z));}
vec3 applyFog(vec3 c,vec3 ro,vec3 rd,float dist){if(uUnder>.5){float dp=(uUnder-1.)*100.,dq=max(dp-rd.y*dist,0.),lt=.11+uDay*1.6;
  vec3 w=mix(vec3(.008,.088,.128),vec3(.0014,.010,.032),smoothstep(0.,50.,dp-rd.y*12.))*lt;w*=.42+.95*smoothstep(-.7,1.,rd.y);
  float sh=0.;if(uSunDir.y>.05&&uDay>.1){vec2 sl=uSunDir.xz/max(uSunDir.y,.35)*.7;for(int i=0;i<6;i++){float t=(float(i)+.5)/6.*min(dist,44.);vec3 p=ro+rd*t;float y=max(dp-rd.y*t,0.);vec2 u=(p.xz+sl*y)*.038+uTime*vec2(.005,.0035);float n=textureLod(uNoise,u,0.).g*textureLod(uNoise,u*1.7-uTime*.004,0.).r;sh+=pow(clamp(n*2.3-.30,0.,1.),3.)*exp(-y*.05);}sh*=uDay*(1.-exp(-dist*.05))*(.5+.5*smoothstep(-.4,.7,rd.y));}
  vec3 cc=c*exp(-dq*vec3(.020,.009,.006))*vec3(.92,1.02,1.02);return mix(w,cc,exp(-dist*vec3(.046,.0215,.0185)))+vec3(.10,.40,.44)*sh*.34;}
 return mix(c,fogColor(rd),fogAmount(ro,rd,dist));}
float terrSh(vec3 p){vec2 u=wuv(p.xz);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 1.;float h=textureLod(uTSh,u,0.).r;return smoothstep(-1.5,7.,p.y-h);}
float cloudShadow(vec3 p){vec2 q=(p.xz+uSunDir.xz/max(uSunDir.y,.12)*(900.-p.y))/5200.+uCloudOff;float n=textureLod(uNoise,q,1.).r*.7+textureLod(uNoise,q*3.1+.3,1.).r*.3;
 return 1.-smoothstep(.62-uCloud*.5,.86-uCloud*.5,n)*.66;}
`;
export const GLSL_WIND = /* glsl */`
vec3 windAt(vec3 p,float t){vec2 q=p.xz*.011-uWind.xy*t*.07;float g=textureLod(uNoise,q,0.).r;float g2=textureLod(uNoise,q*3.7+.4,0.).b;
 float a=uWind.z*(.25+1.9*g*g);return vec3(uWind.x*a*(.7+.6*sin(t*1.9+g2*9.)),0.,uWind.y*a*(.7+.6*sin(t*1.7+g2*11.)));}
`;

const SOFT = /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
const vec2 PD[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float pcss(sampler2D m,vec2 sz,float bias,vec4 sc,float range,float amp,vec2 fc){ vec3 c=sc.xyz/sc.w; c.z+=bias; if(c.z>1.||c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;
 float a=fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715))))*6.2831; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 px=1./sz; float sr=max(2.5,.55/range*sz.x*amp); float b=0.,n=0.;
 for(int i=0;i<6;i++){float d=unpackRGBAToDepth(texture2D(m,c.xy+R*PD[i*2]*px*sr));if(d<c.z){b+=d;n+=1.;}} if(n<.5)return 1.; float dz=(c.z-b/n)*899.; float r=clamp(dz*.030/range*sz.x*amp,1.1,sr*1.6); float s=0.;
 for(int i=0;i<12;i++)s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+R*PD[i]*px*r))); return s/12.; }
#endif
`;
const DIR_BLOCK = /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 { getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  float vz=length(vWP-uCam); float sh=1.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
   if(receiveShadow){
    vec2 a=abs(vDirectionalShadowCoord[0].xy*2.-1.); float na=max(a.x,a.y);
    vec2 b=abs(vDirectionalShadowCoord[1].xy*2.-1.); float nb=max(b.x,b.y);
    DirectionalLightShadow ds;
    float kn=smoothstep(.98,.82,na), kf=smoothstep(.98,.86,nb);
    float s1=1.,s2=1.;
    if(kn<1.&&kf>0.){ds=directionalLightShadows[1];s2=mix(1.,getShadow(directionalShadowMap[1],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[1]),kf);}
    if(kn>0.){ds=directionalLightShadows[0];s1=uSoft>.5?pcss(directionalShadowMap[0],ds.shadowMapSize,ds.shadowBias,vDirectionalShadowCoord[0],48.,1.,gl_FragCoord.xy):getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);}
    sh=mix(s2,s1,kn); FARSHADOW
   }
  #endif
  sh*=cloudShadow(vWP)*terrSh(vWP);
  directLight.color*=sh; gShadow=sh;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
 }
#endif
`;
const LFB = THREE.ShaderChunk.lights_fragment_begin;
const i0 = LFB.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), i1 = LFB.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
const LIGHTS = (far) => LFB.slice(0, i0) + DIR_BLOCK.replace('FARSHADOW', far ? 'float cn=textureLod(uCanopy,wuv(vWP.xz+uSunDir.xz/max(uSunDir.y,.25)*7.),0.).r; sh*=mix(mix(1.,.42,smoothstep(.12,.75,cn)),1.,max(kf,kn));' : '') + LFB.slice(i1);

/* 모든 게임 재질은 이 함수를 거친다 */
export function patch(mat, o = {}) {
  const extra = o.uniforms || {};
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    if (o.keepPrev && prev) prev(s, r);
    Object.assign(s.uniforms, G, extra);
    let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <common>', '#include <common>\n' + GLSL_COMMON + GLSL_WIND + 'varying vec3 vWP;\n' + (o.vHead || ''));
    if (o.vNormal) v = v.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.vNormal);
    if (o.vMain) v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vMain);
    v = v.replace('#include <project_vertex>', `
      vec4 wp_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       wp_=instanceMatrix*wp_;
      #endif
      wp_=modelMatrix*wp_; ${o.vWorld || ''}
      vWP=wp_.xyz; vec4 mvPosition=viewMatrix*wp_; gl_Position=projectionMatrix*mvPosition;`);
    v = v.replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP)||defined(DISTANCE)||defined(USE_SHADOWMAP)||defined(USE_TRANSMISSION)||NUM_SPOT_LIGHT_COORDS>0\n vec4 worldPosition=wp_;\n#endif');
    f = f.replace('#include <common>', '#include <common>\n' + GLSL_COMMON + 'varying vec3 vWP; float gShadow=1.;\n' + (o.fHead || ''));
    if (o.fMap) f = f.replace('#include <map_fragment>', o.fMap);
    if (o.fColor) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fRough) f = f.replace('#include <roughnessmap_fragment>', o.fRough);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', o.fNormal);
    if (o.fEmis) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.fEmis);
    f = f.replace('#include <lights_fragment_begin>', LIGHTS(o.far)); f = f.replace('void main() {', SOFT + 'void main() {');
    f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float cn=textureLod(uCanopy,wuv(vWP.xz),0.).r; float gh=hAt(vWP.xz); float hh=vWP.y-gh; float occ=mix(1.,.66,smoothstep(.1,.85,cn)*smoothstep(26.,4.,hh))*uAmb; { vec3 wn_=inverseTransformDirection(normal,viewMatrix); float bn=clamp(.5-wn_.y*.5,0.,1.)*.75+.18; reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*vec3(.30,.27,.15)*bn*max(uSunDir.y,.12)*exp(-max(hh,0.)*.16)*terrSh(vWP)*mix(.32,.09,smoothstep(.1,.8,cn)); }
        reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ; ${o.fLight || ''} }`);
    f = f.replace('#include <tonemapping_fragment>', o.fEnd || '').replace('#include <colorspace_fragment>', '').replace('#include <dithering_fragment>', '');
    s.vertexShader = v; s.fragmentShader = f;
  };
  const key = 'g' + (o.key || '') + (o.far ? 'f' : ''); mat.customProgramCacheKey = () => key;
  return mat;
}
/* 그림자용 깊이 재질 (바람/인스턴스 변형 동일 적용) */
export function depthMat(o = {}, map, alphaTest = 0) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: map || null, alphaTest, side: o.side ?? THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_COMMON + GLSL_WIND + 'varying vec3 vWP;\n' + (o.vHead || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 objectNormal=vec3(0.,1.,0.);\n' + (o.vMain || ''))
      .replace('#include <project_vertex>', `vec4 wp_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       wp_=instanceMatrix*wp_;
      #endif
      wp_=modelMatrix*wp_; ${o.vWorld || ''}
      vWP=wp_.xyz; vec4 mvPosition=viewMatrix*wp_; gl_Position=projectionMatrix*mvPosition;`);
    if (o.fDepth) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_COMMON + 'varying vec3 vWP;\n' + (o.fHead || '')).replace('#include <map_fragment>', o.fDepth);
  };
  const key = 'd' + (o.key || ''); m.customProgramCacheKey = () => key;
  return m;
}

export const QUALITY = {
  p1: { phone: true, name: '가볍게', scale: .62, cap: 1.25, msaa: 0, shadow: 768, shadowFar: 512, ao: false, soft: 0, mb: 0, rays: false, ssr: 0, grass: .16, veg: .35, tree0: 7, tree1: 32, bloom: true, fur: .3, lod: .75 },
  p2: { phone: true, name: '보통', scale: .72, cap: 1.5, msaa: 0, shadow: 1024, shadowFar: 768, ao: false, soft: 0, mb: 0, rays: false, ssr: 0, grass: .28, veg: .5, tree0: 10, tree1: 44, bloom: true, fur: .5, lod: .85 },
  p3: { phone: true, name: '선명하게', scale: .9, cap: 1.75, msaa: 0, shadow: 1536, shadowFar: 1024, ao: false, soft: 0, mb: 0, rays: true, ssr: 0, grass: .45, veg: .7, tree0: 15, tree1: 58, bloom: true, fur: .8, lod: 1 },
  low: { name: '낮음', scale: .7, msaa: 0, shadow: 1024, shadowFar: 1024, ao: false, soft: 0, mb: 0, rays: false, ssr: 0, grass: .35, veg: .55, tree0: 14, tree1: 55, bloom: true },
  mid: { name: '중간', scale: .85, msaa: 2, shadow: 2048, shadowFar: 1024, ao: true, soft: 1, mb: 0, rays: true, ssr: 12, grass: .65, veg: .8, tree0: 20, tree1: 75, bloom: true },
  high: { name: '높음', scale: 1, msaa: 4, shadow: 2048, shadowFar: 2048, ao: true, soft: 1, mb: 1, rays: true, ssr: 18, grass: 1, veg: 1, tree0: 26, tree1: 100, bloom: true },
  ultra: { name: '울트라', scale: 1.25, msaa: 4, shadow: 4096, shadowFar: 4096, ao: true, soft: 1, mb: 1, rays: true, ssr: 28, grass: 1.5, veg: 1.25, tree0: 42, tree1: 140, bloom: true },
};

const FSV = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
class FS {
  constructor(frag, uniforms, opts = {}) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...opts });
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m); this.u = this.mat.uniforms;
  }
  render(r, target) { r.setRenderTarget(target); r.render(this.scene, this.cam); }
}
export { FS };

const DEPTH_FN = /* glsl */`
uniform highp sampler2D tDepth; uniform mat4 uInvProj,uInvView; uniform vec2 uNF;
float linZ(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
vec3 viewPos(vec2 uv,float d){vec4 p=uInvProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
`;

export class Pipeline {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.q = QUALITY.high; this.dyn = 1; this.fx = { uExpo: { value: 1 }, uHurt: { value: 0 }, uSat: { value: 1.04 }, uUnderF: { value: 0 }, uFlash: { value: 0 }, uFocus: { value: 0 }, uPoison: { value: 0 } };
    this.dep = { tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2(.1, 100) }, uProj: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() } };
    this.waterScene = new THREE.Scene(); this.fxScene = new THREE.Scene();
    const D = this.dep;
    this.ao = new FS(`varying vec2 vUv;${DEPTH_FN} uniform vec2 uRes; uniform mat4 uProj; uniform vec3 uSunV; uniform float uCS;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      vec3 P(vec2 u){return viewPos(u,texture2D(tDepth,u).r);}
      void main(){float d=texture2D(tDepth,vUv).r;if(d>=.99999){gl_FragColor=vec4(1.,1.,1.,1.);return;}
       vec3 p=viewPos(vUv,d);vec2 px=1./uRes; vec3 a1=P(vUv+vec2(px.x,0.))-p,a2=p-P(vUv-vec2(px.x,0.)),b1=P(vUv+vec2(0.,px.y))-p,b2=p-P(vUv-vec2(0.,px.y));
       vec3 n=normalize(cross(abs(a1.z)<abs(a2.z)?a1:a2,abs(b1.z)<abs(b2.z)?b1:b2)); float j=ign(gl_FragCoord.xy),j2=ign(gl_FragCoord.yx+3.7); float as=uRes.y/uRes.x; float k=uProj[1][1]*.5/(-p.z);
       float R1=mix(.42,1.6,smoothstep(3.,50.,-p.z)),R2=R1*4.5; float o1=0.,o2=0.; float a=j*6.2832; float r1=clamp(R1*k,.004,.10),r2=clamp(R2*k,.012,.30);
       for(int i=0;i<6;i++){float f=(float(i)+j2)/6.;float an=a+f*15.7;vec2 dr=vec2(cos(an)*as,sin(an)); vec3 q=P(vUv+dr*r1*f)-p;float l=length(q);o1+=max(dot(q/l,n)-.10,0.)*smoothstep(R1*1.8,R1*.4,l);
        an+=2.4; dr=vec2(cos(an)*as,sin(an)); q=P(vUv+dr*r2*(f*.8+.2))-p;l=length(q);o2+=max(dot(q/l,n)-.13,0.)*smoothstep(R2*1.8,R2*.4,l);}
       float ao=clamp(1.-o1/6.*2.5,0.,1.)*clamp(1.-o2/6.*2.0,0.,1.); ao=pow(ao,1.15);
       float cs=1.; if(uCS>.01&&-p.z<70.){ float L=clamp(-p.z*.05,.10,1.6); float st=L/9.; vec3 q=p+n*(.006+.0016*-p.z); float hit=0.; for(int i=0;i<9;i++){ vec3 r=q+uSunV*st*(float(i)+j); vec4 c=uProj*vec4(r,1.); vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break; float z=viewPos(u,texture2D(tDepth,u).r).z; float dz=z-r.z; if(dz>.004*(-p.z)*.5+.008&&dz<.10+L*.55){hit=1.-float(i)/9.*.5;break;} } cs=1.-hit*smoothstep(70.,45.,-p.z); }
       gl_FragColor=vec4(ao,-p.z,cs,1.);}`, { ...D, uSunV: { value: new THREE.Vector3() }, uCS: { value: 1 } });
    this.aoBlur = new FS(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir; void main(){vec3 c=texture2D(tA,vUv).rgb;vec2 s=c.rb;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec3 t=texture2D(tA,vUv+uDir*float(i)).rgb;float k=exp(-abs(t.g-c.g)/(.03*c.g+.05))*(1.-abs(float(i))*.2);s+=t.rb*k;w+=k;}s/=w;gl_FragColor=vec4(s.x,c.g,s.y,1.);}`, { tA: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.comp = new FS(`varying vec2 vUv;${GLSL_COMMON}${DEPTH_FN} uniform sampler2D tCol,tAO; uniform float uUseAO;
      void main(){vec3 c=texture2D(tCol,vUv).rgb;if(!(c.r+c.g+c.b<1e6))c=vec3(${globalThis.DBG?'9.,0.,9.':'0.'});float d=texture2D(tDepth,vUv).r;
       if(d<.99999){ if(uUseAO>.5){vec3 q=texture2D(tAO,vUv).rgb;float a=q.r;float l=dot(c,vec3(.3,.6,.1));vec3 am=mix(vec3(a),vec3(1.),clamp(l*.30,0.,.42)); am=pow(am,mix(vec3(.86,.96,1.06),vec3(1.),a)); c*=am; float lit=smoothstep(.10,.55,l/(dot(uSunCol,vec3(.3,.6,.1))*.12+.05)); c*=mix(vec3(1.),vec3(.50,.55,.64),(1.-q.b)*lit);}
        vec3 v=viewPos(vUv,d);float dist=length(v);vec3 rd=mat3(uInvView)*(v/dist);c=applyFog(c,uCam,rd,dist);}
       else if(uUnder>.5){vec3 v=viewPos(vUv,.9);c=applyFog(c,uCam,mat3(uInvView)*normalize(v),120.);}
       gl_FragColor=vec4(min(c,vec3(60.)),1.);}`, { ...G, ...D, tCol: { value: null }, tAO: { value: null }, uUseAO: { value: 1 } });
    this.down = new FS(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst;
      vec3 s(vec2 o){vec3 c=texture2D(tA,vUv+o*uPx).rgb;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=max(l-uFirst,0.)/max(l,1e-4);c/=1.+max(c.r,max(c.g,c.b))*.12;}return c;}
      void main(){vec3 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));vec3 b=s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.));gl_FragColor=vec4(a*.125+b*.0625+s(vec2(0.))*.25,1.);}`, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.up = new FS(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; void main(){vec3 c=texture2D(tA,vUv).rgb*4.;c+=(texture2D(tA,vUv+vec2(uPx.x,0.)).rgb+texture2D(tA,vUv-vec2(uPx.x,0.)).rgb+texture2D(tA,vUv+vec2(0.,uPx.y)).rgb+texture2D(tA,vUv-vec2(0.,uPx.y)).rgb)*2.;c+=texture2D(tA,vUv+uPx).rgb+texture2D(tA,vUv-uPx).rgb+texture2D(tA,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tA,vUv-uPx*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/16.,1.);}`,
      { tA: { value: null }, uPx: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.rays = new FS(`varying vec2 vUv;${DEPTH_FN} uniform sampler2D tCol; uniform vec3 uSunSS; void main(){vec2 d=(uSunSS.xy-vUv)*.9/26.;vec2 u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 s=vec3(0.);float w=1.;for(int i=0;i<26;i++){float z=texture2D(tDepth,u).r;if(z>=.99999){vec3 c=texture2D(tCol,u).rgb;s+=min(c,vec3(9.))*w;}u+=d;w*=.955;}gl_FragColor=vec4(s/26.*uSunSS.z,1.);}`, { ...D, tCol: { value: null }, uSunSS: { value: new THREE.Vector3() } });
    this.tone = new FS(`varying vec2 vUv; uniform sampler2D tCol,tBloom,tRays; uniform float uExpo,uHurt,uSat,uFlash,uUnderF,uTime,uFocus,uPoison; uniform vec2 uRes;
      vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
       v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/(4.026069+12.47393);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
       // 펀치 룩
       float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.2));v=l*0.+mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.34*uSat);
       const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(i*v,0.,1.);}
      void main(){vec2 uv=vUv;if(uUnderF>.5)uv+=vec2(sin(uv.y*22.+uTime*2.),cos(uv.x*18.+uTime*1.7))*.0022;
       vec3 c=texture2D(tCol,uv).rgb;vec3 b=texture2D(tBloom,uv).rgb;c=c+b*.055+texture2D(tRays,uv).rgb;c*=uExpo;
       c=agx(c); { float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,c*c*(3.-2.*c),.24); vec3 sh=vec3(.965,1.0,1.055),hi=vec3(1.045,1.004,.935); c*=mix(sh,hi,smoothstep(.12,.72,l)); float mxc=max(c.r,max(c.g,c.b)),mnc=min(c.r,min(c.g,c.b)); float st=(mxc-mnc)/(mxc+1e-3); c=mix(vec3(l),c,1.+.16*(1.-st)); c=clamp(c,0.,1.); }
       vec2 q=vUv-.5;float vg=dot(q,q);c*=1.-vg*.44;c=mix(c,vec3(.32,.01,.0)*(.4+c),clamp(uHurt*(vg*3.4),0.,.85));c=mix(c,vec3(.10,.24,.02)*(.5+c),clamp(uPoison*(vg*3.6+.18),0.,.88));c+=uFlash;
       gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, { tCol: { value: null }, tBloom: { value: null }, tRays: { value: null }, uTime: G.uTime, uRes: D.uRes, ...this.fx });
    this.fxaa = new FS(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uTime,uSharp;
      void main(){vec4 m=texture2D(tA,vUv);float nw=texture2D(tA,vUv+vec2(-1.,-1.)*uPx).a,ne=texture2D(tA,vUv+vec2(1.,-1.)*uPx).a,sw=texture2D(tA,vUv+vec2(-1.,1.)*uPx).a,se=texture2D(tA,vUv+vec2(1.,1.)*uPx).a;
       float lo=min(m.a,min(min(nw,ne),min(sw,se))),hi=max(m.a,max(max(nw,ne),max(sw,se)));vec3 c=m.rgb;
       if(hi-lo>max(.04,hi*.11)){vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se)));float r=max((nw+ne+sw+se)*.03125,.0078);float k=1./(min(abs(d.x),abs(d.y))+r);d=clamp(d*k,-8.,8.)*uPx;
        vec3 a=.5*(texture2D(tA,vUv+d*(1./3.-.5)).rgb+texture2D(tA,vUv+d*(2./3.-.5)).rgb);vec3 b=a*.5+.25*(texture2D(tA,vUv-d*.5).rgb+texture2D(tA,vUv+d*.5).rgb);float l=dot(b,vec3(.299,.587,.114));c=(l<lo||l>hi)?a:b;}
       else{vec3 s=texture2D(tA,vUv+vec2(1.,0.)*uPx).rgb+texture2D(tA,vUv-vec2(1.,0.)*uPx).rgb+texture2D(tA,vUv+vec2(0.,1.)*uPx).rgb+texture2D(tA,vUv-vec2(0.,1.)*uPx).rgb;c=clamp(c+(c-s*.25)*uSharp,0.,1.);}
       float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*.014;
       gl_FragColor=vec4(pow(max(c,0.),vec3(1.)),1.);}`, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uTime: G.uTime, uSharp: { value: .55 } });
    this.mb = new FS(`varying vec2 vUv;${DEPTH_FN} uniform sampler2D tCol; uniform mat4 uPrev; uniform float uK; float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float d=texture2D(tDepth,vUv).r; vec4 w=uInvView*vec4(viewPos(vUv,d),1.); vec4 q=uPrev*w; vec2 u0=q.xy/q.w*.5+.5; vec2 v=(vUv-u0)*uK; float z=linZ(d); v*=smoothstep(4.5,11.,z); float l=length(v); if(l>.035)v*=.035/l; vec3 c=texture2D(tCol,vUv).rgb; if(l<.0006){gl_FragColor=vec4(c,1.);return;} float j=ign(gl_FragCoord.xy); float n=1.; for(int i=0;i<7;i++){vec2 u=vUv+v*((float(i)+j)/7.-.5); float dz=linZ(texture2D(tDepth,u).r); float k=smoothstep(3.,7.,dz); c+=texture2D(tCol,u).rgb*k; n+=k;} gl_FragColor=vec4(c/n,1.);}`, { ...D, tCol: { value: null }, uPrev: { value: new THREE.Matrix4() }, uK: { value: .5 } }); this.pvp = null;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  setQuality(q) { this.q = typeof q === 'string' ? QUALITY[q] || QUALITY.mid : q; this.w = 0; G.uSoft.value = this.q.soft; }
  resize(w, h) {
    const s = this.q.scale * this.dyn * Math.min(devicePixelRatio || 1, this.q.cap || 1.5); const W = Math.max(240, Math.round(w * s)), H = Math.max(180, Math.round(h * s));
    if (W === this.w && H === this.h) return;
    this.w = W; this.h = H; this.r.setPixelRatio(1); { const o = Math.min(devicePixelRatio || 1, this.q.cap || 1.5); this.r.setSize(Math.round(w * o), Math.round(h * o), false); }
    this.rts?.forEach(t => { t.depthTexture?.dispose(); t.dispose(); });
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rtS = rt(W, H, { depthBuffer: true, depthTexture: dt, samples: this.q.msaa }); this.rtC = rt(W, H); this.rtM = rt(this.q.mb ? W : 1, this.q.mb ? H : 1); this.pvp = null;
    this.rtAO = rt(W / 2, H / 2); this.rtAO2 = rt(W / 2, H / 2); this.rtR = rt(W / 4, H / 4); this.rtL = rt(W, H, { type: THREE.UnsignedByteType });
    this.bl = []; for (let i = 0, a = W / 2, b = H / 2; i < 6; i++, a /= 2, b /= 2) this.bl.push(rt(a, b));
    this.rts = [this.rtS, this.rtC, this.rtM, this.rtAO, this.rtAO2, this.rtR, this.rtL, ...this.bl]; this.dep.tDepth.value = dt;
  }
  render(scene, cam, sunVis) {
    const r = this.r, D = this.dep; r.info.reset(); this.timer(true);
    D.uInvProj.value.copy(cam.projectionMatrixInverse); D.uInvView.value.copy(cam.matrixWorld); D.uProj.value.copy(cam.projectionMatrix); D.uView.value.copy(cam.matrixWorldInverse); D.uNF.value.set(cam.near, cam.far); D.uRes.value.set(this.w, this.h);
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.rtS); r.clear(true, true, false); r.render(scene, cam); r.shadowMap.needsUpdate = false;
    if (this.q.ao) {
      this.ao.u.uSunV.value.copy(G.uSunDir.value).transformDirection(cam.matrixWorldInverse); this.ao.u.uCS.value = G.uUnder.value > .5 ? 0 : 1; this.ao.render(r, this.rtAO);
      this.aoBlur.u.tA.value = this.rtAO.texture; this.aoBlur.u.uDir.value.set(2 / this.w, 0); this.aoBlur.render(r, this.rtAO2);
      this.aoBlur.u.tA.value = this.rtAO2.texture; this.aoBlur.u.uDir.value.set(0, 2 / this.h); this.aoBlur.render(r, this.rtAO);
    }
    this.comp.u.tCol.value = this.rtS.texture; this.comp.u.tAO.value = this.rtAO.texture; this.comp.u.uUseAO.value = this.q.ao ? 1 : 0; this.comp.render(r, this.rtC);
    r.setRenderTarget(this.rtC); r.render(this.waterScene, cam); r.render(this.fxScene, cam);
    let out = this.rtC; if (this.q.mb && this.useMB !== false) { _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = cam.matrixWorld.elements, l = this.lcm; const cut = !l || Math.hypot(e[12] - l[12], e[13] - l[13], e[14] - l[14]) > 4 || e[8] * l[8] + e[9] * l[9] + e[10] * l[10] < .93; this.lcm = e.slice(); if (this.pvp && !cut) { this.mb.u.tCol.value = this.rtC.texture; this.mb.u.uPrev.value.copy(this.pvp); this.mb.u.uK.value = this.mbK || .5; this.mb.render(r, this.rtM); out = this.rtM; } (this.pvp ||= new THREE.Matrix4()).copy(_m); }
    // 블룸
    let src = out, W = this.w, H = this.h;
    for (let i = 0; i < this.bl.length; i++) { const u = this.down.u; u.tA.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : .9; this.down.render(r, this.bl[i]); src = this.bl[i]; }
    for (let i = this.bl.length - 1; i > 0; i--) { const u = this.up.u; u.tA.value = this.bl[i].texture; u.uPx.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.up.render(r, this.bl[i - 1]); }
    // 빛줄기
    let rays = this.black;
    if (this.q.rays && sunVis > .01) {
      const p = _v.copy(G.uSunDir.value).multiplyScalar(1000).add(cam.position).project(cam); const front = _v2.copy(G.uSunDir.value).transformDirection(cam.matrixWorldInverse).z < 0;
      const e = Math.max(Math.abs(p.x), Math.abs(p.y)); const k = front ? THREE.MathUtils.smoothstep(2.1 - e, 0, 1.1) * sunVis : 0;
      if (k > .005) { this.rays.u.tCol.value = this.rtS.texture; this.rays.u.uSunSS.value.set(p.x * .5 + .5, p.y * .5 + .5, k * .115); this.rays.render(r, this.rtR); rays = this.rtR.texture; }
    }
    const t = this.tone.u; t.tCol.value = out.texture; t.tBloom.value = this.bl[0].texture; t.tRays.value = rays; t.uUnderF.value = G.uUnder.value; this.tone.render(r, this.rtL);
    this.fxaa.u.tA.value = this.rtL.texture; this.fxaa.u.uPx.value.set(1 / this.w, 1 / this.h); this.fxaa.render(r, null); this.timer(false);
  }
  /* 셰이더를 한꺼번에 맡기고 다 될 때까지 기다린다(드라이버가 병렬로 컴파일) */
  async warm(scene, cam, onp = () => { }) {
    const r = this.r, keep = r.getRenderTarget(); scene.updateMatrixWorld(true); r.setRenderTarget(this.rtS); r.compile(scene, cam); await new Promise(q => setTimeout(q, 0));
    // 그림자용 재질
    const back = [], dm = this.dm0 ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; scene.traverse(o => { if (!o.isMesh || !o.material) return; back.push([o, o.material]); if (o.castShadow && !Array.isArray(o.material)) { const d = o.customDepthMaterial; if (d) { d.side = o.material.shadowSide ?? SIDE[o.material.side]; o.material = d; } else { const s = o.material.shadowSide ?? SIDE[o.material.side]; o.material = (this.dms ||= {})[s] ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: s }); } } }); try { r.compile(scene, cam); } finally { for (const [o, m] of back) o.material = m; }
    r.setRenderTarget(this.rtC); r.compile(this.waterScene, cam); r.compile(this.fxScene, cam); for (const f of [this.ao, this.aoBlur, this.comp, this.down, this.up, this.rays, this.tone, this.fxaa, this.mb]) r.compile(f.scene, f.cam); r.setRenderTarget(keep);
    const L = [...r.info.programs], t0 = performance.now(); for (; ;) { const n = L.filter(p => p.isReady()).length; onp(n / L.length); if (n >= L.length || performance.now() - t0 > 20000) break; await new Promise(q => setTimeout(q, 16)); } return L.length;
  }
  timer(on) { // GPU 프레임 시간
    const gl = this.gl ||= this.r.getContext(); if (this.tq === undefined) { this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; this.tc = 0; } const E = this.tq; if (!E) return; if (on) { if (this.qy && !this.qa) { if (gl.getQueryParameter(this.qy, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(E.GPU_DISJOINT_EXT)) { const m = gl.getQueryParameter(this.qy, gl.QUERY_RESULT) / 1e6; if (m > .05 && m < 200) this.gpuMs = this.gpuMs ? this.gpuMs * .8 + m * .2 : m; } gl.deleteQuery(this.qy); this.qy = null; } } if (!this.qy && this.tc++ % 6 === 0) { this.qy = gl.createQuery(); gl.beginQuery(E.TIME_ELAPSED_EXT, this.qy); this.qa = true; } } else if (this.qa) { gl.endQuery(E.TIME_ELAPSED_EXT); this.qa = false; }
  }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
