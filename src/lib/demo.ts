import * as THREE from "three";
import raw from "@/data/lots.json";
import { OrganismId } from "./journey";

/** Mutable demo state. The DOM controls write it, the render loop reads it. */
export const field = { lot: -1, reveal: 0, hover: -1, done: [0, 0, 0, 0] };
export const town = { rain: 0, turbidity: 0, flowA: 1, flowB: 1 };
export const lamp = { on: false };
export const view = { camera: null as THREE.PerspectiveCamera | null, t: 0 };

/* ---------- farmland ---------- */
export type Lot = { x: number; z: number; px: number; cx: number; cz: number; rows: string[] };
export const lots = raw as Lot[];
/** Counted from the pixels that are drawn, never typed in. */
export const counts = lots.map((l) => {
  const s = l.rows.join(""), damaged = s.split("d").length - 1, total = damaged + s.split("h").length - 1;
  return { damaged, total, share: damaged / total };
});
export type Band = "No loss" | "Partial loss" | "Total loss";
export const bands: Band[] = ["No loss", "Partial loss", "Total loss"];
export const bandOf = (share: number): Band => (share <= 0.1 ? "No loss" : share < 0.9 ? "Partial loss" : "Total loss");

/* ---------- picking ---------- */
const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.05);
export function rayAt(cx: number, cy: number) {
  if (!view.camera) return null;
  ndc.set((cx / innerWidth) * 2 - 1, 1 - (cy / innerHeight) * 2);
  caster.setFromCamera(ndc, view.camera);
  return caster.ray;
}
export function lotAt(cx: number, cy: number) {
  if (view.t < 2.55 || view.t > 4.4) return -1;
  const r = rayAt(cx, cy); if (!r || !r.intersectPlane(ground, hit)) return -1;
  return lots.findIndex((l) => { const i = Math.floor((hit.x - l.x) / l.px), j = Math.floor((l.z - hit.z) / l.px), c = l.rows[j]?.[i]; return c === "h" || c === "d"; });
}
export const animals = {} as Record<OrganismId, { box: THREE.Box3; from: THREE.Vector3; grow: number }>;
export function animalAt(cx: number, cy: number): OrganismId | null {
  if (view.t < 10.7) return null;
  const r = rayAt(cx, cy); if (!r) return null;
  let best: OrganismId | null = null, near = 1e9;
  for (const id of Object.keys(animals) as OrganismId[]) {
    const p = r.intersectBox(animals[id].box, hit); if (!p) continue;
    const d = p.distanceTo(r.origin); if (d < near) { near = d; best = id; if (animals[id].grow < 0.01) animals[id].from.copy(p); }
  }
  return best;
}
/** True for the scene itself, false over links, buttons and other controls. */
export const onScene = (e: Event) => !(e.target as Element | null)?.closest?.("a,button,input,label,summary,details,.demo");

/* ---------- town: made-up weights, chosen so the same rain lands differently ---------- */
export type Weather = { turbidity: number; h48: number; d7: number };
const sig = (x: number) => 1 / (1 + Math.exp(-3 * x));
export const townsOf = (w: Weather) => ([
  { name: "Town A", source: "River intake. Reacts to sudden rain.", part: [w.turbidity / 60 * 1.6, w.h48 / 100 * 1.9, w.d7 / 300 * 0.5], limit: 2.2 },
  { name: "Town B", source: "Spring source. Reacts to a long wet spell.", part: [w.turbidity / 60 * 0.5, w.h48 / 100 * 0.3, w.d7 / 200 * 2], limit: 2.5 },
]).map((t) => {
  const risk = Math.min(0.97, Math.max(0.02, sig(t.part[0] + t.part[1] + t.part[2] - t.limit))), top = t.part.indexOf(Math.max(...t.part));
  return { name: t.name, source: t.source, risk, state: risk > 0.7 ? "Interruption likely" : risk > 0.4 ? "Watch closely" : "Water stays on", driver: ["cloudy water", "rain in the last 48 hours", "rain over the last week"][top] };
});
