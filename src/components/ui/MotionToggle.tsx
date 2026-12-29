"use client";
import { useState } from "react";
import { pausedRef } from "@/lib/journey";
export function MotionToggle() {
  const [p, setP] = useState(false);
  return <button type="button" className="motion" aria-pressed={p} onClick={() => { pausedRef.current = !p; setP(!p); }}>{p ? "Play" : "Pause"}<span className="long"> motion</span></button>;
}
