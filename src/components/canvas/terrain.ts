import * as THREE from "three";
export const SIZE = 180, Z0 = 50, X0 = -90;

/** Height map decoded once: 16-bit height in R and G. */
export type Heights = { at: (x: number, z: number) => number };
let cached: Heights | null = null;
export function readHeights(img: CanvasImageSource & { width: number; height: number }): Heights {
  if (cached) return cached;
  const n = img.width, c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true, colorSpace: "srgb" })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, n, n).data, h = new Float32Array(n * n);
  for (let i = 0; i < h.length; i++) h[i] = ((d[i * 4] * 256 + d[i * 4 + 1]) / 65535) * 52 - 12;
  cached = {
    at(x, z) {
      const u = Math.min(n - 1.001, Math.max(0, ((x - X0) / SIZE) * (n - 1)));
      const v = Math.min(n - 1.001, Math.max(0, ((Z0 - z) / SIZE) * (n - 1)));
      const i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * n + i;
      return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + n] * (1 - fx) + h[k + n + 1] * fx) * fy;
    },
  };
  return cached;
}

export function terrainGeometry(h: Heights, seg: number) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) + (Z0 - SIZE / 2);
    p.setXYZ(i, x, h.at(x, z), z);
  }
  g.computeBoundingSphere();
  return g;
}

export const shoreAt = (h: Heights, x: number) => {
  for (let z = -78; z > -112; z -= 0.2) if (h.at(x, z) < 0.04) return z;
  return -92;
};
