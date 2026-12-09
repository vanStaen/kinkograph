import React, { useMemo, useRef, useState } from "react";

import { formatNumber, formatTick, niceTicks } from "../helpers/format";
import { Legend } from "./Legend";
import { Tooltip } from "./Tooltip";
import { LINE_DASHES, Row, Series, num, str } from "./types";
import { useElementWidth } from "./useElementWidth";

interface TimeSeriesChartProps {
  data: Row[];
  xKey: string;
  series: Series[];
  // Short label on the axis, long label in the tooltip
  formatX: (x: string) => string;
  formatXLong?: (x: string) => string;
  height?: number;
  // Area wash under the line (only used with a single series)
  area?: boolean;
  ariaLabel: string;
}

const MARGIN = { top: 12, right: 52, bottom: 26, left: 44 };
const LABEL_GAP = 13;

export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  data,
  xKey,
  series: seriesProp,
  formatX,
  formatXLong = formatX,
  height = 240,
  area = false,
  ariaLabel,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const [hover, setHover] = useState<number | null>(null);

  // Several lines: each one gets its own dash pattern, besides its shade
  const series = useMemo(
    () =>
      seriesProp.length > 1
        ? seriesProp.map((s, i) => ({ ...s, dash: s.dash ?? LINE_DASHES[i] }))
        : seriesProp,
    [seriesProp],
  );

  const innerW = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerH = height - MARGIN.top - MARGIN.bottom;

  const max = useMemo(
    () => Math.max(0, ...data.flatMap((d) => series.map((s) => num(d, s.key)))),
    [data, series],
  );
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];

  const x = (i: number) =>
    MARGIN.left +
    (data.length > 1 ? (i * innerW) / (data.length - 1) : innerW / 2);
  const y = (v: number) => MARGIN.top + innerH * (1 - v / top);

  // About one x label every 80px
  const labelEvery = Math.max(1, Math.ceil(data.length / (innerW / 80)));

  // Direct labels at the end of the lines. Equal values share one label;
  // labels are pushed apart so they don't collide, and kept in the plot.
  const last = data[data.length - 1];
  const endLabels = (() => {
    if (!last || series.length > 4) return [];
    const values = [...new Set(series.map((s) => num(last, s.key)))];
    const labels = values
      .map((value) => ({ key: String(value), value, y: y(value) }))
      .sort((p, q) => p.y - q.y);
    for (let i = 1; i < labels.length; i += 1) {
      labels[i].y = Math.max(labels[i].y, labels[i - 1].y + LABEL_GAP);
    }
    const bottom = MARGIN.top + innerH;
    const overflow = labels.length ? labels[labels.length - 1].y - bottom : 0;
    if (overflow > 0) labels.forEach((l) => (l.y -= overflow));
    return labels;
  })();

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (data.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - MARGIN.left;
    const step = data.length > 1 ? innerW / (data.length - 1) : innerW;
    const index = Math.round(px / step);
    setHover(Math.min(data.length - 1, Math.max(0, index)));
  };

  if (data.length === 0) {
    return <div className="viz__empty">No data yet</div>;
  }

  const path = (key: string) =>
    data
      .map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(num(d, key))}`)
      .join(" ");

  return (
    <div className="viz" ref={ref}>
      {series.length > 1 && <Legend series={series} variant="line" />}
      <div className="viz__plot">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                className={t === 0 ? "viz__baseline" : "viz__grid"}
                x1={MARGIN.left}
                x2={MARGIN.left + innerW}
                y1={y(t)}
                y2={y(t)}
              />
              <text
                className="viz__tick"
                x={MARGIN.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
              >
                {formatTick(t, top)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === 0 ? (
              <text
                key={str(d, xKey)}
                className="viz__tick"
                x={x(i)}
                y={height - 6}
                textAnchor={
                  data.length > 1 && i === 0
                    ? "start"
                    : i === data.length - 1
                      ? "end"
                      : "middle"
                }
              >
                {formatX(str(d, xKey))}
              </text>
            ) : null,
          )}
          {area && series.length === 1 && (
            <path
              d={`${path(series[0].key)} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`}
              fill={series[0].color}
              opacity={0.1}
            />
          )}
          {series.map((s) => (
            <path
              key={s.key}
              d={path(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {series.map((s) => (
            <circle
              key={s.key}
              className="viz__dot"
              cx={x(data.length - 1)}
              cy={y(num(last, s.key))}
              r={4}
              fill={s.color}
            />
          ))}
          {endLabels.map((l) => (
            <text
              key={l.key}
              className="viz__directLabel"
              x={x(data.length - 1) + 8}
              y={l.y}
              dy="0.32em"
            >
              {formatNumber(l.value)}
            </text>
          ))}
          {hover !== null && (
            <g pointerEvents="none">
              <line
                className="viz__crosshair"
                x1={x(hover)}
                x2={x(hover)}
                y1={MARGIN.top}
                y2={MARGIN.top + innerH}
              />
              {series.map((s) => (
                <circle
                  key={s.key}
                  className="viz__dot"
                  cx={x(hover)}
                  cy={y(num(data[hover], s.key))}
                  r={4}
                  fill={s.color}
                />
              ))}
            </g>
          )}
        </svg>
        {hover !== null && (
          <Tooltip
            x={x(hover)}
            y={MARGIN.top}
            containerWidth={width}
            title={formatXLong(str(data[hover], xKey))}
            lines={series.map((s) => ({
              label: s.label,
              value: formatNumber(num(data[hover], s.key)),
              color: s.color,
            }))}
          />
        )}
      </div>
    </div>
  );
};
