import type { Object3D } from "three";
/** Objects draw only while the camera is in their stretch of the journey. */
const list: { o: Object3D; from: number; to: number }[] = [];
export function zone<T extends Object3D>(o: T, from: number, to: number) { list.push({ o, from, to }); return o; }
export function showZones(t: number) { for (const z of list) z.o.visible = t >= z.from && t <= z.to; }
/** Drawn after the opaque scene, so these can read its colour and depth. */
export function over<T extends Object3D>(o: T) { o.traverse((c) => c.layers.set(1)); return o; }
