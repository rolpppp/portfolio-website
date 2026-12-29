"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { over, zone } from "./zones";
import { lots } from "@/lib/demo";
import { rng, shader, small, U } from "./shared";

const skyVert = /* glsl */ `varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI;
void main(){ vW=position; vN=vec3(0); vUv=vec2(0); vI=0.; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const skyFrag = /* glsl */ `
void main(){
  vec3 d=normalize(vW);
  if(uUnder>.5){ gl_FragColor=done(deep(d,cameraPosition.y),1.); return; }
  vec3 c=sky(d);
  float a=acos(clamp(dot(d,uMoon),-1.,1.));
  float disc=smoothstep(.0135,.0125,a);
  c=mix(c,mix(STONE,PAPER,.75)*(1.05+.75*smoothstep(.35,.7,fbm(d.xy*95.+4.))),disc*smoothstep(.55,.95,uNight));
  gl_FragColor=done(c,1.);
}`;
const starVert = /* glsl */ `attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){ vI=aSeed; vW=position; vN=vec3(0); vUv=vec2(0); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_PointSize=1.1+aSeed*aSeed*2.; }`;
const starFrag = /* glsl */ `
void main(){ vec3 d=normalize(vW);
  float a=uNight*uNight*(1.-uUnder)*(.12+.6*vI*vI)*smoothstep(.02,.22,d.y)*(.85+.15*sin(uTime*(.6+vI)+vI*40.));
  gl_FragColor=vec4(PAPER*a*.8*smoothstep(.5,.2,length(gl_PointCoord-.5)),1.); }`;

// Marine snow wraps around the camera, so one small cloud covers the whole dive.
const snowVert = /* glsl */ `attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uTime,uSize;
void main(){ vN=vec3(0); vUv=vec2(0); vec3 b=vec3(26.,16.,26.);
  vec3 p=position*b; p.y-=uTime*(.05+.06*aSeed); p.x+=sin(uTime*.1+aSeed*30.)*.5;
  p=mod(p-cameraPosition+b*.5,b)-b*.5+cameraPosition; vW=p; vI=aSeed*step(p.y,-.35);
  vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.010+.022*aSeed)*uSize/-m.z,1.,9.); }`;
const snowFrag = /* glsl */ `
void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.||vI<=0.||uUnder<.5) discard;
  float d=distance(vW,cameraPosition);
  vec3 l=mix(TEAL*1.1*smoothstep(-24.,-2.,vW.y),vec3(0),uLamp*.7)+lampLight(vW,normalize(cameraPosition-vW))*.35;
  gl_FragColor=vec4((l+.001)*(1.-r)*1.5*exp(-d*.09)*smoothstep(.4,1.6,d),1.); }`;
const rayVert = /* glsl */ `attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){ vUv=uv; vI=aSeed; vN=vec3(0); vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const rayFrag = /* glsl */ `
void main(){ if(uUnder<.5) discard;
  float e=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x), t=uTime*.12;
  float s=.5+.5*vn(vec2(vUv.x*7.+vI*20.+t,vI*9.+t*.6));
  float d=distance(vW,cameraPosition);
  float a=e*e*s*s*pow(vUv.y,1.6)*smoothstep(-.3,-3.2,vW.y)*smoothstep(1.2,7.,d)*exp(-d*.035)*smoothstep(-24.,-7.,cameraPosition.y);
  gl_FragColor=vec4(mix(TEAL,STONE,.45)*a*.30,1.); }`;

const rainVert = /* glsl */ `attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uTime;
void main(){ vN=vec3(0); vUv=vec2(aSeed<0.?0.:1.,0.); float s=abs(aSeed); vec3 b=vec3(22.,11.,22.);
  vec3 p=position*b; p.y-=uTime*(15.+4.*s); p.x-=uTime*2.2; p=mod(p-cameraPosition+b*.5,b)-b*.5+cameraPosition;
  if(aSeed<0.) p+=vec3(.04,.36,0.); vW=p; vI=s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const rainFrag = /* glsl */ `void main(){ if(vI>uRain||vW.y<.05||uUnder>.5) discard; float d=distance(vW,cameraPosition);
  vec3 c=mix(SLATE,STONE,.8)+AMBER*townAt(vW.xz).b*2.5*smoothstep(2.,.3,vW.y); gl_FragColor=vec4(c*.30*vUv.x*smoothstep(.8,3.,d)*exp(-d*.07)*smoothstep(0.,.25,uRain),1.); }`;
/** Text set in the page font, drawn once to a small canvas. */
export function label(text: string, x: number, y: number, z: number, h: number) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, font = '500 44px "JetBrains Mono Variable", monospace'; g.font = font; c.width = g.measureText(text).width + 24; c.height = 64; g.font = font; g.fillStyle = "#F2EFE9"; g.textBaseline = "middle"; g.fillText(text, 12, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, opacity: 0.85 })); s.position.set(x, y, z); s.scale.set((h * c.width) / c.height, h, 1); s.renderOrder = 8; return s;
}

export function Atmosphere() {
  const parts = useMemo(() => {
    const r = rng(9), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
    const cloud = (n: number, f: () => [number, number, number]) => {
      const p: number[] = [], s: number[] = [];
      for (let i = 0; i < n; i++) { p.push(...f()); s.push(r()); }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aSeed", new THREE.Float32BufferAttribute(s, 1));
      return g;
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), shader(skyFrag, { vertexShader: skyVert, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = -10;
    const stars = new THREE.Points(cloud(small() ? 500 : 1100, () => { const a = r() * 6.283, y = r() ** 1.4; const k = Math.sqrt(1 - y * y); return [Math.cos(a) * k * 9, y * 9, Math.sin(a) * k * 9]; }),
      shader(starFrag, { ...add, vertexShader: starVert }));
    stars.renderOrder = -9;
    const snow = new THREE.Points(cloud(small() ? 420 : 900, () => [r(), r(), r()]), shader(snowFrag, { ...add, vertexShader: snowVert }, { uSize: U.uSize }));
    const g = new THREE.PlaneGeometry(1, 1), n = 13, seeds = new Float32Array(n), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    const rays = new THREE.InstancedMesh(g, shader(rayFrag, { ...add, vertexShader: rayVert, side: THREE.DoubleSide }), n);
    for (let i = 0; i < n; i++) {
      seeds[i] = r(); q.setFromEuler(e.set(0, (r() - 0.5) * 0.5, -0.2 + (r() - 0.5) * 0.1));
      m.compose(new THREE.Vector3(-9 + r() * 26, -8.2, -136 - r() * 18), q, new THREE.Vector3(1.4 + r() * 2.8, 19, 1)); rays.setMatrixAt(i, m);
    }
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    for (const o of [dome, stars, snow, rays]) o.frustumCulled = false;
    const rp: number[] = [], rs: number[] = []; for (let i = 0; i < (small() ? 420 : 900); i++) { const a = [r(), r(), r()], q = 0.02 + r() * 0.98; rp.push(...a, ...a); rs.push(q, -q); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute("aSeed", new THREE.Float32BufferAttribute(rs, 1));
    const rain = new THREE.LineSegments(rg, shader(rainFrag, { ...add, vertexShader: rainVert })); rain.frustumCulled = false; over(rain); zone(rain, 4.7, 7.4);
    const tags = [...lots.map((l, k) => zone(over(label(String(k + 1), l.cx, 1.75, l.cz, 0.62)), 3, 4.5)), zone(over(label("Town A", -8, 3.1, -85.5, 1.0)), 4.8, 6.9), zone(over(label("Town B", -22.5, 3.1, -83, 1.05)), 4.8, 6.9)];
    over(stars); over(snow); over(rays);
    zone(stars, 5, 10); zone(snow, 9, 99); zone(rays, 9, 12.4);
    return [dome, stars, snow, rays, rain, ...tags];
  }, []);
  return <>{parts.map((o) => <primitive key={o.uuid} object={o} />)}</>;
}
