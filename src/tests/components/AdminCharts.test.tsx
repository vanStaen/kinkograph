import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { TimeSeriesChart } from "../../pages/Admin/Dashboard/charts/TimeSeriesChart";
import { ColumnChart } from "../../pages/Admin/Dashboard/charts/ColumnChart";
import { BarList } from "../../pages/Admin/Dashboard/charts/BarList";
import { ProportionBar } from "../../pages/Admin/Dashboard/charts/ProportionBar";
import { ChartCard } from "../../pages/Admin/Dashboard/charts/ChartCard";
import {
  formatGrowth,
  formatMonth,
  formatRelative,
  niceTicks,
} from "../../pages/Admin/Dashboard/helpers/format";
import { initials } from "../../pages/Admin/Dashboard/UserAvatar";

const series = [
  { key: "users", label: "Users", color: "gold" },
  { key: "pictures", label: "Pictures", color: "darkgoldenrod" },
  { key: "collections", label: "Collections", color: "khaki" },
];

const renderLines = (last: Record<string, number>) =>
  render(
    <TimeSeriesChart
      data={[
        { day: "2026-06-14", users: 4, pictures: 1, collections: 0 },
        { day: "2026-06-15", ...last },
      ]}
      xKey="day"
      series={series}
      formatX={(d) => d}
      ariaLabel="Daily activity"
    />,
  );

const endLabels = (container: HTMLElement) =>
  [...container.querySelectorAll(".viz__directLabel")].map((label) => ({
    text: label.textContent,
    y: Number(label.getAttribute("y")),
  }));

describe("TimeSeriesChart", () => {
  it("shows one end label when the last values are equal", () => {
    const { container } = renderLines({
      users: 0,
      pictures: 0,
      collections: 0,
    });
    expect(endLabels(container).map((l) => l.text)).toEqual(["0"]);
  });

  it("keeps the end labels inside the plot", () => {
    const { container } = renderLines({
      users: 1,
      pictures: 0,
      collections: 0,
    });
    const labels = endLabels(container);
    expect(labels.map((l) => l.text)).toEqual(["1", "0"]);
    const baseline = Number(
      container.querySelector(".viz__baseline")?.getAttribute("y1"),
    );
    labels.forEach((l) => expect(l.y).toBeLessThanOrEqual(baseline));
  });

  it("draws each line with its own dash pattern, shown in the legend", () => {
    const { container } = renderLines({
      users: 1,
      pictures: 2,
      collections: 3,
    });
    const dashes = [...container.querySelectorAll("path[fill='none']")].map(
      (path) => path.getAttribute("stroke-dasharray"),
    );
    expect(dashes).toEqual([null, "7 4", "2 3"]);
    expect(container.querySelectorAll(".viz__swatchLine")).toHaveLength(3);
  });
});

describe("ColumnChart", () => {
  it("lists the names behind a column in its tooltip", () => {
    const { container } = render(
      <ColumnChart
        data={[
          { month: "2026-05", users: 2, names: ["bea", "carl"] },
          { month: "2026-06", users: 0, names: [] },
        ]}
        xKey="month"
        series={[series[0]]}
        formatX={(m) => m}
        ariaLabel="Signups"
        names={(row) => (row as { names: string[] }).names}
      />,
    );
    const hitTargets = container.querySelectorAll("rect[fill='transparent']");
    fireEvent.mouseEnter(hitTargets[0]);
    expect(screen.getByRole("status")).toHaveTextContent("bea");
    expect(screen.getByRole("status")).toHaveTextContent("carl");
  });

  it("says when there is no data", () => {
    render(
      <ColumnChart
        data={[]}
        xKey="month"
        series={[series[0]]}
        formatX={(m) => m}
        ariaLabel="Signups"
      />,
    );
    expect(screen.getByText("No data yet")).toBeInTheDocument();
  });
});

describe("BarList and ProportionBar", () => {
  it("shows the values of the bars", () => {
    render(
      <BarList
        rows={[
          { key: "rope", label: "rope", value: 12 },
          { key: "latex", label: "latex", value: 3 },
        ]}
        color="gold"
      />,
    );
    expect(screen.getByText("rope")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("shows the share of each part", () => {
    render(
      <ProportionBar
        title="Email verification"
        parts={[
          { label: "Verified", value: 3, color: "gold" },
          { label: "Not verified", value: 1, color: "grey" },
        ]}
      />,
    );
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("25%")).toBeInTheDocument();
  });
});

describe("ChartCard", () => {
  it("switches between the chart and its table", () => {
    render(
      <ChartCard
        title="Languages"
        table={{ columns: ["Language", "Count"], rows: [["German", 2]] }}
      >
        <div>the chart</div>
      </ChartCard>,
    );
    expect(screen.getByText("the chart")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Table/ }));
    expect(screen.getByRole("table")).toHaveTextContent("German");
    fireEvent.click(screen.getByRole("button", { name: /Chart/ }));
    expect(screen.getByText("the chart")).toBeInTheDocument();
  });
});

describe("format helpers", () => {
  it("makes clean ticks", () => {
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(17)).toEqual([0, 5, 10, 15, 20]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });

  it("formats months, growth and relative dates", () => {
    expect(formatMonth("2026-03")).toBe("Mar 2026");
    expect(formatMonth("2026-03", true)).toBe("Mar 26");
    expect(formatGrowth(0.25)).toBe("+25%");
    expect(formatGrowth(-0.1)).toBe("−10%");
    expect(formatGrowth(null)).toBeNull();
    const now = new Date("2026-06-15T12:00:00Z");
    expect(formatRelative(null, now)).toBe("Never");
    expect(formatRelative("2026-06-05T12:00:00Z", now)).toBe("10 days ago");
  });

  it("makes the initials of a user", () => {
    expect(
      initials({ username: "bea", firstname: "Bea", lastname: "Doe" }),
    ).toBe("BD");
    expect(
      initials({ username: "carl", firstname: null, lastname: null }),
    ).toBe("CA");
  });
});
