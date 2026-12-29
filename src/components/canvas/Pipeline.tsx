"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { stats } from "@/lib/stats";
import { small, U } from "./shared";

/** Textures of the opaque scene, read by water, mist and the final grade. */
export const P = {
  uScene: { value: null as THREE.Texture | null }, uDepth: { value: null as THREE.Texture | null },
  uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.12, 1400) },
  uProj: { value: new THREE.Matrix4() }, uIPV: { value: new THREE.Matrix4() },
};
export const depthGlsl = /* glsl */ `
uniform sampler2D uScene,uDepth; uniform vec2 uRes,uNF; uniform mat4 uProj;
float viewZ(vec2 uv){ float z=textureLod(uDepth,uv,0.).r; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
`;
/** Focus distance and blur strength, written by the camera rig. */
export const lens = { focus: { value: 20 }, blur: { value: 0 }, line: { value: 9 } };

const vert = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const pass = (frag: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: "varying vec2 vUv;\n" + frag, uniforms, depthTest: false, depthWrite: false, ...o });

const copyFrag = "uniform sampler2D uScene,uDepth; void main(){ gl_FragColor=textureLod(uScene,vUv,0.); gl_FragDepth=textureLod(uDepth,vUv,0.).r; }";
const downFrag = /* glsl */ `uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(float x,float y){ vec3 c=min(texture2D(t,vUv+px*vec2(x,y)).rgb,vec3(12.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.30,1.1,l); c/=1.+l*.12; } return c; }
void main(){ vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625; gl_FragColor=vec4(c,1.); }`;
const upFrag = /* glsl */ `uniform sampler2D t; uniform vec2 px; uniform float w;
void main(){ vec3 c=vec3(0); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=texture2D(t,vUv+px*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor=vec4(c*w,1.); }`;
const finalFrag = /* glsl */ `
uniform sampler2D uColor,uBloom; uniform float uFocus,uBlur,uLine,uTime,uUnder,uNight; uniform mat4 uIPV; uniform vec3 uCam;
${depthGlsl}
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float coc(float d){ return clamp((d-uFocus)/max(d,.3),-1.,1.)*uBlur; }
vec3 lensed(vec2 uv){
  float c0=abs(coc(viewZ(uv)));
  vec3 c=texture2D(uColor,uv).rgb; if(uBlur<.02) return c;
  float n=1.,r0=6.283*h(gl_FragCoord.xy);
  for(int i=1;i<=TAPS;i++){
    float a=float(i)*2.39996+r0, r=sqrt(float(i)/float(TAPS));
    vec2 q=uv+vec2(cos(a),sin(a))*r*uBlur*vec2(uRes.y/uRes.x,1.)*.011;
    float cs=abs(coc(viewZ(q)));
    float w=smoothstep(r*uBlur-.25,r*uBlur+.05,max(cs,min(c0,cs+.12)));
    c+=min(texture2D(uColor,q).rgb,vec3(5.))*w; n+=w;
  }
  return c/n;
}
void main(){
  vec2 uv=vUv, m=uv-.5;
  if(uUnder>.5) uv+=vec2(sin(uv.y*13.+uTime*.9),cos(uv.x*11.+uTime*.7))*.0011;
  vec3 c=lensed(uv);
  float ca=dot(m,m)*.0045; c.r=mix(c.r,texture2D(uColor,uv+m*ca).r,.7*step(uBlur,.4)); c.b=mix(c.b,texture2D(uColor,uv-m*ca).b,.7*step(uBlur,.4));
  c+=texture2D(uBloom,uv).rgb*.62;
  // The surface crossing the lens
  if(abs(uLine)<.6){
    vec4 w4=uIPV*vec4(vUv*2.-1.,-1.,1.); vec3 dir=normalize(w4.xyz/w4.w-uCam);
    float y=uLine+dir.y*.5+.013*sin(vUv.x*4.3+uTime*1.3)+.006*sin(vUv.x*11.-uTime*2.1+1.7*sin(vUv.x*3.))+.0022*sin(vUv.x*37.+uTime*4.);
    float below=smoothstep(.0012,-.0012,y);
    if(uUnder<.5){ vec3 u=texture2D(uColor,uv+vec2(sin(vUv.y*40.+uTime*3.),0.)*.006).rgb; c=mix(c,vec3(.0105,.055,.064)*(1.+2.2*exp(y*7.))+u*.28,below); }
    else c=mix(c,c*.55+vec3(.02,.028,.032),1.-below);
    c*=1.-.55*exp(-pow(abs(y-.006)*150.,2.)); c+=vec3(.30,.42,.41)*exp(-pow(abs(y+.0015)*620.,1.5))*.55;
  }
  // Grade: cool shadows, warm highlights, soft shoulder
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(c,c*vec3(.90,1.0,1.07),smoothstep(.16,.0,l)*.7); c=mix(vec3(l),c,1.08);
  c*=1.12; c=mix(c,vec3(1.)-exp(-(c-.42)/.58)*.58,step(.42,c));
  c*=1.-.42*smoothstep(.25,.95,length(m*vec2(1.05,1.15)));
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
  c=mix(c,c*c*(3.-2.*c),.16);
  float g=h(gl_FragCoord.xy*.731+fract(uTime)*61.)-.5; c+=g*mix(.030,.016,smoothstep(.0,.6,l));
  gl_FragColor=vec4(c,1.);
}`;

export function Pipeline() {
  const gl = useThree((s) => s.gl), size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr);
  const r = useMemo(() => {
    const phone = small(), half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    const A = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4) });
    A.depthTexture!.minFilter = A.depthTexture!.magFilter = THREE.NearestFilter;
    const B = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: phone ? 0 : 2 });
    const mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }));
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); tri.frustumCulled = false;
    const stage = new THREE.Scene(); stage.add(tri);
    const px = { value: new THREE.Vector2() }, src = { value: null as THREE.Texture | null }, first = { value: 0 }, w = { value: 1 };
    P.uScene.value = A.texture; P.uDepth.value = A.depthTexture;
    return {
      phone, A, B, mips, tri, stage, cam: new THREE.Camera(), px, src, first, w, scale: 1, slow: 0, fast: 0, warm: 0,
      copy: pass(copyFrag, { uScene: P.uScene, uDepth: P.uDepth }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }),
      down: pass(downFrag, { t: src, px, first }),
      up: pass(upFrag, { t: src, px, w }, { blending: THREE.AdditiveBlending, transparent: true }),
      final: pass(finalFrag, { ...P, uColor: { value: B.texture }, uBloom: { value: mips[0].texture }, uFocus: lens.focus, uBlur: lens.blur, uLine: lens.line, uTime: U.uTime, uUnder: U.uUnder, uNight: U.uNight, uCam: { value: new THREE.Vector3() } }, { defines: { TAPS: phone ? 10 : 22 } }),
    };
  }, []);
  const fit = useMemo(() => () => {
    const w = Math.max(2, Math.round(size.width * dpr * r.scale)), h = Math.max(2, Math.round(size.height * dpr * r.scale));
    r.A.setSize(w, h); r.B.setSize(w, h); P.uRes.value.set(w, h);
    r.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }, [r, size, dpr]);
  useEffect(() => { fit(); }, [fit]);
  useEffect(() => () => { for (const t of [r.A, r.B, ...r.mips]) t.dispose(); }, [r]);

  useFrame(({ scene, camera }, dt) => {
    gl.info.autoReset = false; stats.calls = gl.info.render.calls; stats.tris = gl.info.render.triangles; stats.scale = r.scale; stats.frames++; gl.info.reset();
    // Hold the frame rate by lowering internal resolution, never the text
    if (++r.warm > 90 && dt < 0.2) {
      r.slow = dt > 1 / 42 ? r.slow + 1 : Math.max(0, r.slow - 2);
      if (r.slow > 45 && r.scale > 0.55) { r.scale = Math.max(0.55, r.scale - 0.12); r.slow = 0; r.warm = 0; fit(); }
    }
    const cam = camera as THREE.PerspectiveCamera;
    P.uProj.value.copy(cam.projectionMatrix); P.uNF.value.set(cam.near, cam.far);
    P.uIPV.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    r.final.uniforms.uCam.value.copy(cam.position);
    const auto = gl.autoClear; gl.autoClear = false;
    const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { r.tri.material = m; gl.setRenderTarget(to); gl.render(r.stage, r.cam); };
    cam.layers.set(0); gl.setRenderTarget(r.A); gl.clear(); gl.render(scene, cam);
    gl.setRenderTarget(r.B); gl.clear(); draw(r.copy, r.B);
    cam.layers.set(1); gl.setRenderTarget(r.B); gl.render(scene, cam); cam.layers.set(0);
    let from: THREE.WebGLRenderTarget = r.B;
    r.first.value = 1;
    for (const m of r.mips) { r.src.value = from.texture; r.px.value.set(1 / from.width, 1 / from.height); draw(r.down, m); from = m; r.first.value = 0; }
    for (let i = r.mips.length - 1; i > 0; i--) { r.src.value = r.mips[i].texture; r.px.value.set(1 / r.mips[i].width, 1 / r.mips[i].height); r.w.value = 0.72; draw(r.up, r.mips[i - 1]); }
    draw(r.final, null); gl.autoClear = auto;
  }, 1);
  return null;
}
