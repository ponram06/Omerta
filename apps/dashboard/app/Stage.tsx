"use client";
// The central 3D stage, in pure CSS 3D (no WebGL). Every object is driven by chain events:
//  - three glass monoliths = the pact members' bonds; the mercury level is the bond still held
//  - the Klein-blue core = the pact; it locks when all three join and breaks on conviction
//  - two chartreuse rails = the two relayers carrying the reveal
//  - the floating vial = the private payout to a fresh address
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Story } from "./lib";
import "./stage-fallback.css";

type BoxProps = { x: number; y: number; z?: number; w: number; d: number; h: number; cls: string; mod?: string; children?: ReactNode; style?: CSSProperties };

/** A 3D box standing on the floor plane: x/y on the floor, z up, all in px. */
function Box({ x, y, z = 0, w, d, h, cls, mod = "", children, style }: BoxProps) {
  const face = (s: CSSProperties, k: string) => <div className={`face ${cls}-${k}`} style={s} />;
  return (
    <div className={`box3d ${mod}`} style={{ left: x, top: y, width: w, height: d, transform: `translateZ(${z}px)`, ...style }}>
      {face({ width: w, height: d, left: 0, top: 0 }, "base")}
      {face({ width: w, height: h, left: 0, top: 0, transformOrigin: "top", transform: "rotateX(90deg)" }, "side")}
      {face({ width: w, height: h, left: 0, top: d, transformOrigin: "top", transform: "rotateX(90deg)" }, "front")}
      {face({ width: h, height: d, left: 0, top: 0, transformOrigin: "left", transform: "rotateY(-90deg)" }, "side")}
      {face({ width: h, height: d, left: w, top: 0, transformOrigin: "left", transform: "rotateY(-90deg)" }, "front")}
      {face({ width: w, height: d, left: 0, top: 0, transform: `translateZ(${h}px)` }, "top")}
      {children}
    </div>
  );
}

const M = { w: 84, d: 84, h: 232 }; // monolith size
const SLOTS = [
  { x: 92, y: 236, label: "west" },
  { x: 236, y: 92, label: "north" },
  { x: 380, y: 236, label: "east" },
];
const CORE = { x: 260, y: 260, s: 60, z: 96 };

export function Stage({ story, coords }: { story: Story; coords: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e!.contentRect;
      setScale(Math.max(0.45, Math.min(r.width / 820, r.height / 720, 1.25)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { monoliths, pactFormed, pactConvicted, committed, payout } = story;
  const coreState = pactConvicted ? "broken" : pactFormed ? "locked" : "idle";
  const railState = pactConvicted ? "settled" : committed ? "armed" : "idle";

  return (
    <div className="stage" ref={wrap}>
      <div className="stage-meta mono">
        <span>{coords}</span>
        <span>{story.act}</span>
      </div>
      <span className="cross" style={{ left: "50%", top: 18 }} />
      <span className="cross" style={{ left: 18, top: "50%" }} />
      <span className="cross" style={{ right: 18, top: "50%" }} />
      <span className="corner tl" />
      <span className="corner tr" />
      <span className="corner bl" />
      <span className="corner br" />

      <div className="scene" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="world">
          <div className="floor" />
          {/* shadows */}
          {SLOTS.map((s, i) => (
            <div key={`sh${i}`} className="shadow" style={{ left: s.x - 30, top: s.y + 20, width: M.w + 70, height: M.d + 70 }} />
          ))}
          {/* the two relayer rails, running from the viewer to the core */}
          {[0, 1].map((r) => (
            <Box key={`rail${r}`} x={CORE.x + 6 + r * 34} y={CORE.y + CORE.s} w={14} d={430} h={7} cls="rail" mod={`rail-${railState}`}>
              <div className="pulse" style={{ animationDelay: `${r * 0.6}s`, transform: "translateZ(8px)" }} />
            </Box>
          ))}
          {/* relay hub where the rails meet the core */}
          <Box x={CORE.x - 4} y={CORE.y + CORE.s + 4} w={CORE.s + 8} d={44} h={16} cls="hub" />

          {/* clamps from each monolith to the core */}
          <Box x={SLOTS[0]!.x + M.w} y={CORE.y + 18} z={CORE.z + 8} w={CORE.x - SLOTS[0]!.x - M.w} d={24} h={24} cls="clamp" mod={`clamp-${coreState}`} />
          <Box x={CORE.x + 18} y={SLOTS[1]!.y + M.d} z={CORE.z + 8} w={24} d={CORE.y - SLOTS[1]!.y - M.d} h={24} cls="clamp" mod={`clamp-${coreState}`} />
          <Box x={CORE.x + CORE.s} y={CORE.y + 18} z={CORE.z + 8} w={SLOTS[2]!.x - CORE.x - CORE.s} d={24} h={24} cls="clamp" mod={`clamp-${coreState}`} />

          {/* tension core: the pact */}
          <Box x={CORE.x} y={CORE.y} z={CORE.z} w={CORE.s} d={CORE.s} h={CORE.s} cls="core" mod={`core-${coreState}`} />
          <div className={`ring ring-${coreState}`} style={{ left: CORE.x - 22, top: CORE.y - 22, width: CORE.s + 44, height: CORE.s + 44, transform: `translateZ(${CORE.z + 10}px)` }} />
          <div className={`ring ring-${coreState}`} style={{ left: CORE.x - 22, top: CORE.y - 22, width: CORE.s + 44, height: CORE.s + 44, transform: `translateZ(${CORE.z + CORE.s - 10}px)` }} />

          {/* the three seller bonds */}
          {SLOTS.map((s, i) => {
            const m = monoliths[i];
            const fill = m ? Math.min(1, m.bond / Math.max(m.peak, 300)) : 0;
            const mh = Math.max(0, Math.round(M.h * 0.72 * fill));
            return (
              <Box key={`m${i}`} x={s.x} y={s.y} w={M.w} d={M.d} h={M.h} cls="glass" mod={`${m?.convicted ? "glass-convicted" : ""} ${m?.enforcedAgainst && !m?.convicted ? "glass-hit" : ""}`}>
                {mh > 2 && <Box x={12} y={12} z={10} w={M.w - 24} d={M.d - 24} h={mh} cls="mercury" />}
              </Box>
            );
          })}
        </div>
      </div>

      {/* labels (2D overlay) */}
      <div className="labels">
        {monoliths.map((m, i) => (
          <div key={m.address} className={`tag tag-${i}`}>
            <div className="tag-name">{m.name}</div>
            <div className="mono tag-sub">
              BOND {m.bond.toFixed(0)} OMT{m.slashed ? ` · SLASHED ${m.slashed.toFixed(0)}` : ""}
            </div>
            <div className={`chip-s ${m.convicted ? "chip-red" : m.inPact ? "chip-blue" : "chip-ghost"}`}>{m.convicted ? "CONVICTED" : m.enforcedAgainst ? "PUNISHED BY CARTEL" : m.inPact ? "IN PACT" : "ACTIVE"}</div>
          </div>
        ))}
        <div className="anno anno-bonds">
          SELLER
          <br />
          BONDS <i />
        </div>
        <div className="anno anno-core">
          <i />
          PACT CORE
          <br />
          <span className="mono">{coreState === "broken" ? "BROKEN · CONVICTED" : coreState === "locked" ? "LOCKED · 3 SIGNATURES" : "NO PACT"}</span>
        </div>
        <div className="anno anno-rails">
          <i />
          DUAL-RELAYER
          <br />
          REVEAL
          <br />
          <span className="mono">{railState === "settled" ? "2 DELIVERED · 1 SETTLED" : railState === "armed" ? "COMMITTED · AWAITING REVEAL" : "IDLE"}</span>
        </div>
      </div>

      {/* private payout vial */}
      <div className="vial-wrap">
        <div className={`vial ${payout ? "vial-full" : ""} ${payout?.paid ? "vial-paid" : ""}`}>
          <div className="vial-glass" />
          {payout && <div className="sphere" />}
        </div>
        <div className="anno anno-vial">
          <i />
          PRIVATE
          <br />
          PAYOUT
          <br />
          <span className="mono">{payout ? `${payout.amount.toFixed(0)} OMT ${payout.paid ? "PULLED" : "CREDITED"}` : "EMPTY"}</span>
        </div>
      </div>
    </div>
  );
}
