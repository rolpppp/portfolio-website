"use client";
import { useEffect, useRef, useState } from "react";
import { stats } from "@/lib/stats";

/** Live frame rate, draw calls, triangles and internal resolution. */
export function PerfToggle() {
  const [on, setOn] = useState(false), out = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!on) return;
    let f = stats.frames, t = performance.now();
    const id = setInterval(() => {
      const n = performance.now(), fps = Math.round(((stats.frames - f) * 1000) / (n - t)); f = stats.frames; t = n;
      if (out.current) out.current.textContent = stats.calls ? `${fps} fps, ${stats.calls} draws, ${(stats.tris / 1e6).toFixed(1)}M tris, ${Math.round(stats.scale * 100)}% res` : "still images, no 3D";
    }, 500);
    return () => clearInterval(id);
  }, [on]);
  return <><button type="button" className="motion perf" aria-pressed={on} onClick={() => setOn(!on)}>Perf</button>{on && <span className="readout" ref={out}>measuring</span>}</>;
}
