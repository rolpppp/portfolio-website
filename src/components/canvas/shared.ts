import * as THREE from "three";

const lin = (hex: string, k = 1) => {
  const c = new THREE.Color(hex);
  return `vec3(${(c.r * k).toFixed(5)},${(c.g * k).toFixed(5)},${(c.b * k).toFixed(5)})`;
};

/** One set of uniform objects, shared by reference across every material. */
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uMist: { value: 0.4 },
  uUnder: { value: 0 },
  uLamp: { value: 0 },
  uScan: { value: 0 },
  uLot: { value: -1 }, uHover: { value: -1 }, uReveal: { value: 0 }, uDone: { value: [0, 0, 0, 0] },
  uRain: { value: 0 }, uTurb: { value: 0 }, uFlow: { value: new THREE.Vector2(1, 1) }, uMains: { value: 0 },
  uAim: { value: new THREE.Vector3(0, 0, -1) }, uRay: { value: new THREE.Vector3(0, 0, -1) }, uPoke: { value: 0 }, uNarrow: { value: 0 },
  uSize: { value: 900 },
  /** Baked at start: contact shade (R), footpaths (G), lamp light (B) around the town. */
  uTown: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) as THREE.Texture },
  uLook: { value: new THREE.Vector3(0, 0, -1) },
  uSun: { value: new THREE.Vector3(-0.2, 0.15, -0.95).normalize() },
  uMoon: { value: new THREE.Vector3(0.2, 0.2, -1).normalize() },
};

export const LAMPS = 12;
export const lampPositions = Array.from({ length: LAMPS }, () => new THREE.Vector3(0, -50, 0));

export const common = /* glsl */ `
#define CHAR ${lin("#0E1214")}
#define SLATE ${lin("#1C262B")}
#define FOREST ${lin("#182B24")}
#define MOSS ${lin("#2C4438")}
#define TEAL ${lin("#1A4348")}
#define ABYSS ${lin("#08141A")}
#define AMBER ${lin("#D9A05B")}
#define PAPER ${lin("#F2EFE9")}
#define STONE ${lin("#9BA4A8")}
uniform float uTime, uNight, uMist, uUnder, uLamp, uNarrow, uRain, uTurb, uPoke; uniform vec3 uAim, uRay; uniform vec2 uFlow;
uniform vec3 uSun, uMoon, uLook; uniform sampler2D uTown;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }

vec3 townAt(vec2 p){ vec2 u=vec2((p.x+48.)/80.,(-66.-p.y)/40.); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec3(0); return texture2D(uTown,vec2(u.x,1.-u.y)).rgb; }
float lampsOn(){ return smoothstep(.10,.30,uNight); }
vec3 skyC(vec3 d,float clouds){
  float y=max(d.y,0.);
  vec2 az=normalize(d.xz+1e-5);
  float s=max(dot(az,normalize(uSun.xz)),0.);
  vec2 cp=vec2(atan(az.x,-az.y)*2.4+uTime*.003,y*15.+2.);
  cp+=vec2(fbm(cp*1.7+3.),fbm(cp*1.3+9.))*vec2(.55,.8);
  float c=fbm(cp), c2=fbm(cp+vec2(-.05,-.30));
  float strat=smoothstep(.44,.74,c)*smoothstep(.52,.05,y);
  strat*=clouds; float rim=clamp((c-c2)*3.2,0.,1.)*strat;
  vec3 dusk=mix(mix(SLATE,STONE,.24),CHAR*1.1,smoothstep(0.,.42,y));
  dusk+=AMBER*exp(-y*13.)*(.025+.50*pow(s,9.));
  dusk+=mix(AMBER,STONE,.6)*exp(-y*4.5)*pow(s,4.)*.09;
  dusk=mix(dusk,mix(SLATE*.9,AMBER,.26*pow(s,8.)*exp(-y*5.)),strat*.62);
  dusk+=mix(AMBER,STONE,.25)*exp(-y*8.)*.075*(.35+.65*s);
  dusk=mix(dusk,dusk+TEAL*.35,smoothstep(.02,.35,y)*(1.-pow(s,6.)));
  dusk+=mix(AMBER,PAPER,.25)*rim*(.05+.55*pow(s,5.))*exp(-y*3.);
  dusk+=mix(AMBER,PAPER,.35)*pow(max(dot(d,uSun),0.),220.)*.55+AMBER*pow(max(dot(d,uSun),0.),26.)*.16;
  vec3 night=mix(mix(SLATE,TEAL,.22)*.74,ABYSS*.72,smoothstep(0.,.36,y));
  float m=max(dot(d,uMoon),0.);
  night+=STONE*(pow(m,900.)*.0+pow(m,60.)*.11+pow(m,9.)*.045);
  night=mix(night,SLATE*.5+STONE*pow(m,24.)*.10,strat*.5);
  night+=AMBER*.035*exp(-y*26.)*pow(s,2.);
  return mix(dusk,night,uNight);
}
vec3 sky(vec3 d){ return skyC(d,1.); }
vec3 deep(vec3 d,float y){
  vec3 c=mix(mix(TEAL,STONE,.06)*1.45,ABYSS*.72,smoothstep(-1.,-21.,y));
  return c*(1.+1.5*pow(max(d.y,0.),2.)*smoothstep(-26.,-2.,y))*mix(1.,.38,smoothstep(.12,-.55,d.y));
}
vec3 air(vec3 col,vec3 wp){
  vec3 v=wp-cameraPosition; float d=length(v); vec3 dir=v/max(d,1e-4);
  if(uUnder>.5) return mix(deep(dir,cameraPosition.y),col,exp(-pow(d*mix(.040,.050,uLamp),1.25)));
  float b=.21, k=dir.y*b; k=abs(k)<1e-4?1e-4:k;
  float hz=uMist*exp(-cameraPosition.y*b)*(1.-exp(-min(d*k,60.)))/k;
  hz*=.15+1.7*smoothstep(.25,.75,fbm(wp.xz*.06+uTime*vec2(.006,.002)));
  float f=1.-exp(-pow(d*.0066,1.9));
  float s=max(dot(normalize(dir.xz),normalize(uSun.xz)),0.);
  float low=smoothstep(-.20,.0,dir.y);
  vec3 cool=mix(mix(SLATE,STONE,.26),SLATE*.8,uNight);
  vec3 haze=mix(cool*.8,skyC(vec3(dir.x,.012,dir.z),0.),low);
  vec3 fogc=cool*(.75+.5*low)+AMBER*.10*pow(s,10.)*low*(1.-uNight);
  fogc=mix(fogc,haze,f);
  return mix(haze,mix(fogc,col,exp(-clamp(hz,0.,30.))),1.-f);
}
vec3 lampLight(vec3 wp,vec3 n){
  vec3 L=cameraPosition+vec3(1.6,2.6,.4)-wp; float d=length(L); L/=d;
  float q=dot(normalize(wp-cameraPosition),uAim); float cone=mix(smoothstep(.70,.985,q),max(smoothstep(.930,.992,q)*1.25,.20*smoothstep(.55,.95,q)),uNarrow);
  return vec3(.80,.95,.90)*max(dot(n,L)*.8+.2,0.)*cone*uLamp*7./(1.+d*d*.055);
}
float caustic(vec2 p){
  float t=uTime*.35; vec2 q=p*.55; float c=0.;
  for(int i=0;i<3;i++){ q+=vec2(sin(q.y*1.7+t),cos(q.x*1.5-t*.8))*.55; c+=1./(1.+22.*abs(sin(q.x+q.y+t*.6)*cos(q.x*.7-q.y))); q=q*1.35+3.1; }
  return pow(c/3.,1.7)*2.6;
}
vec4 done(vec3 c,float a){ return vec4(max(c,0.),a); }
`;

export const worldVert = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI;
#ifdef USE_INSTANCING
attribute float aSeed;
#endif
void main(){
  vec4 p=vec4(position,1.); vec3 n=normal; vUv=uv; vI=0.;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vI=aSeed;
  #endif
  vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

export function shader(fragmentShader: string, opts: THREE.ShaderMaterialParameters = {}, extra: Record<string, THREE.IUniform> = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: worldVert,
    ...opts,
    fragmentShader: common + "varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI;\n" + fragmentShader,
    uniforms: { ...U, ...extra },
  });
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Joins simple geometries (position, normal, uv) into one. */
export function merge(parts: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const g0 of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    g0.dispose(); g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

const _o = new THREE.Object3D();
export type Placement = { x: number; y: number; z: number; ry?: number; rx?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number; seed?: number };
export function instances(geometry: THREE.BufferGeometry, material: THREE.Material, list: Placement[]) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
  mesh.count = list.length;
  const seeds = new Float32Array(Math.max(1, list.length));
  list.forEach((p, i) => {
    _o.position.set(p.x, p.y, p.z);
    _o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, "YXZ");
    const s = p.s ?? 1;
    _o.scale.set(s * (p.sx ?? 1), s * (p.sy ?? 1), s * (p.sz ?? 1));
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix); seeds[i] = p.seed ?? (i * 0.618) % 1;
  });
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false;
  return mesh;
}

export const small = () => typeof window !== "undefined" && Math.min(innerWidth, innerHeight) < 600;
