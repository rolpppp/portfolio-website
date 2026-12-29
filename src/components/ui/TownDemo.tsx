"use client";
import { useEffect, useRef, useState } from "react";
import { town, townsOf, Weather } from "@/lib/demo";

const presets: { name: string; w: Weather }[] = [
  { name: "Light rain", w: { turbidity: 8, h48: 10, d7: 30 } },
  { name: "Downpour", w: { turbidity: 70, h48: 120, d7: 125 } },
  { name: "Wet week", w: { turbidity: 35, h48: 30, d7: 260 } },
];
const inputs: { key: keyof Weather; label: string; unit: string; max: number }[] = [
  { key: "turbidity", label: "Cloudiness of the water", unit: "NTU", max: 100 },
  { key: "h48", label: "Rain, last 48 hours", unit: "mm", max: 150 },
  { key: "d7", label: "Rain, last 7 days", unit: "mm", max: 300 },
];

export function TownDemo() {
  const root = useRef<HTMLDivElement>(null), tune = useRef<HTMLDetailsElement>(null), raf = useRef(0), now = useRef(presets[0].w);
  const [w, setW] = useState(presets[0].w), [active, setActive] = useState("Light rain");
  const apply = (v: Weather) => { now.current = v; setW(v); };
  const glide = (to: Weather, name: string) => {
    cancelAnimationFrame(raf.current); setActive(name);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(to);
    const a = now.current, t0 = performance.now();
    const step = (n: number) => { const t = Math.min(1, (n - t0) / 1100), e = t * t * (3 - 2 * t), m = (k: keyof Weather) => Math.round(a[k] + (to[k] - a[k]) * e); apply({ turbidity: m("turbidity"), h48: m("h48"), d7: m("d7") }); if (t < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  const go = useRef(glide); go.current = glide;
  useEffect(() => {
    let id = 0;
    if (innerWidth > 900) tune.current!.open = true; // room for the sliders beside the scene
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); id = window.setTimeout(() => go.current(presets[1].w, presets[1].name), 900); } }, { threshold: 0.35 });
    const out = new IntersectionObserver(([e]) => { if (!e.isIntersecting) town.rain = 0; else town.rain = Math.min(1, now.current.h48 / 120); });
    io.observe(root.current!); out.observe(root.current!);
    return () => { io.disconnect(); out.disconnect(); clearTimeout(id); cancelAnimationFrame(raf.current); };
  }, []);
  const towns = townsOf(w);
  useEffect(() => {
    town.rain = Math.min(1, w.h48 / 120); town.turbidity = w.turbidity / 100;
    const f = (r: number) => 1 - Math.min(1, Math.max(0, (r - 0.4) / 0.3)); town.flowA = f(towns[0].risk); town.flowB = f(towns[1].risk);
  });
  const set = (k: keyof Weather, v: number) => {
    cancelAnimationFrame(raf.current); setActive("");
    const n = { ...now.current, [k]: v }; if (k === "h48") n.d7 = Math.max(n.d7, v); if (k === "d7") n.h48 = Math.min(n.h48, v); // the week includes the last two days
    apply(n);
  };
  return (
    <div className="demo" ref={root}>
      <h3>One storm, two towns</h3>
      <p className="body">The same rain can cut water in one municipality and not the next. Change the weather and watch the water main along the shore.</p>
      <div className="seg" role="group" aria-label="Weather">{presets.map((p) => <button type="button" key={p.name} aria-pressed={active === p.name} onClick={() => glide(p.w, p.name)}>{p.name}</button>)}</div>
      <details className="tune" ref={tune}><summary>Set the weather yourself</summary>
      {inputs.map((i) => (
        <label className="slide" key={i.key}><span>{i.label}</span><output className="mono">{w[i.key]} {i.unit}</output>
          <input type="range" id={`w-${i.key}`} min={0} max={i.max} value={w[i.key]} onChange={(e) => set(i.key, +e.target.value)} style={{ "--p": `${(w[i.key] / i.max) * 100}%` } as React.CSSProperties} /></label>
      ))}
      </details>
      <dl className="towns">
        {towns.map((t) => (
          <div key={t.name} data-cut={t.risk > 0.7}>
            <dt>{t.name}<span>{t.source}</span></dt>
            <dd><b>{t.state}</b><span className="mono">{Math.round(t.risk * 100)}% risk</span><i style={{ width: `${Math.max(1, t.risk * 100)}%` }} />{t.risk > 0.4 && <em>Mostly {t.driver}</em>}</dd>
          </div>
        ))}
      </dl>
      <p className="note">Made-up towns and weights, to show the idea. The real tool is tuned to each municipality.</p>
    </div>
  );
}
