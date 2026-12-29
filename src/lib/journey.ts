// Shared mutable state between Lenis, the DOM and the render loop.
// Nothing here is React state: useFrame reads these refs directly.
export const scrollProgressRef = { current: 0 };   // 0 to 1, written by Lenis
export const pointerRef = { x: 0, y: 0, rx: 0, ry: 0, poke: 0 };
export const pausedRef = { current: false };
export const maskRef: Record<OrganismId, boolean> = { star: false, cucumber: false, pen: false };
export type OrganismId = "star" | "cucumber" | "pen";

type V3 = readonly [number, number, number];
export type Key = {
  section: string; at: number;        // where in the section (0 top, 1 bottom) this key is reached
  pos: V3; look: V3;
  night: number; mist: number; lamp: number;
  focus: number; blur: number;        // lens: focus distance, and blur away from it
};

// World scale is about 17 m per unit. The sea lies toward -z, which is west.
export const keys: Key[] = [
  { section: "ridge", at: 0, pos: [12, 27.5, 60], look: [0, 15.5, 0], night: 0, mist: 0.6, lamp: 0, focus: 30, blur: 0 },
  { section: "experience", at: 0.1, pos: [5, 27, 40], look: [-3, 13, -14], night: 0.03, mist: 0.5, lamp: 0, focus: 30, blur: 0 },
  { section: "experience", at: 0.95, pos: [2, 22, 6], look: [-4, 5, -50], night: 0.08, mist: 0.12, lamp: 0, focus: 26, blur: 0.05 },
  { section: "aigri", at: 0.24, pos: [8, 9.2, -45], look: [1.5, 0.3, -65], night: 0.12, mist: 0.004, lamp: 0, focus: 24, blur: 0.12 },
  { section: "aigri", at: 0.74, pos: [8.2, 7.6, -47.5], look: [4.2, 0.6, -61.2], night: 0.13, mist: 0.004, lamp: 0, focus: 15, blur: 0.08 },
  { section: "town", at: 0.12, pos: [9.5, 4.1, -79], look: [-14, 0.6, -92.5], night: 0.27, mist: 0.012, lamp: 0, focus: 17, blur: 0.16 },
  { section: "town", at: 0.4, pos: [5, 10.5, -112], look: [-9, 0, -85.5], night: 0.4, mist: 0.006, lamp: 0, focus: 31, blur: 0.05 },
  { section: "town", at: 0.8, pos: [2, 1.9, -93], look: [-16, 1.5, -92], night: 0.52, mist: 0.01, lamp: 0, focus: 12, blur: 0.2 },
  { section: "horizon", at: 0.5, pos: [0, 1.7, -112], look: [2, 2.6, -160], night: 1, mist: 0.004, lamp: 0, focus: 40, blur: 0.05 },
  { section: "waterline", at: 0.25, pos: [0, 0.55, -120], look: [2, 0.7, -160], night: 1, mist: 0.004, lamp: 0, focus: 30, blur: 0.05 },
  { section: "waterline", at: 0.65, pos: [0, -4.8, -128.5], look: [4, -10.6, -144], night: 1, mist: 0, lamp: 0, focus: 10, blur: 0.35 },
  { section: "thesis", at: -0.06, pos: [0, -14, -148], look: [3, -23, -166], night: 1, mist: 0, lamp: 0.35, focus: 12, blur: 0.3 },
  { section: "thesis", at: 0.17, pos: [0, -27.1, -171], look: [1.5, -28.9, -182], night: 1, mist: 0, lamp: 1, focus: 7.4, blur: 0.5 },
  { section: "thesis", at: 0.9, pos: [2.4, -27.3, -173], look: [2.6, -28.7, -183], night: 1, mist: 0, lamp: 0.95, focus: 7.2, blur: 0.5 },
  { section: "contact", at: 0.9, pos: [5, -28.2, -183], look: [7, -27, -200], night: 1, mist: 0, lamp: 0.8, focus: 9, blur: 0.6 },
];

// Scroll progress (0 to 1) at which each key is reached, measured from the real
// layout, so camera and text stay together at any width or text size.
export const keyProgress = { current: keys.map((_, i) => i / (keys.length - 1)) };

export function measureKeys() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  let last = -1;
  keyProgress.current = keys.map((k) => {
    const el = document.getElementById(k.section);
    if (!el) return (last += 1e-4);
    const top = el.getBoundingClientRect().top + scrollY;
    const p = Math.min(1, Math.max(0, (top + k.at * el.offsetHeight - innerHeight * 0.5) / max));
    last = Math.max(last + 1e-4, p);
    return last;
  });
  keyProgress.current[0] = 0;
}

/** Scroll progress to a position along the keys: 2.5 is halfway from key 2 to key 3. */
export function journeyAt(p: number) {
  const k = keyProgress.current;
  if (p <= k[0]) return 0;
  for (let i = 1; i < k.length; i++) if (p <= k[i]) return i - 1 + (p - k[i - 1]) / (k[i] - k[i - 1]);
  return k.length - 1;
}

/** World height to the site's elevation scale: +420 m, 0, −120 m. */
export const toMetres = (y: number) => Math.round(y >= 1.9 ? Math.min(1, (y - 1.9) / 25.6) * 420 : y > -0.2 ? 0 : (y / 28.2) * 120);
export const formatMetres = (m: number) => `${m > 0 ? "+" : m < 0 ? "−" : ""}${Math.abs(m)} m`;
