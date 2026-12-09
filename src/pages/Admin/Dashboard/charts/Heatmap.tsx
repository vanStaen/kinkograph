import React, { useState } from "react";

import { formatNumber } from "../helpers/format";
import { SEQ_STEPS, seqFill, seqStep } from "./sequential";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

interface HeatmapProps {
  // 7 rows (Monday first) of 24 hours
  values: number[][];
  unit: string;
}

export const Heatmap: React.FC<HeatmapProps> = ({ values, unit }) => {
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const max = Math.max(0, ...values.flat());

  return (
    <div className="heatmap">
      <div
        className="heatmap__grid"
        role="img"
        aria-label={`${unit} per weekday and hour`}
      >
        <span />
        {HOURS.map((h) => (
          <span key={h} className="heatmap__hour">
            {h % 3 === 0 ? h : ""}
          </span>
        ))}
        {values.map((row, d) => (
          <React.Fragment key={DAYS[d]}>
            <span className="heatmap__day">{DAYS[d]}</span>
            {row.map((value, h) => (
              <span
                key={h}
                className={`heatmap__cell ${
                  hover?.d === d && hover?.h === h ? "heatmap__cell--hover" : ""
                }`}
                style={{ background: seqFill(seqStep(value, max)) }}
                onMouseEnter={() => setHover({ d, h })}
                onMouseLeave={() => setHover(null)}
                title={`${DAYS[d]} ${h}:00–${h + 1}:00 UTC: ${formatNumber(value)} ${unit}`}
              />
            ))}
          </React.Fragment>
        ))}
      </div>
      <div className="heatmap__footer">
        <span className="heatmap__readout">
          {hover
            ? `${DAYS[hover.d]} ${hover.h}:00–${hover.h + 1}:00 UTC · ${formatNumber(
                values[hover.d][hover.h],
              )} ${unit}`
            : "Hover a cell for details · hours in UTC"}
        </span>
        <span className="heatmap__scale">
          0
          {Array.from({ length: SEQ_STEPS }, (_, i) => (
            <span
              key={i}
              className="heatmap__scaleStep"
              style={{ background: seqFill(i) }}
            />
          ))}
          {formatNumber(max)}
        </span>
      </div>
    </div>
  );
};
