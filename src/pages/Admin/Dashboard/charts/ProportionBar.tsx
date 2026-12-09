import React from "react";

import { formatNumber, formatPercent } from "../helpers/format";

export interface ProportionPart {
  label: string;
  value: number;
  color: string;
}

interface ProportionBarProps {
  title: string;
  parts: ProportionPart[];
}

// A single 100% bar, to show how a whole splits into a few parts
export const ProportionBar: React.FC<ProportionBarProps> = ({
  title,
  parts,
}) => {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  return (
    <div className="proportion">
      <div className="proportion__header">
        <span className="proportion__title">{title}</span>
        <span className="proportion__total">{formatNumber(total)}</span>
      </div>
      <div className="proportion__bar" role="img" aria-label={title}>
        {parts.map((p) =>
          p.value > 0 ? (
            <span
              key={p.label}
              className="proportion__segment"
              style={{ flexGrow: p.value, background: p.color }}
              title={`${p.label}: ${formatNumber(p.value)} (${formatPercent(
                total > 0 ? p.value / total : 0,
                1,
              )})`}
            />
          ) : null,
        )}
        {total === 0 && <span className="proportion__segment--empty" />}
      </div>
      <ul className="proportion__legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span
              className="viz__swatch"
              style={{ background: p.color }}
              aria-hidden
            />
            <span className="proportion__legendLabel">{p.label}</span>
            <span className="proportion__legendValue">
              {formatNumber(p.value)}
              <span className="proportion__legendShare">
                {formatPercent(total > 0 ? p.value / total : 0)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
