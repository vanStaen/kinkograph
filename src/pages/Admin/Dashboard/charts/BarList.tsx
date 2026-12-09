import React, { useState } from "react";

import { formatNumber, formatPercent } from "../helpers/format";

export interface BarListRow {
  key: string;
  label: string;
  value: number;
  // Optional secondary text, under the label
  hint?: string;
}

interface BarListProps {
  rows: BarListRow[];
  color: string;
  // Share shown in the tooltip: of the total (default) or of the first row
  shareOf?: "total" | "first";
  emptyText?: string;
}

// Horizontal bars, one per category, value at the tip
export const BarList: React.FC<BarListProps> = ({
  rows,
  color,
  shareOf = "total",
  emptyText = "No data yet",
}) => {
  const [hover, setHover] = useState<string | null>(null);

  if (rows.length === 0 || rows.every((r) => r.value === 0)) {
    return <div className="viz__empty">{emptyText}</div>;
  }

  const max = Math.max(...rows.map((r) => r.value));
  const reference =
    shareOf === "first"
      ? rows[0].value
      : rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <ul className="barList">
      {rows.map((row) => (
        <li
          key={row.key}
          className={`barList__row ${hover === row.key ? "barList__row--hover" : ""}`}
          onMouseEnter={() => setHover(row.key)}
          onMouseLeave={() => setHover(null)}
          title={`${row.label}: ${formatNumber(row.value)} (${formatPercent(
            reference > 0 ? row.value / reference : 0,
            1,
          )}${shareOf === "first" ? " of the first step" : " of total"})`}
        >
          <span className="barList__label">
            {row.label}
            {row.hint && <span className="barList__hint">{row.hint}</span>}
          </span>
          <span className="barList__track">
            <span
              className="barList__bar"
              style={{
                width: `${max > 0 ? (row.value / max) * 100 : 0}%`,
                // A zero has no bar, any other value stays visible
                minWidth: row.value > 0 ? 2 : 0,
                background: color,
              }}
            />
            <span className="barList__value">{formatNumber(row.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};
