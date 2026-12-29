"use client";
import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { instances, LAMPS, lampPositions, merge, Placement, rng, shader, small, U } from "./shared";
import { Heights, readHeights, shoreAt } from "./terrain";
import { terrainMaps } from "./RidgeTerrain";
import { over, zone } from "./zones";

/* Material ids travel in the integer part of uv.x: 0 wall, 2 thatch, 4 metal roof, 6 wood, 8 plaster */
const tag = (g: THREE.BufferGeometry, id: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, id + 0.01 + u.getX(i) * 0.98); return g; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, id: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return tag(g, id); };
function slope(w: number, len: number, x: number, y: number, z: number, rx: number, id: number) { const g = new THREE.BoxGeometry(w, 0.035, len); g.rotateX(rx); g.translate(x, y, z); return tag(g, id); }

/** Raised nipa hut: posts, bamboo walls, porch, steep hipped thatch. */
function kubo() {
  const p: THREE.BufferGeometry[] = [];
  for (const x of [-0.45, 0.45]) for (const z of [-0.34, 0.34, 0.62]) p.push(box(0.045, 0.42, 0.045, x, 0.2, z, 6));
  p.push(box(1.02, 0.04, 1.12, 0, 0.36, 0.12, 6), box(0.94, 0.44, 0.74, 0, 0.6, -0.02, 0));
  for (const x of [-0.47, 0.47]) p.push(box(0.03, 0.46, 0.03, x, 0.6, 0.64, 6));
  p.push(box(0.98, 0.025, 0.025, 0, 0.55, 0.66, 6));
  for (let i = 0; i < 4; i++) p.push(box(0.24, 0.022, 0.07, 0.24, 0.07 + i * 0.09, 0.98 - i * 0.075, 6));
  const roof = new THREE.CylinderGeometry(0.16, 0.98, 0.62, 4, 3, true); roof.rotateY(Math.PI / 4); roof.scale(1, 1, 0.98); roof.translate(0, 1.09, 0.08); p.push(tag(roof, 2));
  const eave = new THREE.CylinderGeometry(0.98, 1.0, 0.06, 4, 1, true); eave.rotateY(Math.PI / 4); eave.scale(1, 1, 0.98); eave.translate(0, 0.75, 0.08); p.push(tag(eave, 2));
  p.push(box(0.34, 0.07, 0.08, 0, 1.42, 0.08, 2));
  return merge(p);
}
/** Plastered bungalow: low metal gable with deep eaves, awning and step. */
function bungalow() {
  const p = [box(1.3, 0.08, 0.96, 0, 0.04, 0, 8), box(1.18, 0.52, 0.82, 0, 0.33, 0, 8), slope(1.46, 0.66, 0, 0.71, 0.27, 0.42, 4), slope(1.46, 0.66, 0, 0.71, -0.27, -0.42, 4), slope(0.52, 0.3, 0.2, 0.52, 0.55, 0.3, 4), box(0.17, 0.36, 0.02, 0.2, 0.26, 0.415, 6)];
  for (const x of [-0.59, 0.59]) { const s = new THREE.Shape(); s.moveTo(-0.41, 0); s.lineTo(0.41, 0); s.lineTo(0, 0.2); const g = new THREE.ShapeGeometry(s); g.rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(x, 0.58, 0); p.push(tag(g, 8)); }
  return merge(p);
}
function church() {
  const p = [box(1.5, 1.05, 3, 0, 0.52, 0, 8), slope(1.0, 3.2, 0, 0, 0, 0, 4)]; p.pop();
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(1.02, 0.05, 3.2); g.rotateZ(-s * 0.66); g.translate(s * 0.38, 1.33, 0); p.push(tag(g, 4)); }
  const f = new THREE.Shape(); f.moveTo(-0.86, 0); f.lineTo(0.86, 0); f.lineTo(0.86, 1.12); f.quadraticCurveTo(0.5, 1.2, 0.42, 1.6); f.quadraticCurveTo(0, 2.0, -0.42, 1.6); f.quadraticCurveTo(-0.5, 1.2, -0.86, 1.12);
  const face = new THREE.ExtrudeGeometry(f, { depth: 0.16, bevelEnabled: false }); face.translate(0, 0, 1.46); const u = face.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, u.getY(i) / 2); p.push(tag(face, 8));
  for (const x of [-0.8, -0.34, 0.34, 0.8]) p.push(box(0.09, 1.12, 0.07, x, 0.56, 1.65, 8));
  p.push(box(1.8, 0.05, 0.1, 0, 1.13, 1.64, 8));
  let y = 0; for (const [w, h] of [[0.86, 1.25], [0.74, 0.72], [0.6, 0.52]]) { p.push(box(w, h, w, 1.42, y + h / 2, 1.2, 8), box(w + 0.09, 0.05, w + 0.09, 1.42, y + h, 1.2, 8)); y += h; }
  const cap = new THREE.SphereGeometry(0.29, 14, 8, 0, 6.283, 0, 1.571); cap.translate(1.42, y, 1.2); p.push(tag(cap, 4));
  p.push(box(0.03, 0.34, 0.03, 1.42, y + 0.42, 1.2, 6), box(0.16, 0.03, 0.03, 1.42, y + 0.47, 1.2, 6));
  return merge(p);
}
function pier() {
  const p: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 30; i++) p.push(box(0.62, 0.028, 0.15, 0, 0.36, -i * 0.17, 6));
  for (let i = 0; i < 9; i++) for (const x of [-0.27, 0.27]) p.push(box(0.05, 1.7, 0.05, x, -0.42, -0.1 - i * 0.6, 6));
  p.push(box(0.03, 0.03, 5, -0.29, 0.62, -2.5, 6)); for (let i = 0; i < 6; i++) p.push(box(0.03, 0.3, 0.03, -0.29, 0.5, -0.1 - i * 0.98, 6));
  return merge(p);
}
const post = () => merge([box(0.028, 0.98, 0.028, 0, 0.45, 0, 6), box(0.02, 0.02, 0.2, 0, 0.93, -0.08, 6)]);

/** Coconut palm: ringed trunk, arching fronds with angled leaflets. */
function palm(fronds: number, seg: number) {
  const parts: THREE.BufferGeometry[] = [], r = rng(8);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.12, 0), new THREE.Vector3(0.09, 0.3, 0.01), new THREE.Vector3(0.13, 0.7, 0.02), new THREE.Vector3(0.21, 1.05, 0.02)]);
  const trunk = new THREE.TubeGeometry(curve, 9, 0.019, 6), tp = trunk.attributes.position, tu = trunk.attributes.uv, c = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) { const s = Math.floor(i / 7) / 9; curve.getPointAt(s, c); const k = 1.45 - s * 0.7; tp.setXYZ(i, c.x + (tp.getX(i) - c.x) * k, tp.getY(i), c.z + (tp.getZ(i) - c.z) * k); tu.setXY(i, -1, s); }
  parts.push(trunk);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 * 2.618 * 0.38 * 2, lift = 0.95 - (i / fronds) * 1.25 + (r() - 0.5) * 0.15, len = 0.55 + r() * 0.12;
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1, 1, 1, seg), p = g.attributes.position, u = g.attributes.uv;
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) + 0.5, out = p.getX(k) + 0.5, w = 0.155 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.9)), 0.6);
        p.setXYZ(k, side * out * w, lift * t * 0.52 - t * t * 0.5 - out * w * (0.35 + 0.5 * t), t * len * (1 - 0.18 * t) + out * w * 0.35); u.setXY(k, out, t);
      }
      g.computeVertexNormals(); g.rotateY(a); g.translate(0.21, 1.05, 0.02); parts.push(g);
    }
  }
  for (let i = 0; i < 5; i++) { const n = new THREE.SphereGeometry(0.028, 6, 5); n.translate(0.21 + Math.cos(i * 1.3) * 0.04, 0.99, 0.02 + Math.sin(i * 1.3) * 0.04); const u = n.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, -1, 0.5); parts.push(n); }
  return merge(parts);
}
/** Bangka: lofted hull with raised prow, curved booms, bamboo floats. */
function bangka() {
  const p: THREE.BufferGeometry[] = [], S = 22, R = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= S; i++) { const t = i / S * 2 - 1, w = 0.105 * Math.pow(1 - Math.pow(Math.abs(t), 2.4), 0.8) + 0.004, rise = Math.pow(Math.abs(t), 3.2) * (t > 0 ? 0.15 : 0.09);
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI, d = 0.12 * (1 - 0.5 * Math.pow(Math.abs(t), 3)); pos.push(-Math.cos(a) * w * (1 + 0.15 * Math.abs(Math.cos(a))), 0.075 + rise - Math.sin(a) * d, t * 0.86); uv.push(6.01 + (j / R) * 0.9, j / R); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); hull.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); hull.setIndex(idx); hull.computeVertexNormals(); p.push(hull);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const x of [-0.42, 0.42]) p.push(tag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, 0.05, -0.66), V(x, 0.0, -0.4), V(x, 0.0, 0.4), V(x, 0.06, 0.68)]), 10, 0.011, 5), 6));
  for (const z of [-0.34, 0.32]) p.push(tag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.42, 0.01, z), V(-0.26, 0.1, z), V(0, 0.115, z), V(0.26, 0.1, z), V(0.42, 0.01, z)]), 12, 0.008, 4), 6));
  p.push(box(0.15, 0.012, 0.09, 0, 0.09, -0.12, 6), box(0.15, 0.012, 0.09, 0, 0.09, 0.14, 6), box(0.012, 0.5, 0.012, 0, 0.32, -0.3, 6));
  return merge(p);
}

/* ---------- shading ---------- */
const buildFrag = /* glsl */ `
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float id=floor(vUv.x), u=fract(vUv.x); vec2 q=vec2(u,vUv.y); vec3 alb; float wet=0.;
  if(id<1.){ float sl=smoothstep(.0,.25,abs(fract(u*26.)-.5)*2.); alb=mix(mix(STONE,AMBER,.35),MOSS,.35)*.30*mix(.6,1.,sl)*(.75+.4*vn(vec2(u*26.,vUv.y*5.)+vI*50.)); }
  else if(id<3.){ float st=vn(vec2(atan(vN.x,vN.z)*38.+vI*9.,vW.y*26.)); float lay=fract(vW.y*17.); alb=mix(mix(SLATE,AMBER,.16),mix(STONE,AMBER,.35)*.5,st)*.55*mix(.55,1.05,lay); }
  else if(id<5.){ float co=.5+.5*sin((vW.x*cos(vI)+vW.z*sin(vI))*95.); alb=mix(mix(STONE,TEAL,.35),mix(STONE,AMBER,.5),step(.55,vI))*.26*(.75+.3*co)*(.65+.55*fbm(vW.xz*3.+vI*40.)); wet=.3; }
  else if(id<7.) alb=mix(SLATE,AMBER,.20)*(.40+.45*vn(vec2(u*5.,vUv.y*31.)+vI*17.));
  else alb=mix(mix(STONE,PAPER,.25),mix(TEAL,STONE,.55),step(.6,fract(vI*3.3)))*.46*(.62+.38*smoothstep(.02,.45,vUv.y))*(.78+.36*fbm(vW.xy*4.+vW.z*3.));
  vec3 V=normalize(cameraPosition-vW);
  vec3 amb=mix(mix(SLATE,STONE,.32)*2.4,mix(SLATE,STONE,.22)*1.35,uNight);
  vec3 K=normalize(uSun+vec3(-.35,.12,0));
  vec3 col=alb*(amb*(.42+.58*max(n.y*.6+.4,0.))+mix(AMBER,PAPER,.18)*5.*max(dot(n,K),0.)*(1.-smoothstep(0.,.5,uNight)));
  vec3 tm=townAt(vW.xz+n.xz*.35);
  float up=smoothstep(1.9,.1,vW.y-.6)*(.35+.65*clamp(1.-n.y*.8,0.,1.));
  col+=alb*mix(AMBER,PAPER,.12)*tm.b*8.*up*lampsOn();
  col+=sky(reflect(-V,n))*wet*.10*pow(1.-max(dot(n,V),0.),2.);
  col+=mix(STONE,AMBER,.3)*.05*pow(1.-abs(dot(n,V)),3.);
  gl_FragColor=done(air(col,vW),1.);
}`;
const palmVert = /* glsl */ `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI; uniform float uTime;
void main(){ vUv=uv; vI=aSeed; vec4 w=instanceMatrix*vec4(position,1.); float k=max(position.y,0.); float tip=uv.x<0.?0.:uv.y;
  w.x+=(sin(uTime*.7+w.x*.3+w.z*.2)*.018*k+sin(uTime*1.9+uv.y*3.+aSeed*40.+position.z*6.)*.022*tip); w.y+=sin(uTime*1.5+aSeed*30.+position.x*7.)*.016*tip;
  vW=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const palmFrag = /* glsl */ `
void main(){
  vec3 V=normalize(cameraPosition-vW), n=normalize(vN); if(dot(n,V)<0.) n=-n; float a=1.; vec3 alb;
  if(vUv.x>=0.){
    float s=vUv.x, f=abs(fract(vUv.y*30.-s*1.5)-.5)*2., fw=fwidth(vUv.y*30.-s*1.5)*2.;
    a=mix(1.-smoothstep(mix(.92,.38,s)-fw,mix(.92,.38,s)+fw,f),.62,smoothstep(.6,1.5,fw)); a=max(a,smoothstep(.09,.05,s)); if(a<.12) discard;
    alb=mix(FOREST*1.0,MOSS*1.25,.25+.5*vI+.3*vUv.y); alb=mix(alb,mix(AMBER,MOSS,.75)*.7,smoothstep(.7,1.,vUv.y)*.35);
  } else alb=mix(SLATE,STONE,.28)*(.55+.45*step(.35,fract(vUv.y*26.)));
  vec3 amb=mix(mix(SLATE,STONE,.32)*2.2,mix(SLATE,STONE,.20)*1.25,uNight);
  float back=max(dot(-V,uSun),0.), day=1.-smoothstep(0.,.5,uNight);
  vec3 col=alb*(amb*(.45+.55*abs(n.y))+mix(AMBER,PAPER,.15)*day*(2.8*max(dot(n,uSun),0.)+2.2*pow(back,4.)));
  vec3 tm=townAt(vW.xz); col+=alb*mix(AMBER,PAPER,.1)*tm.b*10.*smoothstep(2.4,.5,vW.y)*(.5+.5*max(-n.y,0.))*lampsOn();
  gl_FragColor=vec4(air(col,vW),a);
}`;
const windowFrag = /* glsl */ `
void main(){
  float on=smoothstep(vI*.32,vI*.32+.1,uNight+.02);
  vec2 g=abs(fract(vUv*vec2(2.,1.))-.5); float fr=smoothstep(.50,.44,g.x)*smoothstep(.5,.46,g.y);
  float curtain=mix(.55,1.,smoothstep(.0,.35,abs(vUv.x-.5)))*(.8+.25*sin(vUv.x*42.));
  vec3 room=mix(AMBER,PAPER,.12+.22*fract(vI*9.))*mix(.8,2.1,fract(vI*5.))*mix(.55,1.15,vUv.y)*mix(1.,curtain,step(.5,fract(vI*17.)));
  gl_FragColor=done(air(mix(SLATE*.22+sky(vec3(0,.2,1))*.12,room*fr+SLATE*.05,on),vW),1.);
}`;
const glowVert = /* glsl */ `
attribute float aSize; attribute float aSeed; varying float vI; varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uSize;
void main(){ vI=aSeed; vW=position; vN=vec3(0); vUv=vec2(0); vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(aSize*uSize/-m.z,2.,120.); }`;
const glowFrag = /* glsl */ `
void main(){
  float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
  float on=vI<1.?smoothstep(.12+vI*.2,.24+vI*.2,uNight):smoothstep(.5,.85,uNight);
  float far=distance(vW,cameraPosition);
  float a=(pow(1.-r,3.)*.10+smoothstep(.17,.06,r)*3.2)*on*exp(-far*.0045)*(1.-uUnder);
  gl_FragColor=done(mix(AMBER,PAPER,smoothstep(.2,.05,r)*.45)*a,1.);
}`;

/** The water main along the shore: teal and moving while supply holds, still and amber once cut. */
const mainFrag = /* glsl */ `uniform float uMains;
void main(){ float cut=smoothstep(.12,.35,abs(vW.x+15.)), fl=vW.x>-15.?uFlow.x:uFlow.y;
  float run=pow(.5+.5*sin(vW.x*2.4+uTime*3.),4.);
  vec3 c=mix(AMBER*(1.0+.35*sin(uTime*1.8)),mix(TEAL*2.4,STONE,.35)*(.45+1.5*run),fl);
  gl_FragColor=vec4(c,uMains*cut*mix(step(.42,fract(vW.x*1.6))*.95,.92,fl)); }`;

const REG = { x0: -48, z0: -66, w: 80, d: 40 };
function layout(h: Heights) {
  const r = rng(42), phone = small();
  const huts: Placement[] = [], flats: Placement[] = [], panes: Placement[] = [], palms: Placement[] = [], farPalms: Placement[] = [], boats: Placement[] = [], posts: Placement[] = [];
  const glow: number[] = [], size: number[] = [], seed: number[] = [], pools: [number, number, number, number][] = [], shade: [number, number, number, number][] = [];
  const lamp = (x: number, y: number, z: number, s: number, k = r()) => { glow.push(x, y, z); size.push(s); seed.push(k); };
  const X = -17, ch = { x: X, z: shoreAt(h, X) + 5.2 }, road = (x: number) => shoreAt(h, x) + 2.15 + Math.sin(x * 0.45) * 0.22;
  const taken: [number, number, number][] = [[ch.x, ch.z, 2.1], [ch.x, ch.z + 2, 1.7]];
  const free = (x: number, z: number, d: number) => taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > t[2] + d);
  for (let i = 0; i < 1500 && huts.length + flats.length < (phone ? 74 : 104); i++) {
    const x = -39 + r() * 53, z0 = shoreAt(h, x), z = z0 + 1.15 + r() * r() * 8.2, y = h.at(x, z), nip = r() < (z - z0 < 2 ? 0.75 : 0.42);
    if (y < 0.2 || Math.abs(z - road(x)) < 0.5 || !free(x, z, 0.44)) continue;
    const face = z < road(x) ? Math.PI : 0, ry = face + (z < road(x) ? 0 : Math.PI) + (r() - 0.5) * 0.45, s = 0.5 + r() * 0.14, k = r();
    taken.push([x, z, 0.42]); (nip ? huts : flats).push({ x, y: y - 0.02, z, ry, s, sy: 0.95 + r() * 0.15, seed: k }); shade.push([x, z, 0.62, 0.85]);
    const spots = nip ? [[0.2, 0.62, 0.355, 0, 0.2, 0.24], [-0.24, 0.63, 0.355, 0, 0.19, 0.2], [0.475, 0.63, 0, Math.PI / 2, 0.24, 0.19], [-0.475, 0.63, 0, -Math.PI / 2, 0.24, 0.19], [0, 0.63, -0.395, Math.PI, 0.26, 0.19]]
      : [[-0.3, 0.36, 0.416, 0, 0.26, 0.19], [0.596, 0.36, 0, Math.PI / 2, 0.24, 0.18], [-0.596, 0.36, 0, -Math.PI / 2, 0.24, 0.18], [-0.25, 0.36, -0.416, Math.PI, 0.24, 0.18], [0.28, 0.36, -0.416, Math.PI, 0.24, 0.18]];
    for (const [dx, dy, dz, rot, w, hh] of spots) {
      if (r() < 0.38) continue;
      const c = Math.cos(ry), q = Math.sin(ry), kk = r();
      const px = x + (dx * c + dz * q) * s, pz = z + (-dx * q + dz * c) * s;
      panes.push({ x: px, y: y - 0.02 + dy * s, z: pz, ry: ry + rot, sx: w * s, sy: hh * s, seed: kk });
      const o = ry + rot; pools.push([px + Math.sin(o) * 0.35, pz + Math.cos(o) * 0.35, 0.55, 0.32]);
    }
  }
  for (let x = -37; x < 13; x += 2.9) { const z = road(x) - 0.3, y = h.at(x, z); if (y < 0.1) continue; posts.push({ x, y, z, seed: r() }); lamp(x, y + 0.9, z - 0.17, 0.5, r() * 0.5); pools.push([x, z - 0.2, 1.75, 0.95]); }
  const cy = h.at(ch.x, ch.z); pools.push([ch.x + 1.6, ch.z - 1.9, 2.0, 0.9], [ch.x - 0.8, ch.z - 2, 1.6, 0.8]); shade.push([ch.x, ch.z, 1.7, 0.7]);
  const pr = { x: -5.4, z: shoreAt(h, -5.4) + 0.5 }; for (const k of [1.4, 4.7]) { posts.push({ x: pr.x + 0.3, y: 0.3, z: pr.z - k, seed: 0.3 }); lamp(pr.x + 0.3, 1.2, pr.z - k - 0.17, 0.55, 0.1); }
  let li = 0; lampPositions[li++].set(pr.x + 0.3, 1.2, pr.z - 1.6); lampPositions[li++].set(pr.x + 0.3, 1.2, pr.z - 4.9);
  for (let x = -31.2; x < 9 && li < 8; x += 5.8) { const z = road(x) - 0.4; lampPositions[li++].set(x, h.at(x, z) + 0.9, z); }
  for (const [x, z] of [[-34, -232], [-12, -262], [31, -246], [58, -270]] as const) { if (li < LAMPS) lampPositions[li++].set(x, 0.9, z); lamp(x, 0.9, z, 2.2, 1.6); lamp(x + 1.2, 0.8, z, 1.3, 1.7); }
  const want = phone ? 430 : 1000;
  for (let k = 0; k < want * 14 && palms.length + farPalms.length < want; k++) {
    const shore = r() < 0.55, x = -84 + r() * 168, z = shore ? shoreAt(h, x) + 0.7 + r() * r() * 9.5 : -46 - r() * 40, y = h.at(x, z);
    if (y < 0.22 || y > 2.6) continue;
    if (!shore && Math.sin(x * 0.55 + Math.sin(z * 0.4) * 2) + Math.sin(z * 0.62) < 1.2) continue;
    const inTown = x > -40 && x < 15 && shore; if (inTown && (r() < 0.45 || Math.abs(z - road(x)) < 0.28 || !free(x, z, 0.12))) continue;
    const s = 0.82 + r() * 0.5, d = Math.min(Math.hypot(x - 8, z + 73), Math.hypot(x - 2, z + 93), Math.hypot(x - 11, z + 89));
    (d < 17 ? palms : farPalms).push({ x, y, z, ry: r() * 6.28, rz: (r() - 0.5) * 0.2, s, seed: r() }); shade.push([x, z, 0.34, 0.5]);
  }
  for (const [x, off, ry, land] of [[-3.0, -2.6, 1.9, 0], [-0.6, -4.6, 1.7, 0], [-8.8, -2.9, 2.2, 0], [-12.5, -1.7, 2, 0], [-15, -4.2, 1.6, 0], [-21, -2.4, 2.1, 0], [3.4, -3.2, 1.8, 0], [-9.6, 0.62, 2.7, 1], [-7.7, 0.7, 3.3, 1], [1.2, 0.66, 2.9, 1], [-13.4, 0.6, 3.1, 1]] as const) {
    const z = shoreAt(h, x) + off; boats.push({ x, y: land ? h.at(x, z) + 0.05 : 0, z, ry, rz: land ? 0.13 : 0, s: 0.92, seed: r() }); if (land) shade.push([x, z, 0.62, 0.9]);
  }
  return { huts, flats, panes, palms, farPalms, boats, posts, church: { ...ch, y: cy - 0.05 }, pier: { x: pr.x, y: 0, z: pr.z }, glow, size, seed, pools, shade, road };
}

/** Paints contact shade, footpaths and lamp pools into one small texture. */
function paint(p: ReturnType<typeof layout>, h: Heights) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d")!, k = c.width / REG.w;
  const X = (x: number) => (x - REG.x0) * k, Z = (z: number) => (REG.z0 - z) * k;
  g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter";
  g.lineCap = g.lineJoin = "round"; g.filter = "blur(4px)"; g.strokeStyle = "rgb(0,200,0)"; g.lineWidth = 0.46 * k; g.beginPath();
  for (let x = -41; x < 16; x += 0.5) g.lineTo(X(x), Z(p.road(x))); g.stroke();
  g.lineWidth = 0.2 * k; for (const b of [...p.huts, ...p.flats]) { g.beginPath(); g.moveTo(X(b.x), Z(b.z)); g.lineTo(X(b.x + 0.4), Z(p.road(b.x + 0.4))); g.stroke(); }
  g.filter = "none";
  const blob = (x: number, z: number, r: number, a: number, col: string) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k); for (let i = 0; i <= 6; i++) { const t = i / 6; q.addColorStop(t, `rgba(${col},${a * Math.pow(1 - t, 2.1)})`); } g.fillStyle = q; g.fillRect(X(x) - r * k, Z(z) - r * k, 2 * r * k, 2 * r * k); };
  for (const [x, z, r, a] of p.shade) blob(x, z, r, a, "255,0,0");
  for (const [x, z, r, a] of p.pools) blob(x, z, r, a, "0,0,255");
  void h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}

const herdVert = /* glsl */ `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vI; uniform float uTime;
void main(){ vUv=uv; vI=aSeed; vec3 o=instanceMatrix[3].xyz; float t=uTime*.05+.08; float f=fract(t+o.z*.004);
  vec3 p=position; float fl=sin(uTime*5.2+aSeed*9.); p.y+=abs(p.x)*fl*.55; p.x*=1.-.18*abs(fl);
  vec3 w=vec3(18.-f*46.,5.2+sin(f*6.+aSeed)*.5,-57.-f*7.)+o; w+=p.zyx*vec3(-1.,1.,1.)*.19*smoothstep(8.,13.,distance(w,cameraPosition)); vW=w; vN=vec3(0,1,0); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const herdFrag = "void main(){ gl_FragColor=done(air(mix(STONE,PAPER,.65)*(.42+.25*max(dot(normalize(vW-cameraPosition),uSun),0.)),vW),1.); }";

export function CoastalTown() {
  const [height] = useTexture(terrainMaps);
  const parts = useMemo(() => {
    const h = readHeights(height.image as HTMLImageElement), p = layout(h), D = { side: THREE.DoubleSide } as const;
    U.uTown.value = paint(p, h);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.Float32BufferAttribute(p.glow, 3)); pg.setAttribute("aSize", new THREE.Float32BufferAttribute(p.size, 1)); pg.setAttribute("aSeed", new THREE.Float32BufferAttribute(p.seed, 1));
    const glow = new THREE.Points(pg, shader(glowFrag, { vertexShader: glowVert, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.frustumCulled = false; glow.renderOrder = 5; over(glow);
    const wing = new THREE.BufferGeometry(); // egret: two swept wings and a body
    wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.3, 0.9, 0, -0.1, 0, 0, -0.12, 0, 0, 0.3, 0, 0, -0.12, -0.9, 0, -0.1, 0.05, 0, 0.5, -0.05, 0, 0.5, 0, 0, -0.45], 3));
    wing.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(27), 3)); wing.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(18), 2));
    const r = rng(3), birds = Array.from({ length: 11 }, (_, i) => ({ x: Math.abs(i - 4) * 0.62 + r() * 0.3, y: r() * 0.4, z: (i - 4) * 0.55 + r() * 0.2, seed: r() }));
    const palmMat = () => shader(palmFrag, { ...D, vertexShader: palmVert, alphaToCoverage: true });
    const all: THREE.Object3D[] = [
      instances(kubo(), shader(buildFrag, D), p.huts), instances(bungalow(), shader(buildFrag, D), p.flats),
      instances(church(), shader(buildFrag, D), [{ ...p.church, ry: Math.PI - 0.55, s: 0.62, seed: 0.1 }]), instances(pier(), shader(buildFrag, D), [{ ...p.pier, seed: 0.4 }]),
      instances(post(), shader(buildFrag), p.posts), instances(new THREE.PlaneGeometry(1, 1), shader(windowFrag, D), p.panes),
      instances(palm(17, 7), palmMat(), p.palms), instances(palm(11, 4), palmMat(), p.farPalms), instances(bangka(), shader(buildFrag, D), p.boats), glow,
    ];
    for (const o of all) zone(o, 1.6, 9.6);
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 52 }, (_, i) => { const x = 12.5 - i * 0.97, z = p.road(x) - 0.55; return new THREE.Vector3(x, Math.max(0.35, h.at(x, z)) + 0.14, z); }));
    const pipe = over(new THREE.Mesh(new THREE.TubeGeometry(line, 260, 0.055, 6), shader(mainFrag, { transparent: true, depthWrite: false, depthTest: false }))); pipe.frustumCulled = false; pipe.renderOrder = 6;
    return [...all, zone(pipe, 4.6, 7.3), zone(instances(wing, shader(herdFrag, { ...D, vertexShader: herdVert }), birds), 2, 5.4)];
  }, [height]);
  return <>{parts.map((o) => <primitive key={o.uuid} object={o} />)}</>;
}
