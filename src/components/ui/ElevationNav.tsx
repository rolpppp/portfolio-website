"use client";
import { useEffect, useRef } from "react";
import { person, stops } from "@/data/portfolio";
import { formatMetres, journeyAt, keys, scrollProgressRef, toMetres } from "@/lib/journey";
import { PerfToggle } from "./PerfToggle";
import { MotionToggle } from "./MotionToggle";
import { asset } from "@/lib/asset";

/** Altitude readout and section index. Written straight to the DOM. */
export function ElevationNav() {
  const root = useRef<HTMLElement>(null), out = useRef<HTMLSpanElement>(null), menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const links = [...root.current!.querySelectorAll<HTMLAnchorElement>("a[data-stop]")];
    const sections = stops.map((s) => document.getElementById(s.id)!);
    let id = 0, last = "", active = "";
    const tick = () => {
      id = requestAnimationFrame(tick);
      const t = journeyAt(scrollProgressRef.current), i = Math.min(keys.length - 2, Math.floor(t));
      const text = formatMetres(toMetres(keys[i].pos[1] + (keys[i + 1].pos[1] - keys[i].pos[1]) * (t - i)));
      if (text === last) return;
      last = text; out.current!.textContent = text;
    };
    const mark = () => {
      let now = stops[0].id;
      sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) now = stops[i].id; });
      if (now === active) return;
      active = now;
      links.forEach((a) => (a.dataset.stop === now ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    };
    tick(); mark(); addEventListener("scroll", mark, { passive: true });
    return () => { cancelAnimationFrame(id); removeEventListener("scroll", mark); };
  }, []);
  const list = (
    <ol>{stops.map((s) => <li key={s.id}><a href={`#${s.id}`} data-stop={s.id} onClick={() => menu.current?.removeAttribute("open")}><i>{s.alt}</i><b>{s.label}</b></a></li>)}</ol>
  );
  return (
    <header ref={root} className="nav">
      <span className="alt" ref={out} aria-hidden="true">+420 m</span>
      <nav className="index" aria-label="Sections">{list}</nav>
      <details className="menu" ref={menu}><summary>Index</summary><nav aria-label="Sections">{list}</nav></details>
      <PerfToggle />
      <MotionToggle />
      <a className="resume" href={asset("Rolf-Garces-Resume.pdf")}>Resume</a>
    </header>
  );
}
