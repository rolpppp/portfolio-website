"use client";
import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { keys } from "@/lib/journey";
import { instances, Placement, rng, shader, small, U } from "./shared";
import { readHeights } from "./terrain";
import { terrainMaps } from "./RidgeTerrain";
import { depthGlsl, P } from "./Pipeline";
import { over, zone } from "./zones";

/** One crown: a lumpy dome with its underside cut away. */
function crown(seed: number, detail: number) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed);
  const bumps = Array.from({ length: 7 }, () => new THREE.Vector3(r() * 2 - 1, r() * 1.4 - 0.2, r() * 2 - 1).normalize());
  const v = new THREE.Vector3(), n: number[] = [], keep: number[] = [], uv: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    if (p.getY(i) + p.getY(i + 1) + p.getY(i + 2) < -0.9) continue;
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(p, i + k);
      let m = 0.72; for (const b of bumps) m = Math.max(m, 0.72 + 0.42 * Math.pow(Math.max(0, v.dot(b)), 7));
      keep.push(v.x * m, v.y * m * 0.86, v.z * m); n.push(v.x, v.y + 0.25, v.z); uv.push(v.y * 0.5 + 0.5, m);
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return o;
}

const treeFrag = /* glsl */ `
uniform sampler2D uShade;
void main(){
  vec2 uv=vec2((vW.x+90.)/180.,1.-(50.-vW.z)/180.); vec3 sh=texture2D(uShade,uv).rgb;
  float d=distance(cameraPosition,vW), k=exp(-d*.07);
  vec3 q=vW*11.; float l1=vn(q.xz+q.y),l2=vn(q.zx*2.3+q.y*2.1);
  vec3 n=normalize(normalize(vN)+vec3(l1-.5,.6*(l2-.5),vn(q.zy+7.)-.5)*mix(.6,2.1,k));
  vec3 V=normalize(cameraPosition-vW), K=vec3(-.7048,.2913,-.6578);
  float inner=smoothstep(.05,.85,vUv.x)*smoothstep(.70,1.02,vUv.y);
  vec3 alb=mix(FOREST*.85,MOSS*1.35,.15+.55*fract(vI*7.7)+.25*fbm(vW.xz*.16));
  alb=mix(alb,mix(MOSS,STONE,.22)*1.15,step(.93,fract(vI*13.1))*.6);
  alb*=mix(.26,1.,inner)*(.62+.62*l2);
  vec3 amb=mix(mix(SLATE,STONE,.30)*2.5,mix(SLATE,STONE,.20)*1.2,uNight);
  vec3 sunC=mix(AMBER,PAPER,.18)*7.2*(1.-smoothstep(.0,.55,uNight));
  float s=max(dot(n,K)*.85+.15,0.)*sh.r;
  float thru=pow(max(dot(-V,uSun),0.),3.)*pow(1.-max(dot(n,V),0.),2.)*sh.r;
  vec3 col=alb*(amb*(.35+.65*max(n.y,0.))*mix(.35,1.,sh.g)+sunC*(s+thru*.55));
  gl_FragColor=done(air(col,vW),1.);
}`;

const mistVert = /* glsl */ `attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uTime;
void main(){ vUv=uv; vI=aSeed; vN=vec3(0); vec3 c=instanceMatrix[3].xyz; c.x+=sin(uTime*.03+aSeed*20.)*1.4;
  vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
  vec4 m=viewMatrix*vec4(c,1.); m.xy+=position.xy*s; vW=(inverse(viewMatrix)*m).xyz; gl_Position=projectionMatrix*m; }`;
const mistFrag = /* glsl */ `${depthGlsl}
void main(){
  vec2 p=vUv-.5; float wz=1./gl_FragCoord.w, sz=viewZ(gl_FragCoord.xy/uRes);
  float soft=smoothstep(0.,3.5,sz-wz)*smoothstep(9.,24.,wz);
  float body=smoothstep(.5,.05,length(p*vec2(1.,1.25)));
  vec2 q=vUv*vec2(3.2,1.7)+vI*31.+uTime*vec2(.012,.004); q+=fbm(q*1.4)*.7;
  float a=body*soft*smoothstep(.28,.78,fbm(q)+.22*body)*.62*(1.-smoothstep(.05,.2,uNight));
  vec3 dir=normalize(vW-cameraPosition); float s=max(dot(dir,uSun),0.);
  vec3 c=mix(mix(SLATE,STONE,.42)*1.05,mix(AMBER,STONE,.45)*.85,pow(s,5.)*.8*smoothstep(.1,.9,vUv.y));
  c+=mix(AMBER,PAPER,.3)*.10*smoothstep(.55,.95,vUv.y)*pow(s,2.);
  float far=1.-exp(-pow(wz*.0066,1.9)); gl_FragColor=vec4(c,a*(1.-far*.6));
}`;

export function Forest() {
  const [height, , , shade] = useTexture(terrainMaps);
  const parts = useMemo(() => {
    const h = readHeights(height.image as HTMLImageElement), r = rng(21), phone = small();
    const near: Placement[] = [], far: Placement[] = [], want = phone ? 6000 : 20000;
    const path: number[][] = keys.slice(0, 4).flatMap((k, i, a): number[][] => i === 3 ? [[...k.pos]] : [0, 0.34, 0.67].map((f) => k.pos.map((v, j) => v + (a[i + 1].pos[j] - v) * f)));
    for (let i = 0; i < want * 14 && near.length + far.length < want; i++) {
      const x = -34 + r() * 92, z = 50 - r() * 98, y = h.at(x, z); if (y < 1.75) continue;
      let d = 1e9; for (const p of path) d = Math.min(d, Math.hypot(p[0] - x, (p[1] - y) * 1.0, p[2] - z));
      if (d > 40 || d < 1.6 || (z < -30 && Math.hypot(x - 8, z + 45) < 12) || r() > Math.pow(1 - d / 42, 0.7) + 0.12) continue;
      const s = 0.22 + r() * r() * 0.30 + (r() < 0.04 ? 0.18 : 0);
      (d < 15 ? near : far).push({ x, y: y + s * 0.35, z, ry: r() * 6.28, rx: (r() - 0.5) * 0.25, rz: (r() - 0.5) * 0.25, s, sy: 0.85 + r() * 0.55, seed: r() });
    }
    const mat = () => shader(treeFrag, {}, { uShade: { value: shade } });
    const mist: Placement[] = [];
    for (let i = 0; i < 900 && mist.length < (phone ? 16 : 46); i++) {
      const x = -46 + r() * 98, z = 34 - r() * 74, y = h.at(x, z);
      const around = (h.at(x - 7, z) + h.at(x + 7, z) + h.at(x, z - 7) + h.at(x, z + 7)) / 4;
      if (around - y < 1.5 || y > 19) continue;
      const w = 11 + r() * 13; mist.push({ x, y: y + 1.6 + r() * 2.4, z, sx: w, sy: w * (0.26 + r() * 0.12), seed: r() });
    }
    const fog = instances(new THREE.PlaneGeometry(1, 1), shader(mistFrag, { vertexShader: mistVert, transparent: true, depthWrite: false }, { ...P, uTime: U.uTime }), mist);
    fog.renderOrder = 3;
    return [zone(instances(crown(1, 2), mat(), near), 0, 4.6), zone(instances(crown(2, 1), mat(), far), 0, 4.6), zone(over(fog), 0, 3)];
  }, [height, shade]);
  return <>{parts.map((o) => <primitive key={o.uuid} object={o} />)}</>;
}
