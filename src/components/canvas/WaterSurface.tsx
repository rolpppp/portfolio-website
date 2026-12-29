"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { LAMPS, lampPositions, shader, small } from "./shared";
import { depthGlsl, P } from "./Pipeline";
import { over, zone } from "./zones";
import { terrainMaps } from "./RidgeTerrain";

const frag = /* glsl */ `
${depthGlsl}
uniform vec3 uLamps[${LAMPS}]; uniform sampler2D uHeight;
vec3 waveN(vec2 p,float d){
  float t=uTime, far=exp(-d*.010);
  vec2 g=vec2(0);
  g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*.55+t*.55)*.016;
  g+=vec2(-.35,.94)*cos(dot(p,vec2(-.35,.94))*.9+t*.7)*.018;
  float e=.12;
  for(int i=0;i<3;i++){ float k=i==0?.7:i==1?2.1:5.6; vec2 o=t*vec2(.16,.10)*(i==1?-1.4:1.);
    float a=vn(p*k+o), b=vn((p+vec2(e,0))*k+o), c=vn((p+vec2(0,e))*k+o);
    g+=vec2(a-b,a-c)*(i==0?.24:i==1?.15:.075)*(i==0?1.:far); }
  return normalize(vec3(g.x,1.,g.y));
}
float hAt(vec2 t){ vec4 h=texture2D(uHeight,(t+.5)/512.); return (h.r*65280.+h.g*255.)/65535.*52.-12.; }
float bedAt(vec2 uv){ vec2 p=uv*512.-.5,i=floor(p),f=fract(p); // R and G hold one 16-bit value, so filter after decoding
  return mix(mix(hAt(i),hAt(i+vec2(1,0)),f.x),mix(hAt(i+vec2(0,1)),hAt(i+vec2(1,1)),f.x),f.y); }
// March the reflected ray through the depth of the drawn scene
vec4 mirror(vec3 p,vec3 r){
  float t=.25*(.7+.6*h21(gl_FragCoord.xy)), last=0.;
  for(int i=0;i<STEPS;i++){
    vec4 q=uProj*viewMatrix*vec4(p+r*t,1.); if(q.w<=0.) break;
    vec2 u=q.xy/q.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break;
    float z=viewZ(u), df=q.w-z;
    if(df>0.&&df<(t-last)*1.6+.35&&z<200.){ vec2 e=smoothstep(vec2(0),vec2(.09),u)*smoothstep(vec2(0),vec2(.09),1.-u); return vec4(min(textureLod(uScene,u,0.).rgb,vec3(4.)),e.x*e.y*smoothstep(48.,22.,t)); }
    last=t; t=t*GROW+.10;
  }
  return vec4(0);
}
void main(){
  vec3 V=cameraPosition-vW; float d=length(V); V/=d;
  vec3 n=waveN(vW.xz,d);
  if(uUnder>.5){
    // From below: Snell's window, bright overhead and mirror-dark beyond it
    float up=max(dot(-V,normalize(n*vec3(3.5,1,3.5))),0.);
    float win=smoothstep(.55,.86,up);
    vec3 c=mix(TEAL*.9,mix(TEAL,STONE,.5)*1.9,win);
    c+=PAPER*pow(max(dot(-V,normalize(uMoon+n*.8)),0.),26.)*.5*win;
    gl_FragColor=done(air(c,vW),1.); return;
  }
  vec3 R=reflect(-V,n); R.y=abs(R.y);
  float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);
  vec2 uv=vec2((vW.x+90.)/180.,1.-(50.-vW.z)/180.);
  float bed=uv.x>0.&&uv.x<1.&&uv.y>0.?bedAt(uv):-9.;
  vec2 su=gl_FragCoord.xy/uRes; float wz=1./gl_FragCoord.w;
  vec2 ru=su+n.xz*.035/(1.+wz*.06); float sz=viewZ(ru); if(sz<wz){ ru=su; sz=viewZ(su); }
  float th=max(sz-wz,0.)*max(V.y,.12)*1.4+max(sz-wz,0.)*.10;
  vec3 tint=mix(TEAL*.50,ABYSS*.95,smoothstep(.2,3.2,th));
  tint=mix(tint,mix(MOSS,AMBER,.42)*.34,uTurb*.85*smoothstep(16.,3.,-88.-vW.z)); 
  vec3 body=mix(textureLod(uScene,ru,0.).rgb*vec3(.55,.85,.88),tint,1.-exp(-th*1.35));
  vec3 refl=sky(R); vec4 mr=wz<75.?mirror(vW+vec3(0,.02,0),normalize(vec3(R.x,max(R.y,.012),R.z))):vec4(0);
  refl=mix(refl,mr.rgb,mr.a);
  vec3 col=mix(body,refl,clamp(fr*1.05,0.,1.));
  float m=max(dot(R,uMoon),0.);
  col+=mix(STONE,PAPER,.5)*(pow(m,900.)*.62+pow(m,90.)*.075)*uNight;
  float s=max(dot(R,uSun),0.);
  col+=AMBER*(pow(s,160.)*2.+pow(s,18.)*.16)*(1.-uNight);
  float lit=smoothstep(.1,.55,uNight);
  for(int i=0;i<${LAMPS};i++){
    vec3 L=uLamps[i]-vW; float l=length(L);
    float k=pow(max(dot(normalize(R*vec3(1.,.42,1.)),normalize(L*vec3(1.,.42,1.))),0.),1500.);
    col+=AMBER*k*2.6*lit/(1.+l*.06);
  }
  // Swash: two soft fronts sliding up the sand
  float e1=bed+.05*vn(vW.xz*1.1)+.025*vn(vW.xz*5.), sw=.10+.07*sin(uTime*.55+vW.x*.21);
  float froth=.45+.55*smoothstep(.35,.75,vn(vW.xz*9.+uTime*.12)*.6+vn(vW.xz*23.)*.4);
  float foam=exp(-pow((e1+sw)*26.,2.))*.9+exp(-pow((e1+sw+.24)*13.,2.))*.35*smoothstep(.45,.7,vn(vW.xz*3.+uTime*.05));
  vec3 fl=mix(SLATE,STONE,.6)*mix(1.5,.65,uNight)+AMBER*townAt(vW.xz).b*1.6*lampsOn();
  col=mix(col,fl,clamp(foam*froth*exp(-pow(wz*.032,2.)),0.,.75));
  gl_FragColor=done(air(col,vW),1.);
}`;

// Plain sea behind the real one, so edges of palms and boats blend against water, not sky
const backFrag = /* glsl */ `void main(){ vec3 V=normalize(cameraPosition-vW); vec3 R=reflect(-V,vec3(0,1,0));
  float fr=.06+.94*pow(1.-max(V.y,0.),4.); gl_FragColor=done(air(mix(ABYSS*.95,skyC(vec3(R.x,R.y+.06,R.z),0.),fr*.8),vW),1.); }`;

export function WaterSurface() {
  const [height] = useTexture(terrainMaps);
  const [geometry, material] = useMemo(() => {
    const g = new THREE.PlaneGeometry(1600, 1060, 1, 1);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, 70 - 530);
    height.generateMipmaps = false; height.minFilter = height.magFilter = THREE.NearestFilter; height.colorSpace = THREE.NoColorSpace; height.needsUpdate = true;
    return [g, shader(frag, { side: THREE.DoubleSide, defines: small() ? { STEPS: 12, GROW: 1.42 } : { STEPS: 26, GROW: 1.2 } }, { ...P, uLamps: { value: lampPositions }, uHeight: { value: height } })];
  }, [height]);
  const mesh = useMemo(() => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = -5; const b = new THREE.Mesh(geometry, shader(backFrag)); b.position.y = -1.4; b.frustumCulled = false; const g = new THREE.Group(); g.add(over(m), zone(b, 0, 9.55)); return g; }, [geometry, material]);
  return <primitive object={mesh} />;
}
