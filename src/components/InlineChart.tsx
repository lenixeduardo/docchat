"use client";

import type { ChartPayload } from "@/types/docchat";

function formatNumber(val: number, unit?: string): string {
  const formatted = new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2,
  }).format(val);
  if (!unit) return formatted;
  if (unit === "R$" || unit === "US$" || unit === "$") {
    return `${unit} ${formatted}`;
  }
  return `${formatted}${unit === "%" ? "%" : ` ${unit}`}`;
}

export function InlineChart({ payload }: { payload: ChartPayload }) {
  const items = (payload.data ?? []).slice(0, 12);
  if (items.length === 0) return null;

  const maxVal = Math.max(...items.map((d) => Math.abs(d.value)), 1);

  if (payload.type === "line" && items.length >= 2) {
    const width = 560;
    const height = 220;
    const padLeft = 48;
    const padRight = 24;
    const padTop = 24;
    const padBottom = 42;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const minVal = Math.min(...items.map((d) => d.value), 0);
    const range = Math.max(maxVal - minVal, 1);

    const points = items.map((item, idx) => {
      const x =
        padLeft +
        (items.length === 1 ? innerW / 2 : (idx / (items.length - 1)) * innerW);
      const y = padTop + innerH - ((item.value - minVal) / range) * innerH;
      return { x, y, ...item };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

    return (
      <div className="my-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            {payload.title}
          </h4>
          {payload.unit && (
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
              {payload.unit}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[360px] h-auto"
            role="img"
            aria-label={payload.title}
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + innerH * (1 - ratio);
              const val = minVal + range * ratio;
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[var(--text-muted)] font-mono text-[10px]"
                  >
                    {new Intl.NumberFormat("pt-BR", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(val)}
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polyline}
            />
            {points.map((p, idx) => (
              <g key={idx}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={4}
                  fill="var(--bg-surface)"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                >
                  <title>{`${p.label}: ${formatNumber(p.value, payload.unit)}`}</title>
                </circle>
                <text
                  x={p.x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-[var(--text-secondary)] text-[10px]"
                >
                  {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>
    );
  }

  // Default: Horizontal bar chart (super readable for rankings & categories)
  return (
    <div className="my-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-[var(--text-primary)]">
          {payload.title}
        </h4>
        {payload.unit && (
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {payload.unit}
          </span>
        )}
      </div>
      <div className="space-y-2.5">
        {items.map((item, idx) => {
          const pct = Math.max((Math.abs(item.value) / maxVal) * 100, 2);
          return (
            <div key={idx} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {item.label}
                </span>
                <span className="shrink-0 font-mono tabular-nums text-[var(--text-secondary)]">
                  {formatNumber(item.value, payload.unit)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
