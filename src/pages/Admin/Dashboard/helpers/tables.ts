import { TableView } from "../charts/ChartCard";
import { Series, Row, num, str } from "../charts/types";
import { BarListRow } from "../charts/BarList";
import { formatNumber, formatPercent } from "./format";

// Table view of a time series / column chart
export const seriesTable = (
  data: Row[],
  xKey: string,
  xLabel: string,
  series: Series[],
  formatX: (x: string) => string,
  // Optional last column listing names (e.g. the users behind a count)
  names?: (row: Row) => string[],
): TableView => ({
  columns: [xLabel, ...series.map((s) => s.label), ...(names ? ["Users"] : [])],
  rows: [...data]
    .reverse()
    .map((d) => [
      formatX(str(d, xKey)),
      ...series.map((s) => formatNumber(num(d, s.key))),
      ...(names ? [names(d).join(", ")] : []),
    ]),
  namesColumn: !!names,
});

// Table view of a bar list
export const barListTable = (rows: BarListRow[], label: string): TableView => {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return {
    columns: [label, "Count", "Share"],
    rows: rows.map((r) => [
      r.label,
      formatNumber(r.value),
      formatPercent(total > 0 ? r.value / total : 0, 1),
    ]),
  };
};
