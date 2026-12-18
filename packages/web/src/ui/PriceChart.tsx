import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { dayTime, pct, price } from './format.ts';

export type Marker = { id: string; at: string; label: number; headline: string; publisher: string; move: number | null };

const H = 340;
const PAD = { top: 44, right: 64, bottom: 28, left: 8 };

/** 7-day price line with a pin at the time each news item broke. */
export function PriceChart({
  series,
  markers,
  active,
  onActive,
  showCard,
}: {
  series: { t: string; p: number }[];
  markers: Marker[];
  active: string | null;
  onActive: (id: string | null) => void;
  /** Show the headline card for the active pin (while the pointer is on a pin or its row). */
  showCard: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const t0 = Date.parse(series[0]!.t);
    const t1 = Date.parse(series.at(-1)!.t);
    const ps = series.map((s) => s.p);
    const lo = Math.min(...ps);
    const hi = Math.max(...ps);
    const padY = (hi - lo) * 0.12 || hi * 0.01;
    const min = lo - padY;
    const max = hi + padY;
    const innerW = width - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0)) * innerW;
    const y = (p: number) => PAD.top + (1 - (p - min) / (max - min)) * innerH;
    const priceAt = (t: number) => {
      const i = series.findIndex((s) => Date.parse(s.t) >= t);
      return series[Math.max(0, i === -1 ? series.length - 1 : i)]!.p;
    };
    const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * (i + 0.5)) / 4);
    const days = series.filter((s) => s.t.endsWith('T00:00:00.000Z'));
    return { t0, t1, x, y, priceAt, ticks, days, innerW };
  }, [series, width]);

  const line = series.map((s, i) => `${i ? 'L' : 'M'}${geo.x(Date.parse(s.t)).toFixed(1)},${geo.y(s.p).toFixed(1)}`).join('');
  const up = series.at(-1)!.p >= series[0]!.p;
  const color = up ? 'var(--up)' : 'var(--down)';

  // Pins that would overlap stack upward.
  const pins = [...markers]
    .filter((m) => Date.parse(m.at) >= geo.t0)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .reduce<(Marker & { px: number; level: number })[]>((acc, m) => {
      const px = geo.x(Date.parse(m.at));
      const prev = acc.at(-1);
      acc.push({ ...m, px, level: prev && px - prev.px < 26 ? prev.level + 1 : 0 });
      return acc;
    }, []);

  const activePin = pins.find((p) => p.id === active);
  const hoverPoint = hover !== null ? series[hover] : null;

  return (
    <div className="price-chart" ref={ref}>
      <svg
        width={width}
        height={H}
        onMouseMove={(e) => {
          if ((e.target as Element).closest('.pin')) {
            setHover(null);
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const t = geo.t0 + ((e.clientX - rect.left - PAD.left) / geo.innerW) * (geo.t1 - geo.t0);
          const i = series.findIndex((s) => Date.parse(s.t) >= t);
          setHover(i === -1 ? series.length - 1 : Math.max(0, i));
        }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.22" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={geo.y(t)} y2={geo.y(t)} className="grid" />
            <text x={width - PAD.right + 10} y={geo.y(t) + 4} className="axis">
              {price(t)}
            </text>
          </g>
        ))}
        {geo.days.map((d) => (
          <text key={d.t} x={geo.x(Date.parse(d.t))} y={H - 8} className="axis" textAnchor="middle">
            {new Date(d.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
          </text>
        ))}
        <path d={`${line}L${geo.x(geo.t1)},${H - PAD.bottom}L${PAD.left},${H - PAD.bottom}Z`} fill="url(#chart-fill)" />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />

        {pins.map((m) => {
          const py = geo.y(geo.priceAt(Date.parse(m.at)));
          const top = 16 + m.level * 24;
          const on = m.id === active;
          return (
            <g
              key={m.id}
              className={`pin ${on ? 'is-active' : ''}`}
              onMouseEnter={() => onActive(m.id)}
              onClick={() => onActive(m.id)}
              data-testid={`pin-${m.id}`}
            >
              <line x1={m.px} x2={m.px} y1={top + 10} y2={py} className="pin-stem" />
              <circle cx={m.px} cy={py} r={on ? 5 : 4} className="pin-dot" />
              <circle cx={m.px} cy={top} r="11" className="pin-head" />
              <text x={m.px} y={top + 4} textAnchor="middle" className="pin-label">
                {m.label}
              </text>
            </g>
          );
        })}

        {hoverPoint && (
          <g className="crosshair">
            <line x1={geo.x(Date.parse(hoverPoint.t))} x2={geo.x(Date.parse(hoverPoint.t))} y1={PAD.top - 6} y2={H - PAD.bottom} />
            <circle cx={geo.x(Date.parse(hoverPoint.t))} cy={geo.y(hoverPoint.p)} r="4" fill={color} />
          </g>
        )}
      </svg>

      {hoverPoint && (
        <div className="chart-readout" style={{ left: Math.min(Math.max(geo.x(Date.parse(hoverPoint.t)) - 70, 0), width - 200) }}>
          <span className="num">{price(hoverPoint.p)}</span>
          <span className="muted">{dayTime(hoverPoint.t)}</span>
        </div>
      )}

      {activePin && showCard && (
        <div className="pin-card" style={{ left: activePin.px > width / 2 ? activePin.px - 316 - 18 : activePin.px + 18, top: PAD.top }}>
          <div className="pin-card-meta">
            <span className="pin-num">{activePin.label}</span>
            {activePin.publisher} · {dayTime(activePin.at)}
          </div>
          <p className="pin-card-headline">{activePin.headline}</p>
          {activePin.move !== null && (
            <p className={`pin-card-move ${activePin.move >= 0 ? 'text-up' : 'text-down'}`}>
              {pct(activePin.move)} <span className="muted">in the 6 hours after</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
