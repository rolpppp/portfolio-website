"use client";
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { maskRef, OrganismId } from "@/lib/journey";
import { animals as demoAnimals } from "@/lib/demo";
import { over, zone } from "./zones";
import { instances, merge, Placement, rng, shader, small, U } from "./shared";

const ss = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const wob = (x: number, z: number) => Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * Math.cos(z * 0.27 + x * 0.09) + 0.5 * Math.sin(x * 0.83 + z * 0.61) * Math.sin(z * 0.71 - x * 0.2);
/** Sea floor: reef shelf, drop-off, then the abyssal plain. */
export function floorAt(x: number, z: number) {
  const fall = ss(-133, -164, z + wob(x * 0.6, z * 0.4) * 2.4);
  const rough = 1 - ss(-160, -170, z);
  return -9.6 - 20.4 * fall + wob(x, z) * (0.22 + 1.15 * rough) + Math.abs(wob(x * 2.3, z * 2.1)) * 0.75 * rough + Math.max(0, Math.abs(x - 2) - 13) * 0.09 * fall;
}

const bedFrag = /* glsl */ `
void main(){
  vec3 n=normalize(vN); float d=distance(vW,cameraPosition);
  float e=.05, k=exp(-d*.10);
  vec2 q=vW.xz*vec2(2.2,4.8)+fbm(vW.xz*.6)*3.;
  float a=vn(q)+.35*vn(vW.xz*23.), b=vn(q+vec2(e*6.,0))+.35*vn((vW.xz+vec2(e,0))*23.), c=vn(q+vec2(0,e*6.))+.35*vn((vW.xz+vec2(0,e))*23.);
  n=normalize(n+vec3(a-b,0,a-c)*.55*k);
  float shal=smoothstep(-22.,-8.,vW.y);
  vec3 alb=mix(mix(STONE,AMBER,.12)*.55,mix(TEAL,STONE,.25)*.6,smoothstep(.1,.5,1.-n.y)+shal*.3)*(.72+.4*vn(vW.xz*9.));
  vec3 col=alb*(mix(TEAL,STONE,.25)*4.0*shal*(.4+.6*n.y)+mix(TEAL,ABYSS,.55)*.9*(.5+.5*n.y));
  col+=alb*mix(TEAL,PAPER,.55)*caustic(vW.xz)*shal*2.3*max(n.y,0.);
  col+=alb*lampLight(vW,n);
  gl_FragColor=done(air(col,vW),1.);
}`;
/* Coral kinds travel in the integer part of uv.x: 0 rock, 2 branching, 4 brain, 6 table, 8 sea fan, 10 sponge, 12 whip */
const floraFrag = /* glsl */ `
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=normalize(cameraPosition-vW);
  float id=floor(vUv.x),u=fract(vUv.x),v=vUv.y,a=1.; float shal=smoothstep(-23.,-8.,vW.y),nearK=exp(-distance(vW,cameraPosition)*.09);
  vec3 p=vW*7.; float g=vn(p.xz+p.y*.7), g2=vn(p.zx*3.1+p.y*2.3); vec3 alb;
  vec3 ROSE=vec3(.33,.13,.15);
  if(id<1.){ alb=mix(mix(TEAL,STONE,.22)*.7,mix(STONE,AMBER,.25)*.42,smoothstep(.35,.7,fbm(vW.xz*1.7+vW.y)))*(.5+.6*g2); alb=mix(alb,ROSE*.6,smoothstep(.62,.75,fbm(vW.zx*1.1+vW.y*.7+4.))*.6); n=normalize(n+(vec3(g,g2,vn(p.zy))-.5)*1.3*nearK); }
  else if(id<3.) alb=mix(mix(AMBER,STONE,.35),mix(ROSE*1.6,STONE,.3),step(.5,vI))*mix(.32,.95,smoothstep(.35,1.,v))*(.8+.3*g2);
  else if(id<5.){ float t=u*6.283; vec2 q=vec2(cos(t),sin(t))*(1.-v)*9.+vI*20.; float m=sin(q.x*2.+fbm(q*.8)*9.)*.5+.5; alb=mix(mix(MOSS,TEAL,.4),mix(AMBER,STONE,.5),m)*mix(.45,.9,m); n=normalize(n+(m-.5)*.5*nearK); }
  else if(id<7.) alb=mix(mix(STONE,TEAL,.35),mix(AMBER,STONE,.6),vI)*(.42+.35*g2+.25*smoothstep(.8,1.,v))*(n.y>0.?1.:.35);
  else if(id<9.){ vec2 q=vec2(u-.5,v); float r=length(q*vec2(1.6,1.)),t=atan(q.x*1.6,q.y); float w=.0; for(int i=0;i<3;i++){ float k=9.*pow(1.9,float(i)); w=max(w,smoothstep(.16+.16*r,.0,abs(fract(t*k+.5*sin(r*k*.8+float(i)*2.)+.25*vn(q*k))-.5))*(1.-.18*float(i))); }
    w=max(w,smoothstep(.8,.95,vn(q*vec2(46.,58.)))*.8); a=w*smoothstep(1.0,.90,r+.12*vn(q*9.))*smoothstep(1.35,1.1,abs(t)); if(a<.2) discard; alb=mix(ROSE*1.7,AMBER*.75,step(.55,vI))*(.6+.5*g); }
  else if(id<11.) alb=mix(ROSE*1.2,mix(AMBER,STONE,.4)*.7,step(.4,vI))*(.45+.5*smoothstep(.1,.9,v))*(.7+.5*abs(sin(u*70.)));
  else alb=mix(mix(TEAL,STONE,.35),mix(AMBER,STONE,.55)*.7,vI)*(.6+.5*g);
  vec3 col=alb*(mix(TEAL,STONE,.34)*4.6*shal*(.30+.70*max(n.y*.6+.4,0.))+TEAL*.45)+alb*lampLight(vW,n);
  col+=alb*mix(TEAL,PAPER,.5)*caustic(vW.xz+vW.y*.4)*shal*2.0*max(n.y,0.);
  col+=mix(TEAL,STONE,.25)*pow(1.-abs(dot(n,V)),3.)*(.55*shal+.4*uLamp);
  gl_FragColor=vec4(air(col,vW),a);
}`;
const bodyFrag = /* glsl */ `
uniform vec3 uTint,uFrom; uniform float uMask,uGrow;
void main(){
  vec3 n=normalize(vN),V=normalize(cameraPosition-vW); if(dot(n,V)<0.) n=-n;
  vec3 alb=uTint*(.72+.42*vn(vW.xz*17.+vW.y*23.));
  vec3 l=lampLight(vW,n);
  vec3 col=alb*(TEAL*.5+l)+uTint*l*pow(1.-abs(dot(n,V)),2.5)*1.1;
  vec3 h=normalize(V+normalize(cameraPosition+vec3(1.6,2.6,.4)-vW));
  col+=l*pow(max(dot(n,h),0.),38.)*.16;
  float hatch=smoothstep(.42,.5,abs(fract((gl_FragCoord.x+gl_FragCoord.y)*.085)-.5));
  col=mix(col,col*.55+AMBER*(.12+.26*hatch),uMask*.85*smoothstep(uGrow,uGrow-.10,distance(vW,uFrom)));
  col+=AMBER*uMask*.9*exp(-pow((distance(vW,uFrom)-uGrow)*16.,2.))*step(uGrow,2.6);
  gl_FragColor=done(air(col,vW),1.);
}`;
const hullVert = /* glsl */ `varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI;
void main(){ vUv=uv; vI=0.; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal);
  float d=distance(w.xyz,cameraPosition); w.xyz+=n*d*.0032; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const hullFrag = /* glsl */ `uniform float uMask,uGrow; uniform vec3 uFrom; void main(){ if(uMask<.02||distance(vW,uFrom)>uGrow) discard; gl_FragColor=done(AMBER*uMask*1.0,1.); }`;
const boxFrag = /* glsl */ `uniform float uMask; void main(){ gl_FragColor=done(AMBER,uMask*.9); }`;

// A school of fish, animated entirely on the GPU.
const fishVert = /* glsl */ `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI; uniform float uTime,uPoke; uniform vec3 uRay;
void main(){ vUv=uv; vI=aSeed; float s=aSeed,t=uTime*.16+s*2.5+1.2; vec3 o=instanceMatrix[3].xyz;
  float R=3.6+o.x*1.1; vec3 c=vec3(5.4,-7.4,-139.5);
  vec3 q=c+vec3(cos(t)*R,o.y*.8+sin(t*1.7+s*6.)*.35,sin(t)*R*.75+o.z*.5);
  vec3 toR=q-cameraPosition; vec3 off=toR-uRay*dot(toR,uRay); float od=length(off); q+=off/max(od,.05)*exp(-od*od*.55)*1.9*uPoke;
  vec3 f=normalize(vec3(-sin(t)*R,cos(t*1.7+s*6.)*.5,cos(t)*R*.75)); vec3 r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 p=position*(.75+.5*fract(s*7.)); p.x+=sin(uTime*7.+s*50.+p.z*9.)*.035*smoothstep(.1,-.25,p.z);
  vW=q+r*p.x+u*p.y+f*p.z; vN=normalize(r*normal.x+u*normal.y+f*normal.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const fishFrag = /* glsl */ `void main(){ if(uUnder<.5) discard; vec3 n=normalize(vN),V=normalize(cameraPosition-vW); if(dot(n,V)<0.) n=-n;
  float side=1.-abs(n.y); vec3 c=mix(mix(TEAL,STONE,.55)*.75,mix(TEAL,ABYSS,.3)*1.1,smoothstep(.1,.8,n.y)); c=mix(c,mix(STONE,PAPER,.35)*.72,side*.42*smoothstep(-.7,.1,n.y));
  c*=.95+.05*sin(vUv.x*60.); float fl=pow(max(dot(reflect(-V,n),normalize(vec3(.3,1.,-.3))),0.),7.); c+=mix(STONE,PAPER,.6)*fl*.8;
  c*=1.-.9*smoothstep(.022,.012,length((vUv-vec2(.86,.06))*vec2(1.,.55)))*step(.01,vUv.x);
  gl_FragColor=done(air(c,vW),1.); }`;
function fish() { // lofted body, forked tail, dorsal and belly fins
  const S = 12, R = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= S; i++) { const t = i / S, k = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85) + 0.05 * (1 - t) + (t < 0.05 ? 0.02 : 0);
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2; pos.push(Math.cos(a) * 0.032 * k, Math.sin(a) * 0.078 * k, -0.2 + t * 0.44); uv.push(t, j / R); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const body = new THREE.BufferGeometry(); body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); body.setIndex(idx); body.computeVertexNormals();
  const fins = new THREE.BufferGeometry(); fins.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.19, 0, 0.1, -0.31, 0, 0.012, -0.25, 0, 0, -0.19, 0, 0.012, -0.25, 0, -0.012, -0.25, 0, 0, -0.19, 0, -0.012, -0.25, 0, -0.1, -0.31, 0, 0.07, 0.07, 0, 0.115, -0.03, 0, 0.045, -0.1, 0, -0.06, 0.0, 0, -0.1, -0.07, 0, -0.04, -0.11], 3));
  fins.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(30), 2)); fins.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 45 }, (_, i) => (i % 3 === 0 ? 1 : 0)), 3));
  return merge([body, fins]);
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function brittleStar() {
  const parts: THREE.BufferGeometry[] = [];
  const disc = new THREE.SphereGeometry(0.2, 24, 10); disc.scale(1, 0.38, 1); disc.translate(0, 0.09, 0); parts.push(disc);
  for (let a = 0; a < 5; a++) {
    const t0 = (a / 5) * Math.PI * 2 + 0.3, pts: THREE.Vector3[] = [], bend = [0.9, -0.7, 0.6, 1.1, -0.9][a];
    for (let i = 0; i <= 8; i++) { const s = i / 8, t = t0 + bend * s * s + Math.sin(s * 8 + a) * 0.10 * s; pts.push(V(Math.cos(t) * (0.12 + s * 1.05), 0.08 + Math.sin(s * Math.PI) * 0.09 * (a % 2) - s * 0.03, Math.sin(t) * (0.12 + s * 1.05))); }
    const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 72, 0.05, 8), p = g.attributes.position, c = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { const s = Math.floor(i / 9) / 72; curve.getPointAt(Math.min(1, s), c); const k = (1 - s * 0.82) * (1 + 0.16 * Math.sin(s * 150)); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); }
    parts.push(g);
    for (let i = 5; i < 66; i += 2) { // arm spines
      const s = i / 72; curve.getPointAt(s, c); const tan = curve.getTangentAt(s), side = V(-tan.z, 0, tan.x);
      for (const k of [-1, 1]) { const sp = new THREE.ConeGeometry(0.007, 0.13 * (1 - s * 0.6), 3); sp.rotateX(Math.PI / 2); sp.translate(0, 0, 0.07); sp.rotateY(Math.atan2(side.x * k + tan.x * 0.5, side.z * k + tan.z * 0.5)); sp.translate(c.x, c.y, c.z); parts.push(sp); }
    }
  }
  return merge(parts);
}
function seaCucumber() {
  const g = new THREE.SphereGeometry(0.5, 56, 30), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const b = 1 + 0.035 * Math.sin(x * 34) + 0.03 * Math.sin(z * 21 + x * 9);
    y *= 0.56 * b; z *= 0.6 * b; y = Math.max(y, -0.17); z += Math.sin(x * 2.4) * 0.10; p.setXYZ(i, x * 1.75, y + 0.17, z);
  }
  g.computeVertexNormals(); const parts: THREE.BufferGeometry[] = [g], r = rng(4);
  for (let i = 0; i < 46; i++) { const x = -0.7 + r() * 1.4, th = -1.05 + r() * 2.1, w = Math.sqrt(Math.max(0, 1 - (x / 0.88) ** 2)); const c = new THREE.ConeGeometry(0.026, 0.10 + r() * 0.10, 6); c.translate(0, 0.05, 0); c.rotateX(th); c.translate(x, 0.17 + Math.cos(th) * 0.27 * w, Math.sin(th) * 0.29 * w + Math.sin((x / 1.75) * 2.4) * 0.10); parts.push(c); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, c = new THREE.ConeGeometry(0.018, 0.2, 5); c.translate(0, 0.1, 0); c.rotateZ(-Math.PI / 2 - Math.sin(a) * 0.7); c.rotateX(a); c.translate(0.85, 0.15, 0.09); parts.push(c); }
  return merge(parts);
}
function seaPen() {
  const curve = new THREE.CatmullRomCurve3([V(0, -0.1, 0), V(0.03, 0.55, 0), V(0.12, 1.2, 0.03), V(0.34, 1.85, 0.05)]);
  const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, 40, 0.034, 8)];
  for (let i = 0; i < 46; i++) {
    const s = 0.27 + (i / 46) * 0.72, c = curve.getPointAt(s), len = 0.33 * Math.sin(Math.PI * Math.pow((s - 0.22) / 0.82, 0.75)) + 0.05;
    for (const k of [-1, 1]) {
      const leaf = new THREE.PlaneGeometry(len, 0.024, 7, 2), p = leaf.attributes.position;
      for (let j = 0; j < p.count; j++) { const t = p.getX(j) / len + 0.5; p.setXYZ(j, k * t * len, p.getY(j) * (1 - t * 0.55) + t * t * len * 0.55, Math.sin(t * 2.6 + i * 0.4) * len * 0.16 + p.getY(j) * 0.5); }
      leaf.computeVertexNormals(); leaf.translate(c.x, c.y, c.z); parts.push(leaf);
    }
  }
  return merge(parts);
}
/** Corner brackets of a box, as line segments. */
function brackets(b: THREE.Box3) {
  const { min: a, max: c } = b, out: number[] = [], L = 0.16;
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) {
    const p = [x ? c.x : a.x, y ? c.y : a.y, z ? c.z : a.z], d = [x ? -L : L, y ? -L : L, z ? -L : L];
    for (let k = 0; k < 3; k++) { out.push(...p); const q = [...p]; q[k] += d[k]; out.push(...q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(out.length), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2));
  return g;
}

const animals: { id: OrganismId; make: () => THREE.BufferGeometry; tint: string; at: [number, number]; ry: number; s: number }[] = [
  { id: "star", make: brittleStar, tint: "#c08a68", at: [0.5, -177.6], ry: 0.2, s: 1 },
  { id: "cucumber", make: seaCucumber, tint: "#8d6470", at: [3.5, -179.4], ry: 0.45, s: 1.05 },
  { id: "pen", make: seaPen, tint: "#c9b48c", at: [1.6, -181.2], ry: -0.3, s: 1.15 },
];

const tag = (g: THREE.BufferGeometry, id: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, id + 0.01 + (u.getX(i) - Math.floor(Math.min(u.getX(i), 0.999))) * 0.98); return g; };
const lump = (x: number, y: number, z: number) => Math.sin(x * 3.1 + Math.sin(z * 2.3) * 1.4) * Math.cos(y * 2.7 + x) * 0.5 + Math.sin(x * 7.3 + y * 5.9) * Math.sin(z * 6.7 + y * 3.1) * 0.28 + Math.sin(x * 15 + z * 13) * Math.sin(y * 17 + z * 4) * 0.12;
function whip() {
  const parts: THREE.BufferGeometry[] = [], r = rng(77);
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, l = 0.45 + r() * 0.75, k = r() * 6.28, c = Math.cos(a), s = Math.sin(a); parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.1, 0), V(c * 0.16, l * 0.25, s * 0.16), V(c * 0.24 + Math.cos(k) * 0.08, l * 0.62, s * 0.24 + Math.sin(k) * 0.08), V(c * 0.2 + Math.cos(k) * 0.2, l, s * 0.2 + Math.sin(k) * 0.2)]), 12, 0.013, 5)); }
  return tag(merge(parts), 12);
}
function rock(seed: number) {
  const g = new THREE.SphereGeometry(0.62, 40, 26), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.42 * lump(x * 1.6 + seed, y * 1.6, z * 1.6 - seed); p.setXYZ(i, x * k * 1.15, Math.max(-0.3, y * k * 0.85), z * k); }
  g.computeVertexNormals(); return tag(g, 0);
}
function staghorn(seed: number) { // branches that fork twice
  const parts: THREE.BufferGeometry[] = [], r = rng(seed);
  const grow = (o: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, depth: number) => {
    const e = o.clone().addScaledVector(d, len), m = o.clone().addScaledVector(d, len * 0.5).add(V((r() - 0.5) * 0.06, 0.02, (r() - 0.5) * 0.06));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([o, m, e]), 5, rad, 6), p = g.attributes.position, u = g.attributes.uv, c = new THREE.CatmullRomCurve3([o, m, e]), q = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { const s = Math.floor(i / 7) / 5; c.getPointAt(s, q); const k = 1.15 - s * 0.45; p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); u.setXY(i, 0.5, Math.min(1, (2 - depth + s) / 3)); }
    parts.push(g); const tip = new THREE.SphereGeometry(rad * 0.72, 6, 5); tip.translate(e.x, e.y, e.z); const tu = tip.attributes.uv; for (let i = 0; i < tu.count; i++) tu.setXY(i, 0.5, (3 - depth) / 3); parts.push(tip);
    if (depth) for (let i = 0; i < 3; i++) grow(o.clone().lerp(e, 0.55 + 0.45 * (i / 2)), d.clone().add(V((r() - 0.5) * 1.5, 0.28 + r() * 0.5, (r() - 0.5) * 1.5)).normalize(), len * (0.6 + r() * 0.22), rad * 0.74, depth - 1);
  };
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + r(); grow(V(Math.cos(a) * 0.05, -0.05, Math.sin(a) * 0.05), V(Math.cos(a) * 0.75, 0.85, Math.sin(a) * 0.75).normalize(), 0.3, 0.034, 2); }
  return tag(merge(parts), 2);
}
function brain() { const g = new THREE.SphereGeometry(0.42, 36, 16, 0, 6.283, 0, 1.75), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.10 * lump(x * 3, y * 3, z * 3); p.setXYZ(i, x * k * 1.1, y * k * 0.78, z * k); } g.computeVertexNormals(); return tag(g, 4); }
function table() { // two or three thin tiers on a stem
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.09, 0.16, 0.5, 8)]; parts[0].translate(0, 0.2, 0);
  for (const [y, s, ox, oz] of [[0.28, 0.72, 0.12, 0.05], [0.46, 0.56, -0.12, 0.08], [0.6, 0.36, 0.04, -0.1]]) {
    const g = new THREE.CylinderGeometry(s, s * 0.72, 0.045, 44, 1), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) / s, k = 1 + 0.11 * Math.sin(a * 5 + y * 9) + 0.05 * Math.sin(a * 13); p.setXYZ(i, x * k + ox, p.getY(i) + y + q * q * 0.10, z * k + oz); u.setXY(i, 0.5, q); }
    g.computeVertexNormals(); parts.push(g);
  }
  return tag(merge(parts), 6);
}
function seaFan() { const g = new THREE.PlaneGeometry(1.25, 1.05, 10, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) + 0.48, Math.sin(p.getX(i) * 2.6) * 0.12 + (p.getY(i) + 0.5) ** 2 * 0.12); g.computeVertexNormals(); return tag(g, 8); }
function sponge() { const parts: THREE.BufferGeometry[] = []; for (const [x, z, s] of [[0, 0, 1], [0.2, 0.08, 0.72], [-0.13, 0.17, 0.84], [0.05, -0.19, 0.6]]) { const g = new THREE.LatheGeometry([[0.05, 0], [0.085, 0.14], [0.11, 0.38], [0.1, 0.6], [0.075, 0.6], [0.06, 0.42]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 14); g.translate(x, -0.03, z); parts.push(g); } return tag(merge(parts), 10); }

export function SeabedZone() {
  const { objects, live } = useMemo(() => {
    const phone = small(), bed = new THREE.PlaneGeometry(120, 110, phone ? 110 : 190, phone ? 120 : 200);
    bed.rotateX(-Math.PI / 2); const p = bed.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 178; p.setXYZ(i, x, floorAt(x, z), z); }
    bed.computeVertexNormals();
    const r = rng(5), kinds = { rockA: [] as Placement[], rockB: [] as Placement[], stag: [] as Placement[], stagB: [] as Placement[], brain: [] as Placement[], table: [] as Placement[], fan: [] as Placement[], sponge: [] as Placement[], whip: [] as Placement[] };
    const put = (l: Placement[], x: number, z: number, s: number, lift = 0) => l.push({ x, y: floorAt(x, z) + lift, z, ry: r() * 6.28, rx: (r() - 0.5) * 0.24, rz: (r() - 0.5) * 0.24, s, seed: r() });
    const heads = [[2.7, -138.6, 1.35], [4.9, -140.6, 1.9], [1.2, -141.8, 1.6], [7.2, -138.4, 1.5], [3.4, -144.2, 2]]; // framed by the camera
    // Coral heads: a rock dressed with colonies, thickest on the shelf and thinning with depth
    for (let i = 0; i < (phone ? 34 : 74); i++) {
      const set = heads[i], z = set ? set[1] : -129 - Math.pow(r(), 0.85) * 34, x = set ? set[0] : -11 + r() * 30, big = set ? set[2] : 0.8 + r() * 1.5, deepness = Math.min(1, Math.max(0, (-z - 134) / 26));
      if (!set && Math.abs(x) < 1.6 && z > -140) continue;
      put(r() < 0.5 ? kinds.rockA : kinds.rockB, x, z, big, -0.2 * big);
      const n = Math.round((set ? 15 : phone ? 6 : 10) * (1 - deepness * 0.7));
      for (let k = 0; k < n; k++) {
        const a = r() * 6.28, d = big * (0.15 + r() * 0.95), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, on = Math.max(0, 1 - (d / (big * 0.74)) ** 2) ** 0.5 * big * 0.5 - 0.12 * big, q = r();
        const [l, s] = q < 0.2 ? [kinds.stag, 0.6 + r() * 0.6] : q < 0.38 ? [kinds.stagB, 0.6 + r() * 0.7] : q < 0.56 ? [kinds.brain, 0.4 + r() * 0.75] : q < 0.72 ? [kinds.table, 0.5 + r() * 0.8] : q < 0.87 ? [kinds.fan, 0.55 + r() * 0.7] : [kinds.sponge, 0.6 + r() * 0.7];
        put(l as Placement[], cx, cz, s as number, on);
      }
    }
    for (let i = 0; i < (phone ? 60 : 150); i++) put(r() < 0.5 ? kinds.rockA : kinds.rockB, -16 + r() * 38, -126 - r() * 42, 0.12 + r() * r() * 0.5);
    const deepSpot = (n: number, l: Placement[], s0: number, s1: number) => { for (let i = 0; i < n; i++) { const x = -14 + r() * 34, z = -168 - r() * 38; if (z > -184 && x > -2.5 && x < 6) continue; put(l, x, z, s0 + r() * r() * s1); } };
    deepSpot(30, kinds.rockA, 0.10, 0.9); deepSpot(30, kinds.whip, 0.6, 0.9); deepSpot(9, kinds.fan, 0.5, 0.7); deepSpot(9, kinds.sponge, 0.5, 0.7);
    for (let i = 0; i < 40; i++) put(kinds.whip, -12 + r() * 32, -132 - r() * 30, 0.6 + r() * 0.8);
    const flora = () => shader(floraFrag, { side: THREE.DoubleSide, alphaToCoverage: true });
    const objects: THREE.Object3D[] = [new THREE.Mesh(bed, shader(bedFrag)), instances(rock(1), flora(), kinds.rockA), instances(rock(5), flora(), kinds.rockB), instances(staghorn(3), flora(), kinds.stag), instances(staghorn(8), flora(), kinds.stagB), instances(brain(), flora(), kinds.brain), instances(table(), flora(), kinds.table), instances(seaFan(), flora(), kinds.fan), instances(sponge(), flora(), kinds.sponge), instances(whip(), flora(), kinds.whip)];
    objects.push(instances(fish(), shader(fishFrag, { vertexShader: fishVert, side: THREE.DoubleSide }), Array.from({ length: phone ? 90 : 190 }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 2 - 1, seed: r() }))));
    for (const o of objects) zone(o, 8.9, 99);
    const live = animals.map((a) => {
      const uMask = { value: 0 }, uGrow = { value: 0 }, uFrom = { value: new THREE.Vector3() }, g = a.make(), y = floorAt(a.at[0], a.at[1]);
      g.computeBoundingBox();
      const group = new THREE.Group(); group.position.set(a.at[0], y + 0.02, a.at[1]); group.rotation.y = a.ry; group.scale.setScalar(a.s);
      const body = new THREE.Mesh(g, shader(bodyFrag, { side: THREE.DoubleSide }, { uTint: { value: new THREE.Color(a.tint) }, uMask, uGrow, uFrom }));
      const hull = new THREE.Mesh(g, shader(hullFrag, { vertexShader: hullVert, side: THREE.BackSide }, { uMask, uGrow, uFrom }));
      const box = new THREE.LineSegments(brackets(g.boundingBox!.clone().expandByScalar(0.07)), shader(boxFrag, { transparent: true, depthTest: false }, { uMask }));
      box.renderOrder = 6; over(box); group.add(hull, body, box); objects.push(group);
      group.updateMatrixWorld(true);
      demoAnimals[a.id] = { box: g.boundingBox!.clone().applyMatrix4(group.matrixWorld).expandByScalar(0.06), from: uFrom.value, grow: 0 };
      return { id: a.id, uMask, uGrow, hull, box, group };
    });
    for (const o of objects) o.traverse((c) => { c.frustumCulled = false; });
    return { objects, live };
  }, []);
  useFrame((_, dt) => {
    for (const a of live) {
      a.group.visible = U.uLamp.value > 0.12;
      const on = maskRef[a.id];
      if (on) { a.uMask.value = 1; a.uGrow.value = Math.min(3, a.uGrow.value + Math.min(dt, 0.05) * (0.7 + a.uGrow.value * 1.4)); }
      else { a.uMask.value = THREE.MathUtils.damp(a.uMask.value, 0, 7, dt); if (a.uMask.value < 0.02) a.uGrow.value = 0; }
      demoAnimals[a.id].grow = a.uGrow.value; a.hull.visible = a.uMask.value > 0.02; a.box.visible = a.uMask.value > 0.02 && a.uGrow.value > 1.5;
    }
  });
  return <>{objects.map((o) => <primitive key={o.uuid} object={o} />)}</>;
}
