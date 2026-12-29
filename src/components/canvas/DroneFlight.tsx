"use client";
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { field, lots } from "@/lib/demo";
import { over } from "./zones";
import { merge, shader, U } from "./shared";

const pathFrag = /* glsl */ `uniform float uScan; void main(){ float a=step(vUv.x,uScan)*(.25+.75*smoothstep(uScan-.5,uScan,vUv.x)); if(a<.01) discard; gl_FragColor=done(AMBER*1.5,a*.85); }`;
const droneFrag = /* glsl */ `void main(){ vec3 n=normalize(vN); gl_FragColor=done(air(mix(STONE,PAPER,.4)*(.12+.22*max(n.y,0.)),vW),1.); }`;
const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(10, 2.6, -51), new THREE.Vector3(7.6, 5, -54), new THREE.Vector3(3.4, 5.4, -59), new THREE.Vector3(-2.5, 4.4, -66)]);

const goal = new THREE.Vector3();

export function DroneFlight() {
  const { path, drone, beam } = useMemo(() => {
    const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.015, 5), shader(pathFrag, { transparent: true, depthWrite: false }, { uScan: U.uScan }));
    const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.16, 0.05, 0.10)];
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const arm = new THREE.BoxGeometry(0.22, 0.014, 0.014); arm.rotateY(Math.atan2(-z, x)); arm.translate(x * 0.1, 0.01, z * 0.1);
      const rotor = new THREE.CylinderGeometry(0.095, 0.095, 0.005, 16); rotor.translate(x * 0.17, 0.04, z * 0.17); parts.push(arm, rotor);
    }
    const drone = new THREE.Mesh(merge(parts), shader(droneFrag)); drone.scale.setScalar(1.7);
    over(path);
    const g = new THREE.ConeGeometry(1, 1, 4, 1, true); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0);
    const beam = over(new THREE.Mesh(g, shader("void main(){ gl_FragColor=done(AMBER*(.05+.16*pow(vUv.y,2.)),1.); }", { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); beam.frustumCulled = false;
    return { path, drone, beam };
  }, []);
  useFrame((_, dt) => {
    const t = Math.min(1, U.uScan.value), k = field.lot;
    drone.visible = t > 0.005 && U.uNight.value < 0.25; path.visible = drone.visible && k < 0;
    curve.getPointAt(t, goal);
    if (k >= 0 && t > 0.6) { const l = lots[k]; goal.set(l.x + l.rows[0].length * l.px * (0.08 + 0.84 * field.reveal), 3.1, l.cz); }
    goal.y += Math.sin(U.uTime.value * 1.3) * 0.05;
    if (k < 0) drone.position.copy(goal); else drone.position.lerp(goal, 1 - Math.exp(-Math.min(dt, 0.05) * 5));
    drone.rotation.y = 0.5 + Math.sin(U.uTime.value * 0.7) * 0.05; drone.rotation.z = THREE.MathUtils.clamp((drone.position.x - goal.x) * 0.12, -0.3, 0.3);
    beam.visible = drone.visible && k >= 0 && field.reveal > 0 && field.reveal < 1;
    if (beam.visible) { const l = lots[k]; beam.position.set(drone.position.x, 1.1, l.cz); beam.scale.set(0.35, drone.position.y - 1.15, l.rows.length * l.px * 0.62); }
  });
  return <><primitive object={path} /><primitive object={drone} /><primitive object={beam} /></>;
}
