"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { journeyAt, keys, pausedRef, pointerRef, scrollProgressRef } from "@/lib/journey";
import { field, lamp, town, view } from "@/lib/demo";
import { lens } from "./Pipeline";
import { U } from "./shared";
import { showZones } from "./zones";

const { damp, lerp, smoothstep, clamp } = THREE.MathUtils;
const pos = new THREE.Vector3(), look = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ray = new THREE.Vector3(), aim3 = new THREE.Vector3(0, 0, -1);
const state = { t: -1, px: 0, py: 0 };
const scanFrom = 2.35, scanTo = 3.15; // journey range of the farmland survey

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const [path, aim] = useMemo(() => [
    new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.pos)), false, "centripetal"),
    new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.look)), false, "centripetal"),
  ], []);

  // Compose for the text: subject right of centre on wide screens, high on phones.
  useEffect(() => {
    const { width: w, height: h } = size, wide = w > 900;
    camera.fov = wide ? 36 : 52; camera.near = 0.12; camera.far = 1400;
    camera.setViewOffset(w, h, wide ? -w * 0.17 : 0, wide ? 0 : h * 0.12, w, h);
    camera.updateProjectionMatrix();
    U.uSize.value = h * (wide ? 1.35 : 0.95);
    return () => camera.clearViewOffset();
  }, [camera, size]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = journeyAt(scrollProgressRef.current);
    state.t = state.t < 0 ? target : damp(state.t, target, 5, dt);
    const n = keys.length - 1, u = clamp(state.t / n, 0, 1), i = Math.min(n - 1, Math.floor(state.t)), f = smoothstep(state.t - i, 0, 1);
    path.getPoint(u, pos); aim.getPoint(u, look);
    if (!pausedRef.current) U.uTime.value += dt;
    state.px = damp(state.px, pausedRef.current ? 0 : pointerRef.x, 2, dt); state.py = damp(state.py, pausedRef.current ? 0 : pointerRef.y, 2, dt);
    const reach = clamp(Math.abs(pos.y) * 0.03, 0.05, 0.7);
    side.subVectors(look, pos).normalize().cross(UP);
    pos.addScaledVector(side, state.px * reach);
    lens.line.value = pos.y;
    // Skip the few centimetres where the lens would straddle the surface
    if (pos.y < 0.16 && pos.y > -0.16) pos.y = pos.y >= 0 ? 0.16 : -0.16;
    camera.position.copy(pos); camera.lookAt(look.x, look.y - state.py * reach, look.z);
    const a = keys[i], b = keys[i + 1];
    U.uNight.value = lerp(a.night, b.night, f); U.uMist.value = lerp(a.mist, b.mist, f); U.uLamp.value = lerp(a.lamp, b.lamp, f);
    U.uUnder.value = pos.y < 0 ? 1 : 0;
    lens.focus.value = lerp(a.focus, b.focus, f); lens.blur.value = lerp(a.blur, b.blur, f) * (size.width > 900 ? 1 : 0.4);
    showZones(state.t);
    // Demo state: DOM controls write it, uniforms follow
    camera.updateMatrixWorld(); camera.getWorldDirection(U.uLook.value); view.camera = camera; view.t = state.t;
    ray.set(pointerRef.rx, pointerRef.ry, 0.5).unproject(camera).sub(camera.position).normalize();
    U.uRay.value.copy(ray); pointerRef.poke *= Math.exp(-dt * 1.6); U.uPoke.value = damp(U.uPoke.value, pausedRef.current ? 0 : pointerRef.poke, 6, dt);
    const aiming = lamp.on && state.t > 10.7; U.uNarrow.value = damp(U.uNarrow.value, aiming ? 1 : 0, 3, dt);
    aim3.lerp(aiming ? ray : U.uLook.value, 1 - Math.exp(-dt * 7)).normalize(); U.uAim.value.copy(aim3);
    U.uLot.value = field.lot; U.uHover.value = field.hover; U.uReveal.value = field.reveal;
    for (let k = 0; k < 4; k++) U.uDone.value[k] = field.done[k];
    U.uRain.value = damp(U.uRain.value, town.rain, 2, dt); U.uTurb.value = damp(U.uTurb.value, town.turbidity, 1.5, dt);
    U.uFlow.value.set(damp(U.uFlow.value.x, town.flowA, 3, dt), damp(U.uFlow.value.y, town.flowB, 3, dt));
    U.uMains.value = smoothstep(state.t, 4.6, 5.2) * (1 - smoothstep(state.t, 6.6, 7.3));
    U.uScan.value = clamp((state.t - scanFrom) / (scanTo - scanFrom), 0, 1);
  }, -1);
  return null;
}
