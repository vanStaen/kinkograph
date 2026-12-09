import React from "react";

import { AdminStats, DayPoint, MonthPoint } from "./adminTypes";
import { ChartCard } from "./charts/ChartCard";
import { ColumnChart } from "./charts/ColumnChart";
import { BarList } from "./charts/BarList";
import { KpiTile } from "./charts/KpiTile";
import { ProportionBar } from "./charts/ProportionBar";
import {
  formatDay,
  formatGrowth,
  formatMonth,
  formatNumber,
  formatPercent,
} from "./helpers/format";
import { funnelLabel, languageLabel, recencyLabel } from "./helpers/labels";
import { VIZ } from "./helpers/palette";
import { barListTable, seriesTable } from "./helpers/tables";

interface OverviewTabProps {
  stats: AdminStats;
  timeline: MonthPoint[];
}

// User names shown in the tooltips (and in the table view)
const signupNames = (row: object) => (row as MonthPoint).signupUsers;
const lastLoginNames = (row: object) =>
  (row as MonthPoint | DayPoint).lastLoginUsers;

const share = (part: number, total: number) =>
  formatPercent(total > 0 ? part / total : 0);

const monthShort = (m: string) => formatMonth(m, true);
const monthLong = (m: string) => formatMonth(m);
const dayShort = (d: string) => formatDay(d);
const dayLong = (d: string) => formatDay(d, true);

/** Users: who signed up, who comes back, how the accounts split. */
export const OverviewTab: React.FC<OverviewTabProps> = ({
  stats,
  timeline,
}) => {
  const { kpis } = stats;

  const signups = [
    { key: "verifiedSignups", label: "Verified", color: VIZ.users },
    { key: "unverifiedSignups", label: "Not verified", color: VIZ.rest },
  ];
  const signupData = timeline.map((m) => ({
    ...m,
    unverifiedSignups: m.signups - m.verifiedSignups,
  }));
  const lastLogin = [{ key: "lastLogin", label: "Users", color: VIZ.users }];
  const recencyRows = stats.users.recency.map((r) => ({
    key: r.key,
    label: recencyLabel(r.key),
    value: r.count,
  }));
  const languageRows = stats.users.language.map((l) => ({
    key: String(l.key),
    label: languageLabel(l.key),
    value: l.count,
  }));
  const funnelRows = stats.users.funnel.map((f) => ({
    key: f.key,
    label: funnelLabel(f.key),
    value: f.count,
  }));
  const favoritesPerUser = stats.users.favoritesPerUser.map((b) => ({
    bucket: b.key,
    users: b.count,
  }));
  const usersSeries = [{ key: "users", label: "Users", color: VIZ.favorites }];
  const identity = (x: string) => x;

  return (
    <>
      <div className="dashboard__kpis">
        <KpiTile
          label="Users"
          value={formatNumber(kpis.totalUsers)}
          caption={`${formatNumber(kpis.admins)} admin${kpis.admins === 1 ? "" : "s"} · archived accounts not counted`}
        />
        <KpiTile
          label="Active in the last 30 days"
          value={formatNumber(kpis.mau)}
          caption={`${share(kpis.mau, kpis.totalUsers)} of all users · ${formatNumber(kpis.dau)} today`}
        />
        <KpiTile
          label="New users"
          value={formatNumber(kpis.newUsers30d)}
          delta={formatGrowth(kpis.newUsersGrowth)}
          caption="In the last 30 days"
        />
        <KpiTile
          label="Archived accounts"
          value={formatNumber(kpis.archivedUsers)}
          caption={`${share(kpis.archivedUsers, kpis.totalUsers + kpis.archivedUsers)} of all accounts`}
        />
        <KpiTile
          label="Verified email"
          value={formatNumber(kpis.verifiedUsers)}
          caption={`${formatPercent(kpis.verificationRate)} of all users`}
        />
        <KpiTile
          label="Access code"
          value={formatNumber(kpis.accessCodeUsers)}
          caption="Users who log in with an access code"
        />
        <KpiTile
          label="Activation"
          value={formatPercent(kpis.activationRate)}
          caption="Users with a favorite or a collection"
        />
        <KpiTile
          label="Median account age"
          value={`${formatNumber(kpis.medianAccountAgeDays)} days`}
          caption={`${formatNumber(kpis.neverLoggedIn)} never logged in`}
        />
      </div>

      <div className="dashboard__grid">
        <ChartCard
          title="Signups per month"
          subtitle="New accounts, by email verification"
          table={seriesTable(
            signupData,
            "month",
            "Month",
            signups,
            monthLong,
            signupNames,
          )}
        >
          <ColumnChart
            data={signupData}
            xKey="month"
            series={signups}
            formatX={monthShort}
            formatXLong={monthLong}
            ariaLabel="Signups per month"
            showValues
            names={signupNames}
          />
        </ChartCard>

        <ChartCard
          title="Last login per month"
          subtitle="Users by the month they were last seen"
          table={seriesTable(
            timeline,
            "month",
            "Month",
            lastLogin,
            monthLong,
            lastLoginNames,
          )}
        >
          <ColumnChart
            data={timeline}
            xKey="month"
            series={lastLogin}
            formatX={monthShort}
            formatXLong={monthLong}
            ariaLabel="Users by month of last login"
            showValues
            names={lastLoginNames}
          />
        </ChartCard>

        <ChartCard
          wide
          title="Last login per day"
          subtitle="Users by the day they were last seen, last 90 days"
          table={seriesTable(
            stats.daily,
            "day",
            "Day",
            lastLogin,
            dayLong,
            lastLoginNames,
          )}
        >
          <ColumnChart
            data={stats.daily}
            xKey="day"
            series={lastLogin}
            formatX={dayShort}
            formatXLong={dayLong}
            ariaLabel="Users by day of last login, last 90 days"
            height={180}
            names={lastLoginNames}
          />
        </ChartCard>

        <ChartCard title="Accounts" subtitle="How the user base splits">
          <div className="dashboard__proportions">
            <ProportionBar
              title="Email verification"
              parts={[
                {
                  label: "Verified",
                  value: kpis.verifiedUsers,
                  color: VIZ.users,
                },
                {
                  label: "Not verified",
                  value: kpis.unverifiedUsers,
                  color: VIZ.rest,
                },
              ]}
            />
            <ProportionBar
              title="Accounts"
              parts={[
                { label: "Users", value: kpis.totalUsers, color: VIZ.users },
                {
                  label: "Archived",
                  value: kpis.archivedUsers,
                  color: VIZ.rest,
                },
              ]}
            />
            <ProportionBar
              title="Login"
              parts={[
                {
                  label: "Password",
                  value: kpis.totalUsers - kpis.accessCodeUsers,
                  color: VIZ.users,
                },
                {
                  label: "Access code",
                  value: kpis.accessCodeUsers,
                  color: VIZ.pictures,
                },
              ]}
            />
            <ProportionBar
              title="Avatar"
              parts={[
                {
                  label: "With an avatar",
                  value: kpis.usersWithAvatar,
                  color: VIZ.users,
                },
                {
                  label: "Without",
                  value: kpis.totalUsers - kpis.usersWithAvatar,
                  color: VIZ.rest,
                },
              ]}
            />
          </div>
        </ChartCard>

        <ChartCard
          title="Activation"
          subtitle="How far users went, of all users"
          table={barListTable(funnelRows, "Step")}
        >
          <BarList rows={funnelRows} color={VIZ.users} shareOf="first" />
        </ChartCard>

        <ChartCard
          title="Last seen"
          subtitle="Users by time since their last login"
          table={barListTable(recencyRows, "Last login")}
        >
          <BarList rows={recencyRows} color={VIZ.users} />
        </ChartCard>

        <ChartCard
          title="Languages"
          table={barListTable(languageRows, "Language")}
        >
          <BarList rows={languageRows} color={VIZ.users} />
        </ChartCard>

        <ChartCard
          title="Favorites per user"
          subtitle={`${formatNumber(kpis.usersWithFavorites)} users with favorites · ${formatNumber(kpis.avgFavoritesPerUser)} on average`}
          table={seriesTable(
            favoritesPerUser,
            "bucket",
            "Favorites",
            usersSeries,
            identity,
          )}
        >
          <ColumnChart
            data={favoritesPerUser}
            xKey="bucket"
            series={usersSeries}
            formatX={identity}
            ariaLabel="Users by number of favorites"
            showValues
          />
        </ChartCard>
      </div>
    </>
  );
};
