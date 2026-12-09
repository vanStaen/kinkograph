import React from "react";
import { ArrowUpOutlined, ArrowDownOutlined } from "@ant-design/icons";

interface KpiTileProps {
  label: string;
  value: string;
  // Context line under the value
  caption?: string;
  // Change vs. previous period, e.g. "+12%"
  delta?: string | null;
  deltaLabel?: string;
}

export const KpiTile: React.FC<KpiTileProps> = ({
  label,
  value,
  caption,
  delta,
  deltaLabel = "vs. previous 30 days",
}) => {
  const direction = delta?.startsWith("+")
    ? "up"
    : delta?.startsWith("−")
      ? "down"
      : "flat";
  return (
    <div className="kpi">
      <div className="kpi__label">{label}</div>
      <div className="kpi__value">{value}</div>
      {delta && (
        <div className={`kpi__delta kpi__delta--${direction}`}>
          {direction === "up" && <ArrowUpOutlined aria-label="up" />}
          {direction === "down" && <ArrowDownOutlined aria-label="down" />}
          <span>{delta}</span>
          <span className="kpi__deltaLabel">{deltaLabel}</span>
        </div>
      )}
      {caption && <div className="kpi__caption">{caption}</div>}
    </div>
  );
};
