"use client";
import { useEffect, useRef, useState } from "react";
import { animalAt, animals, lamp, onScene, view } from "@/lib/demo";
import { maskRef, OrganismId, pointerRef } from "@/lib/journey";

const list: { id: OrganismId; label: string }[] = [
  { id: "star", label: "Brittle star" }, { id: "cucumber", label: "Sea cucumber" }, { id: "pen", label: "Sea pen" },
];
export function MaskToggles() {
  const root = useRef<HTMLDivElement>(null), [on, setOn] = useState({ ...maskRef });
  const set = (id: OrganismId, v: boolean) => {
    if (maskRef[id] === v) return;
    const a = animals[id]; if (a && v && a.grow < 0.01 && a.from.lengthSq() === 0) a.box.getCenter(a.from);
    maskRef[id] = v; setOn({ ...maskRef });
  };
  const go = useRef(set); go.current = set;
  useEffect(() => {
    let id = 0;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); id = window.setTimeout(() => go.current("star", true), 1200); } }, { threshold: 0.4 });
    io.observe(root.current!);
    const aim = (e: PointerEvent) => {
      if (view.t < 10.7 || !onScene(e)) return;
      pointerRef.rx = (e.clientX / innerWidth) * 2 - 1; pointerRef.ry = 1 - (e.clientY / innerHeight) * 2; lamp.on = true;
      const hit = animalAt(e.clientX, e.clientY); if (hit) go.current(hit, true);
    };
    addEventListener("pointermove", aim, { passive: true }); addEventListener("pointerdown", aim, { passive: true });
    return () => { io.disconnect(); clearTimeout(id); removeEventListener("pointermove", aim); removeEventListener("pointerdown", aim); };
  }, []);
  const n = list.filter((o) => on[o.id]).length;
  return (
    <div className="demo" ref={root}>
      <h3>Point the lamp</h3>
      <p className="body">Shine it on an animal and the mask spreads from that spot. {n === 3 ? "That’s all three." : `${n} of 3 found.`}</p>
      <fieldset className="masks">
        <legend className="vh">Masks</legend>
        {list.map((o) => <label key={o.id}><input type="checkbox" checked={on[o.id]} onChange={(e) => set(o.id, e.target.checked)} /><span>{o.label}</span></label>)}
      </fieldset>
      <p className="note">Modeled animals and drawn masks, to show the idea. Not model output.</p>
    </div>
  );
}
