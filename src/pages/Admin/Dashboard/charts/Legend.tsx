import React from "react";
import { Series } from "./types";

interface LegendProps {
  series: Pick<Series, "label" | "color" | "dash">[];
  // Line charts show a line sample (with its dash), others a square
  variant?: "square" | "line";
}

export const Legend: React.FC<LegendProps> = ({
  series,
  variant = "square",
}) => (
  <ul className="viz__legend">
    {series.map((s) => (
      <li key={s.label} className="viz__legendItem">
        {variant === "line" ? (
          <svg className="viz__swatchLine" width={22} height={10} aria-hidden>
            <line
              x1={1}
              x2={21}
              y1={5}
              y2={5}
              stroke={s.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray={s.dash}
            />
          </svg>
        ) : (
          <span
            className="viz__swatch"
            style={{ background: s.color }}
            aria-hidden
          />
        )}
        {s.label}
      </li>
    ))}
  </ul>
);
