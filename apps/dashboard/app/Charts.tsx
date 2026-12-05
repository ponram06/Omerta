"use client";
// Small SVG charts: one y-axis, 2px lines, recessive grid, legend + end labels, crosshair tooltip.
// Series colours were checked with the dataviz validator against the panel surface #F7F9FA:
// blue #1F48D6 and olive #6B8A00 pass lightness, CVD separation and 3:1 contrast.
import { useState } from "react";

export const SERIES = { blue: "#1F48D6", olive: "#6B8A00" };

type Line = { name: string; color: string; values: (number | null)[] };

export function LineChart({ x, lines, unit, height = 150 }: { x: string[]; lines: Line[]; unit: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320;
  const H = height;
  const pad = { l: 34, r: 40, t: 8, b: 20 };
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  if (x.length < 2 || !all.length) return <p className="empty">No closed rounds yet.</p>;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const y0 = Math.max(0, lo - span * 0.25);
  const y1 = hi + span * 0.15;
  const px = (i: number) => pad.l + (i / (x.length - 1)) * (W - pad.l - pad.r);
  const py = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const ticks = [0, 0.5, 1].map((f) => y0 + f * (y1 - y0));
  const path = (vals: (number | null)[]) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${px(i).toFixed(1)},${py(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };
  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const fx = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((fx - pad.l) / (W - pad.l - pad.r)) * (x.length - 1));
    setHover(Math.max(0, Math.min(x.length - 1, i)));
  };
  return (
    <div className="chart">
      <div className="legend">
        {lines.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${lines.map((l) => l.name).join(" and ")} by round, in ${unit}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={py(t)} y2={py(t)} className="grid" />
            <text x={pad.l - 6} y={py(t) + 3} className="axis" textAnchor="end">
              {t.toFixed(2)}
            </text>
          </g>
        ))}
        {x.map((lab, i) =>
          i % Math.ceil(x.length / 6) === 0 || i === x.length - 1 ? (
            <text key={lab + i} x={px(i)} y={H - 5} className="axis" textAnchor="middle">
              {lab}
            </text>
          ) : null,
        )}
        {lines.map((l) => (
          <path key={l.name} d={path(l.values)} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {lines.map((l) => {
          const i = l.values.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
          if (i === undefined) return null;
          return (
            <text key={`e${l.name}`} x={px(i) + 5} y={py(l.values[i]!) + 3} className="endlabel">
              {l.values[i]!.toFixed(2)}
            </text>
          );
        })}
        {hover !== null && (
          <g>
            <line x1={px(hover)} x2={px(hover)} y1={pad.t} y2={H - pad.b} className="crosshair" />
            {lines.map((l) =>
              l.values[hover] !== null ? <circle key={l.name} cx={px(hover)} cy={py(l.values[hover]!)} r={4} fill={l.color} stroke="#F7F9FA" strokeWidth={2} /> : null,
            )}
          </g>
        )}
        <rect x={pad.l} y={0} width={W - pad.l - pad.r} height={H} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: `${(px(hover) / W) * 100}%` }}>
          <b>{x[hover]}</b>
          {lines.map((l) => (
            <div key={l.name}>
              <i style={{ background: l.color }} />
              {l.name} <span className="mono">{l.values[hover] === null ? "-" : `${l.values[hover]!.toFixed(2)} ${unit}`}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Bars({ x, values, color, label, height = 90 }: { x: string[]; values: number[]; color: string; label: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!values.length) return <p className="empty">No sales yet.</p>;
  const W = 320;
  const H = height;
  const pad = { l: 22, r: 6, t: 6, b: 18 };
  const max = Math.max(...values, 1);
  const bw = (W - pad.l - pad.r) / values.length;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="grid" />
        <text x={pad.l - 4} y={pad.t + 6} className="axis" textAnchor="end">
          {max}
        </text>
        {values.map((v, i) => {
          const h = ((H - pad.t - pad.b) * v) / max;
          const bx = pad.l + i * bw + 1;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              <path
                d={`M${bx},${H - pad.b} V${H - pad.b - h + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, h)},-${Math.min(4, h)} H${bx + bw - 2 - Math.min(4, h)} q${Math.min(4, h)},0 ${Math.min(4, h)},${Math.min(4, h)} V${H - pad.b} Z`}
                fill={color}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
              {i % Math.ceil(values.length / 6) === 0 && (
                <text x={bx + bw / 2 - 1} y={H - 5} className="axis" textAnchor="middle">
                  {x[i]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: `${((pad.l + hover * bw + bw / 2) / W) * 100}%` }}>
          <b>{x[hover]}</b>
          <div>
            <i style={{ background: color }} />
            {label} <span className="mono">{values[hover]}</span>
          </div>
        </div>
      )}
    </div>
  );
}
