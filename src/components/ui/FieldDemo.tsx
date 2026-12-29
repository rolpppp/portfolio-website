"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Band, bandOf, bands, counts, field, lotAt, lots, onScene } from "@/lib/demo";
import { pausedRef } from "@/lib/journey";

// Sample scores. Field 4 is the hard case: near the 90% line and unsure.
const confidence = [0.93, 0.96, 0.94, 0.61];
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return s - Math.floor(s); };

/** Paints one lot from above: a plain photo first, then classed pixels up to `t`. */
function paint(c: HTMLCanvasElement, k: number, t: number) {
  const rows = lots[k].rows, w = rows[0].length, h = rows.length, s = 7, g = c.getContext("2d")!;
  if (c.width !== w * s || c.height !== h * s) { c.width = w * s; c.height = h * s; }
  g.clearRect(0, 0, c.width, c.height);
  let bad = 0, all = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = rows[j][i]; if (p === ".") continue;
    const seen = (i + 0.5) / w <= t, n = hash(i, j);
    if (seen) { all++; if (p === "d") bad++; g.fillStyle = p === "d" ? "#D9A05B" : "#4F7A66"; g.fillRect(i * s, j * s, s - 1, s - 1); }
    else { g.fillStyle = p === "d" ? `hsl(${46 + n * 8} 22% ${27 + n * 9}%)` : `hsl(${140 + n * 14} 22% ${19 + n * 9}%)`; g.fillRect(i * s, j * s, s, s); }
  }
  if (t > 0 && t < 1) { g.fillStyle = "#F2EFE9"; g.fillRect(t * c.width - 1, 0, 2, c.height); }
  return { bad, all };
}

export function FieldDemo() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tally = useRef<HTMLSpanElement>(null), raf = useRef(0);
  const [lot, setLot] = useState(0), [guess, setGuess] = useState<Band | null>(null), [phase, setPhase] = useState<"look" | "scan" | "done">("look"), [auto, setAuto] = useState(true);

  const scan = useCallback((k: number) => {
    cancelAnimationFrame(raf.current); setPhase("scan"); field.lot = k; field.reveal = 0;
    const still = pausedRef.current || matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - t0 - 500) / 2300)); field.reveal = t;
      const { bad, all } = paint(canvas.current!, k, t);
      if (tally.current) tally.current.textContent = `${bad} of ${all} pixels damaged`;
      if (t < 1) raf.current = requestAnimationFrame(step); else { field.done[k] = 1; setPhase("done"); }
    };
    raf.current = requestAnimationFrame(step);
  }, []);
  const pick = useCallback((k: number) => { cancelAnimationFrame(raf.current); setAuto(false); setLot(k); setGuess(null); setPhase("look"); field.lot = k; field.reveal = 0; field.done[k] = 0; }, []);

  useEffect(() => { if (phase === "look") paint(canvas.current!, lot, 0); }, [phase, lot]);
  useEffect(() => { // plays once on arrival, so nobody has to click to get the idea
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); if (field.lot < 0) scan(0); } }, { threshold: 0.35 });
    io.observe(root.current!);
    return () => { io.disconnect(); cancelAnimationFrame(raf.current); };
  }, [scan]);
  useEffect(() => {
    const click = (e: MouseEvent) => { if (!onScene(e)) return; const k = lotAt(e.clientX, e.clientY); if (k >= 0) pick(k); };
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const k = onScene(e) ? lotAt(e.clientX, e.clientY) : -1; if (k !== field.hover) { field.hover = k; document.documentElement.style.cursor = k >= 0 ? "pointer" : ""; } };
    addEventListener("click", click); addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("click", click); removeEventListener("pointermove", move); document.documentElement.style.cursor = ""; };
  }, [pick]);

  const c = counts[lot], band = bandOf(c.share), unsure = confidence[lot] < 0.75, shown = phase === "done";
  return (
    <div className="demo" ref={root}>
      <h3>Would this field qualify?</h3>
      <p className="body">{auto ? "The drone sorts every pixel into healthy or damaged, then measures the damage against the lot. Pick a field and call it yourself." : phase === "look" ? "Look for the brown patches, then make your call." : "Every pixel is healthy or damaged. The share of the lot decides the category."}</p>
      <div className="seg" role="group" aria-label="Field">
        {lots.map((_, k) => <button type="button" key={k} aria-pressed={lot === k} onClick={() => pick(k)}>Field {k + 1}</button>)}
      </div>
      <canvas ref={canvas} className="plot" role="img" aria-label={shown ? `Field ${lot + 1} from above: ${Math.round(c.share * 100)}% of its pixels are damaged` : `Field ${lot + 1} from above, not yet scanned`} />
      <p className="mono tally" hidden={phase === "look"}><span ref={tally} /></p>
      {phase === "look" && !auto && (
        <div className="seg guess" role="group" aria-label="Your call">{bands.map((b) => <button type="button" key={b} onClick={() => { setGuess(b); scan(lot); }}>{b}</button>)}</div>
      )}
      <div aria-live="polite">
        {shown && (
          <>
            <dl className="ledger">
              <div><dt>{(c.share * 100).toFixed(0)}%</dt><dd>of the lot is damaged</dd></div>
              <div><dt>{Math.round(confidence[lot] * 100)}%</dt><dd>confidence{unsure ? ", too low to pass alone" : ""}</dd></div>
              <div className="verdict"><dt>{band}</dt><dd>{unsure ? "This close to 90%, it goes to a person." : band === "No loss" ? "10% or less is not paid." : band === "Partial loss" ? "Over 10% and under 90%." : "90% or more."}</dd></div>
            </dl>
            {guess && <p className="body">{guess === band ? (unsure ? "You matched it, but this one still needs a second look." : "You called it.") : `You said ${guess.toLowerCase()}. Hard to judge by eye, which is the point.`}</p>}
          </>
        )}
      </div>
      <p className="note">Drawn fields and sample confidence scores. The categories are borrowed from <a href="https://pcic.gov.ph/wp-content/uploads/2024/06/HO-RICE-2024-APRIL-V10.pdf">PCIC’s rice loss bands</a>. An adjuster decides real claims.</p>
    </div>
  );
}
