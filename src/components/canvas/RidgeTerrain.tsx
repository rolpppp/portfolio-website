"use client";
import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { readHeights, terrainGeometry } from "./terrain";
import { shader, small, U } from "./shared";
import { zone } from "./zones";
import { lots } from "@/lib/demo";
import { asset } from "@/lib/asset";

export const terrainMaps = [asset("terrain/height.png"), asset("terrain/normal.webp"), asset("terrain/fields.webp"), asset("terrain/shade.webp")];

const frag = /* glsl */ `
uniform sampler2D uNormal, uFields, uShade; uniform sampler2D uLots; uniform vec2 uLots4[4]; uniform float uScan, uTrees, uLot, uHover, uReveal, uMains, uDone[4];
vec3 crowns(vec2 p){ // nearest treetop: offset from its centre, height
  vec2 i=floor(p),f=fract(p); float m=9.; vec2 o=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g-f+vec2(h21(i+g),h21(i+g+17.3)); float d=dot(r,r)*(1.+.6*h21(i+g+5.1)); if(d<m){m=d;o=r;} }
  return vec3(-o,1.-min(m,1.)); }
void main(){
  vec2 uv=vec2((vW.x+90.)/180.,1.-(50.-vW.z)/180.);
  vec4 t=texture2D(uNormal,uv); vec4 f=texture2D(uFields,uv); f.r=textureLod(uFields,(floor(uv*1024.)+.5)/1024.,0.).r;
  #define KEY vec3(-.7048,.2913,-.6578)
  vec3 n; n.xz=vec2(t.r*2.-1.,-(t.g*2.-1.)); n.y=sqrt(max(.04,1.-dot(n.xz,n.xz)));
  float d=distance(cameraPosition,vW), slope=1.-n.y;
  float wood=smoothstep(1.25,1.8,vW.y)*(1.-f.b);
  // Forest canopy: crowns as bumps, fading with distance
  float cf=exp(-d*.022);
  vec3 k1=crowns(vW.xz*2.1+vn(vW.xz*3.)*.5), k2=crowns(vW.xz*4.7+9.);
  float c0=k1.z*.65+k2.z*.35;
  n=normalize(n+vec3(k1.x,0,k1.y)*1.15*cf*wood+vec3(k2.x,0,k2.y)*.5*cf*wood
    +vec3(vn(vW.xz*13.)-.5,0,vn(vW.zx*13.+40.)-.5)*1.5*wood*exp(-d*.05));
  vec3 V=normalize(cameraPosition-vW);
  vec3 sh=texture2D(uShade,uv).rgb; float lit=sh.r, ao=sh.g;
  vec3 tm=townAt(vW.xz);
  float sun=max(dot(n,KEY),0.)*lit;
  float skyL=.5+.5*n.y;
  vec3 alb=mix(FOREST*.62,MOSS*1.0,.55*fbm(vW.xz*.16)+.35*h21(floor(vW.xz*2.1)))*mix(1.,mix(.45,1.1,smoothstep(.45,.95,c0))*(.72+.56*vn(vW.xz*15.)),cf*wood);
  alb=mix(alb,mix(MOSS,STONE,.12)*.8,smoothstep(.45,.75,slope)*.4);
  alb*=mix(1.,.42,uTrees*wood*smoothstep(46.,30.,d));
  vec3 ground=mix(MOSS*.62,mix(MOSS,STONE,.10)*.75,fbm(vW.xz*.8))*(.75+.5*vn(vW.xz*19.));
  alb=mix(ground,alb,wood);
  float beach=smoothstep(1.02,.55,vW.y+.14*fbm(vW.xz*1.7));
  float wetSand=smoothstep(.26,.03,vW.y);
  vec3 sand=mix(STONE,AMBER,.12)*.36*(.78+.30*vn(vW.xz*2.3)+.22*vn(vW.xz*31.));
  sand*=mix(1.,.42,wetSand);
  alb=mix(alb,sand,beach);
  alb=mix(alb,mix(STONE,MOSS,.35)*.34*(.8+.4*vn(vW.xz*27.)),tm.g*.85*(1.-beach*.6));
  vec3 amb=mix(mix(SLATE,STONE,.30)*2.3,mix(SLATE,STONE,.20)*1.25,uNight);
  vec3 sunC=mix(AMBER,PAPER,.18)*7.2*(1.-smoothstep(.0,.55,uNight));
  vec3 col=alb*(amb*skyL*mix(.22,1.05,ao*ao)+sunC*sun);
  col+=alb*AMBER*pow(1.-max(dot(n,V),0.),3.)*1.5*max(dot(-V,uSun),0.)*(1.-uNight)*(1.-f.b)*lit;
  col*=1.-.72*tm.r;
  // Paddies: flooded cells mirror the sky, the rest stand in rows at different ages
  vec2 lu=vec2((vW.x+3.)/15.,(-53.-vW.z)/15.); vec4 L=vec4(0); int lid=0,near=0;
  if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.){ L=textureLod(uLots,lu,0.); lid=int(L.r*4.25+.2); near=int(L.a*4.25+.2); }
  float cell=f.r,wet=step(cell,.5)*(lid>0||near>0&&f.g<.8?0.:1.),a=floor(cell*5.)*.62+.3;
  vec2 rd=vec2(cos(a),sin(a)); float rr=dot(vW.xz,rd), rl=dot(vW.xz,vec2(-rd.y,rd.x));
  float nearK=exp(-d*.055);
  float tuft=smoothstep(.15,.75,(.5+.5*sin(rr*25.))*(.55+.75*vn(vec2(rl*9.,floor(rr*25./6.283)*3.7))));
  float age=fract(cell*7.31);
  vec3 crop=mix(mix(FOREST,MOSS,age)*1.15,mix(MOSS,mix(AMBER,STONE,.4),.16)*1.1,smoothstep(.80,1.,age))*mix(.62,.35+.95*tuft,nearK)*(.8+.35*fbm(vW.xz*.9));
  crop*=amb*1.35+sunC*.17*(.6+.6*tuft*nearK);
  vec3 rn=normalize(vec3((vn(vW.xz*6.+uTime*.25)-.5)*.022,1.,(vn(vW.zx*6.-uTime*.2)-.5)*.022));
  vec3 R=reflect(-V,rn); R.y=abs(R.y);
  float fr=.20+.80*pow(1.-max(V.y,0.),2.2);
  float gs=max(dot(normalize(R*vec3(1.,.55,1.)),normalize(uSun*vec3(1.,.55,1.))),0.);
  vec3 glint=(1.-smoothstep(.1,.5,uNight))*(mix(AMBER,PAPER,.25)*(pow(gs,90.)*1.1+pow(gs,9.)*.20));
  vec3 pool=mix(mix(MOSS,TEAL,.45)*.22,skyC(vec3(R.x*.8,R.y*.62,R.z),1.)*1.45,fr)+glint*(.35+.65*fr);
  float seedl=smoothstep(.62,.9,sin(rr*31.)*sin(rl*31.))*step(.24,cell);
  pool=mix(pool,MOSS*amb*.9,seedl*.55*nearK);
  vec3 bank=mix(MOSS,STONE,.10)*(.55+.55*vn(vW.xz*17.))*(amb*1.2+sunC*.12);
  float bk=smoothstep(.70,.95,f.g+.22*(vn(vW.xz*9.)-.5));
  vec3 field=mix(crop,pool,wet);
  field*=1.-.45*smoothstep(.35,.8,f.g)*(1.-bk);          // water-line shade beside each bank
  field=mix(field,bank,bk);
  col=mix(col,field,f.b);
  // The river that drains the valley
  float rx=7.+9.*sin(vW.z*.06)+3.*sin(vW.z*.19+1.), rv=exp(-pow((vW.x-rx)/1.1,2.))*smoothstep(-42.,-50.,vW.z)*smoothstep(-91.,-88.,vW.z);
  rv+= .18*(vn(vW.xz*2.)-.5)*step(.1,rv);
  col=mix(col,mix(MOSS,STONE,.10)*.55*(amb+sunC*.15),smoothstep(.10,.30,rv));
  col=mix(col,mix(mix(MOSS,TEAL,.5)*.18,skyC(vec3(R.x*.8,R.y*.62,R.z),1.)*1.45,fr)+glint*(.35+.65*fr),smoothstep(.40,.50,rv));
  // Four survey lots. Each square is one classified pixel; the percentages are counted from these.
  if(lid>0||near>0){
    float pick=near>0&&near==int(uLot)+1?1.:0., hov=near>0&&near==int(uHover)+1?1.:0.;
    if(lid>0){
      vec2 o=uLots4[lid-1]; vec2 gp=abs(fract(vec2(vW.x-o.x,o.y-vW.z)/.14)-.5); float sq=smoothstep(.5,.40,max(gp.x,gp.y));
      vec3 dry=mix(MOSS,mix(AMBER,SLATE,.42),.45)*(.55+.6*vn(vW.xz*13.))*(amb*1.35+sunC*.2);
      col=mix(col,dry,L.g*.62);
      float seen=max(pick*step(L.b,uReveal)*step(.001,uReveal),uDone[lid-1]), hold=mix(.55,1.,pick);
      vec3 cls=mix(mix(TEAL,STONE,.42)*.85,AMBER*.78,L.g);
      col=mix(col,mix(col*.45,cls,.72),seen*sq*hold);
      col+=AMBER*pick*exp(-pow((L.b-uReveal)*26.,2.))*step(.001,uReveal)*step(uReveal,.999)*1.6;
    }
    float edge=smoothstep(.40,.62,f.g)*smoothstep(.98,.76,f.g)*(lid>0?0.:1.);
    col+=edge*mix(STONE*(.32+.5*hov),AMBER*.95,pick)*smoothstep(.55,1.,uScan);
  }
  col+=(alb+.012)*mix(AMBER,PAPER,.12)*tm.b*7.5*(1.-.55*uMains)*lampsOn()*(1.-.6*tm.r);
  col+=mix(AMBER,PAPER,.1)*tm.b*wetSand*.10*lampsOn();
  if(vW.y<0.){
    float shal=smoothstep(-10.,-.2,vW.y);
    vec3 bed=mix(TEAL,STONE,.18)*(.35+.5*fbm(vW.xz*.5));
    vec3 wcol=bed*(.7+caustic(vW.xz)*.9*shal);
    col=uUnder>.5?wcol:mix(col*.4,TEAL*.4,smoothstep(0.,-2.,vW.y));
  }
  gl_FragColor=done(air(col,vW),1.);
}`;

/** Lots as a lookup: R lot number, G damaged, B scan order, A lot number grown past its edge. */
function lotTexture() {
  const n = 256, d = new Uint8Array(n * n * 4), id = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -3 + ((i + 0.5) / n) * 15, z = -53 - ((j + 0.5) / n) * 15, k = (j * n + i) * 4;
    lots.forEach((l, q) => { const u = Math.floor((x - l.x) / l.px), v = Math.floor((l.z - z) / l.px), c = l.rows[v]?.[u]; if (c === "h" || c === "d") { id[j * n + i] = q + 1; d[k] = (q + 1) * 60; d[k + 1] = c === "d" ? 255 : 0; d[k + 2] = ((u + 0.5) / l.rows[0].length) * 255; } });
  }
  const R = 7;
  for (let j = R; j < n - R; j++) for (let i = R; i < n - R; i++) { let m = id[j * n + i]; for (let a = -R; a <= R && !m; a++) for (let b = -R; b <= R && !m; b++) if (a * a + b * b <= R * R) m = id[(j + a) * n + i + b]; d[(j * n + i) * 4 + 3] = m * 60; }
  const t = new THREE.DataTexture(d, n, n); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

export function RidgeTerrain() {
  const [height, normal, fields, shade] = useTexture(terrainMaps);
  const { geometry, material } = useMemo(() => {
    for (const t of [normal, fields, shade]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; }
    const h = readHeights(height.image as HTMLImageElement);
    return {
      geometry: terrainGeometry(h, small() ? 240 : 420),
      material: shader(frag, {}, { uNormal: { value: normal }, uFields: { value: fields }, uShade: { value: shade }, uTrees: { value: 1 }, uLots: { value: lotTexture() }, uLots4: { value: lots.map((l) => new THREE.Vector2(l.x, l.z)) }, uScan: U.uScan }),
    };
  }, [height, normal, fields, shade]);
  const mesh = useMemo(() => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; return zone(m, 0, 11); }, [geometry, material]);
  return <primitive object={mesh} />;
}
