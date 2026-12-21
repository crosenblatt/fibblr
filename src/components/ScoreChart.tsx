"use client";

import { useEffect, useRef, useState } from "react";

export type ScoreSeries = { name: string; color: string; values: number[] };

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 24, left: 40 };

/** A round gap between gridlines that gives at most about four of them. */
function tickStep(range: number): number {
  const rough = range / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * magnitude).find((step) => step >= rough)!;
}

/** Running score for each player after every turn. */
export function ScoreChart({ series, labels }: { series: ScoreSeries[]; labels: string[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [WIDTH, setWidth] = useState(640);

  // Draw at the real pixel width so the text stays readable on a phone.
  useEffect(() => {
    const element = frame.current!;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width || 640));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const all = series.flatMap((s) => s.values);
  const highest = Math.max(10, ...all);
  const lowest = Math.min(0, ...all);
  const step = tickStep(highest - lowest);
  const max = Math.ceil(highest / step) * step;
  const min = Math.floor(lowest / step) * step;
  const last = Math.max(1, labels.length - 1);
  const x = (i: number) => PAD.left + (i / last) * (WIDTH - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top + ((max - v) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  const at = hover ?? labels.length - 1;

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * WIDTH;
    const i = Math.round(((px - PAD.left) / (WIDTH - PAD.left - PAD.right)) * last);
    setHover(Math.min(labels.length - 1, Math.max(0, i)));
  }

  return (
    <div ref={frame}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-2">
            <span className="h-0.5 w-4" style={{ background: s.color }} />
            {s.name} <span className="font-semibold">{s.values[at]}</span>
          </span>
        ))}
        <span className="ml-auto text-xs text-[var(--muted)]">{labels[at]}</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full touch-pan-y"
        role="img"
        aria-label={series
          .map((s) => `${s.name} finished on ${s.values.at(-1)}`)
          .join(", ")}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" />
            <text x={PAD.left - 6} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">
              {tick}
            </text>
          </g>
        ))}
        <text x={(PAD.left + WIDTH - PAD.right) / 2} y={HEIGHT - 6} textAnchor="middle" fontSize="12" fill="var(--muted)">
          Turn by turn
        </text>
        {hover !== null ? (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--muted)" />
        ) : null}
        {series.map((s) => (
          <g key={s.name}>
            <polyline
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx={x(at)} cy={y(s.values[at]!)} r="4" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </div>
  );
}
