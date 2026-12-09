import React from "react";

export interface TooltipLine {
  label: string;
  value: string;
  color?: string;
}

interface TooltipProps {
  x: number;
  y: number;
  // Width of the container, to flip the tooltip on the right edge
  containerWidth: number;
  title: string;
  lines: TooltipLine[];
  // Optional list of names (e.g. users), shown under the values
  names?: string[];
}

// Above this, the list is cut and ends with "+ N more"
export const MAX_TOOLTIP_NAMES = 15;

export const Tooltip: React.FC<TooltipProps> = ({
  x,
  y,
  containerWidth,
  title,
  lines,
  names,
}) => {
  const flip = x > containerWidth * 0.6;
  return (
    <div
      className="viz__tooltip"
      role="status"
      style={{
        top: y,
        ...(flip ? { right: containerWidth - x + 12 } : { left: x + 12 }),
      }}
    >
      <div className="viz__tooltipTitle">{title}</div>
      {lines.map((line) => (
        <div className="viz__tooltipLine" key={line.label}>
          {line.color && (
            <span
              className="viz__swatch"
              style={{ background: line.color }}
              aria-hidden
            />
          )}
          <span className="viz__tooltipLabel">{line.label}</span>
          <span className="viz__tooltipValue">{line.value}</span>
        </div>
      ))}
      {names && names.length > 0 && (
        <ul className="viz__tooltipNames">
          {names.slice(0, MAX_TOOLTIP_NAMES).map((name) => (
            <li key={name}>{name}</li>
          ))}
          {names.length > MAX_TOOLTIP_NAMES && (
            <li className="viz__tooltipMore">
              + {names.length - MAX_TOOLTIP_NAMES} more
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
