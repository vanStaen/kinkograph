import React, { useMemo, useState } from "react";
import { Button, Segmented, Spin } from "antd";
import { ReloadOutlined } from "@ant-design/icons";

import { ErrorState } from "../../../component/ErrorState/ErrorState";
import { GalleryOverlaySimple } from "../../../component/GalleryOverlay/GalleryOverlaySimple";
import { AdminStatsState } from "./useAdminStats";
import { OverviewTab } from "./OverviewTab";
import { ContentTab } from "./ContentTab";
import { UserTable } from "./UserTable";
import { UserAvatarWall } from "./UserAvatarWall";
import { formatDate, formatNumber } from "./helpers/format";

import "./Dashboard.less";

export type DashboardView = "overview" | "stats" | "user";

export const DASHBOARD_VIEWS: DashboardView[] = ["overview", "stats", "user"];

type Range = "6" | "12" | "24" | "all";

const RANGES: { label: string; value: Range }[] = [
  { label: "6 months", value: "6" },
  { label: "12 months", value: "12" },
  { label: "24 months", value: "24" },
  { label: "All time", value: "all" },
];

const TITLES: Record<DashboardView, string> = {
  overview: "Overview",
  stats: "Content",
  user: "Users",
};

// The views with monthly charts, the ones the time range applies to
const TIMELINE_VIEWS: DashboardView[] = ["overview", "stats"];

interface DashboardProps extends AdminStatsState {
  view: DashboardView;
}

/** The statistics and user management tabs of the admin page. */
export const Dashboard: React.FC<DashboardProps> = ({
  view,
  stats,
  error,
  loading,
  reload,
  archive,
  remove,
}) => {
  const [range, setRange] = useState<Range>("12");
  const [pictureKey, setPictureKey] = useState<string | null>(null);

  const timeline = useMemo(() => {
    if (!stats) return [];
    return range === "all"
      ? stats.timeline
      : stats.timeline.slice(-Number(range));
  }, [stats, range]);

  const now = useMemo(
    () => (stats ? new Date(stats.generatedAt) : new Date()),
    [stats],
  );

  return (
    <div className="dashboard">
      {pictureKey && (
        <GalleryOverlaySimple
          picKey={pictureKey}
          setShowSingleGallery={() => setPictureKey(null)}
        />
      )}
      <header className="dashboard__header">
        <div>
          <div className="dashboard__titleRow">
            <h1 className="dashboard__title">{TITLES[view]}</h1>
            {stats && (
              <span className="dashboard__count">
                {formatNumber(stats.kpis.totalUsers)}{" "}
                {stats.kpis.totalUsers === 1 ? "user" : "users"} ·{" "}
                {formatNumber(stats.kpis.totalPictures)} pictures
              </span>
            )}
          </div>
          <p className="dashboard__tagline">
            {stats
              ? `Kinkograph as of ${formatDate(stats.generatedAt)}, ${new Date(
                  stats.generatedAt,
                ).toLocaleTimeString()}`
              : "Kinkograph"}
          </p>
        </div>
        <div className="dashboard__controls">
          {TIMELINE_VIEWS.includes(view) && stats && (
            <Segmented
              options={RANGES}
              value={range}
              onChange={(value) => setRange(value as Range)}
              aria-label="Time range of the monthly charts"
            />
          )}
          <Button icon={<ReloadOutlined />} onClick={reload} loading={loading}>
            Refresh
          </Button>
        </div>
      </header>

      {error && !stats ? (
        <ErrorState error={error} onRetry={reload} fullPage={false} />
      ) : !stats ? (
        <div className="dashboard__loading">
          <Spin size="large" />
        </div>
      ) : view === "overview" ? (
        <OverviewTab stats={stats} timeline={timeline} />
      ) : view === "stats" ? (
        <ContentTab stats={stats} timeline={timeline} />
      ) : (
        <>
          <section>
            <h2 className="dashboard__sectionTitle">Every user</h2>
            <UserAvatarWall users={stats.users.list} />
          </section>
          <section className="dashboard__section">
            <h2 className="dashboard__sectionTitle">Accounts</h2>
            <UserTable
              users={stats.users.list}
              now={now}
              onArchive={archive}
              onDelete={remove}
              onOpenPicture={setPictureKey}
            />
          </section>
        </>
      )}
    </div>
  );
};
