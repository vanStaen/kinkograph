import React, { useRef, useState } from "react";

import { formatNumber, formatTick, niceTicks } from "../helpers/format";
import { Legend } from "./Legend";
import { Tooltip } from "./Tooltip";
import { Row, Series, num, str } from "./types";
import { useElementWidth } from "./useElementWidth";

interface ColumnChartProps {
  data: Row[];
  xKey: string;
  // Stacked from the baseline up, in this order
  series: Series[];
  formatX: (x: string) => string;
  formatXLong?: (x: string) => string;
  height?: number;
  ariaLabel: string;
  // Show the total on top of the columns (when there is room for it)
  showValues?: boolean;
  // Names listed in the tooltip of a column (e.g. the users behind a count)
  names?: (row: Row) => string[];
}

const MARGIN = { top: 16, right: 8, bottom: 26, left: 44 };
const MAX_BAR = 24;
const GAP = 2;
const RADIUS = 4;

// Rectangle with the top corners rounded (square at the baseline)
const topRoundedRect = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
};

export const ColumnChart: React.FC<ColumnChartProps> = ({
  data,
  xKey,
  series,
  formatX,
  formatXLong = formatX,
  height = 220,
  ariaLabel,
  showValues = false,
  names,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const [hover, setHover] = useState<number | null>(null);

  if (data.length === 0) {
    return <div className="viz__empty">No data yet</div>;
  }

  const innerW = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const totals = data.map((d) =>
    series.reduce((sum, s) => sum + num(d, s.key), 0),
  );
  const ticks = niceTicks(Math.max(0, ...totals));
  const top = ticks[ticks.length - 1];

  const band = innerW / data.length;
  // Never fill the slot: the leftover is air. Touching bars keep a 2px gap.
  const barW = Math.max(1, Math.min(MAX_BAR, band * 0.7, band - GAP));
  const xCenter = (i: number) => MARGIN.left + band * i + band / 2;
  const scale = (v: number) => (innerH * v) / top;
  const baseline = MARGIN.top + innerH;

  const labelEvery = Math.max(1, Math.ceil(data.length / (innerW / 70)));
  const valuesFit = showValues && band >= 26;

  return (
    <div className="viz" ref={ref}>
      {series.length > 1 && <Legend series={series} />}
      <div className="viz__plot">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                className={t === 0 ? "viz__baseline" : "viz__grid"}
                x1={MARGIN.left}
                x2={MARGIN.left + innerW}
                y1={baseline - scale(t)}
                y2={baseline - scale(t)}
              />
              <text
                className="viz__tick"
                x={MARGIN.left - 8}
                y={baseline - scale(t)}
                dy="0.32em"
                textAnchor="end"
              >
                {formatTick(t, top)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            let stackTop = baseline;
            const segments = series.map((s, si) => {
              const value = num(d, s.key);
              const h = scale(value);
              // 2px surface gap between stacked segments
              const gap = si > 0 && stackTop < baseline ? GAP : 0;
              const segH = Math.max(0, h - gap);
              const y = stackTop - gap - segH;
              stackTop = y;
              return { s, segH, y, value };
            });
            const lastVisible = [...segments]
              .reverse()
              .find((seg) => seg.segH > 0);
            return (
              <g key={str(d, xKey)}>
                {hover === i && (
                  <rect
                    className="viz__hoverBand"
                    x={MARGIN.left + band * i}
                    y={MARGIN.top}
                    width={band}
                    height={innerH}
                  />
                )}
                {segments.map(({ s, segH, y }) =>
                  segH > 0 ? (
                    s === lastVisible?.s ? (
                      <path
                        key={s.key}
                        d={topRoundedRect(xCenter(i) - barW / 2, y, barW, segH)}
                        fill={s.color}
                      />
                    ) : (
                      <rect
                        key={s.key}
                        x={xCenter(i) - barW / 2}
                        y={y}
                        width={barW}
                        height={segH}
                        fill={s.color}
                      />
                    )
                  ) : null,
                )}
                {valuesFit && totals[i] > 0 && (
                  <text
                    className="viz__directLabel"
                    x={xCenter(i)}
                    y={baseline - scale(totals[i]) - 4}
                    textAnchor="middle"
                  >
                    {formatNumber(totals[i])}
                  </text>
                )}
                {i % labelEvery === 0 && (
                  <text
                    className="viz__tick"
                    x={xCenter(i)}
                    y={height - 6}
                    textAnchor="middle"
                  >
                    {formatX(str(d, xKey))}
                  </text>
                )}
                {/* Hit target: the whole band, bigger than the mark */}
                <rect
                  x={MARGIN.left + band * i}
                  y={MARGIN.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>
        {hover !== null && (
          <Tooltip
            x={xCenter(hover)}
            y={MARGIN.top}
            containerWidth={width}
            title={formatXLong(str(data[hover], xKey))}
            lines={[
              ...[...series].reverse().map((s) => ({
                label: s.label,
                value: formatNumber(num(data[hover], s.key)),
                color: s.color,
              })),
              ...(series.length > 1
                ? [{ label: "Total", value: formatNumber(totals[hover]) }]
                : []),
            ]}
            names={names?.(data[hover])}
          />
        )}
      </div>
    </div>
  );
};
