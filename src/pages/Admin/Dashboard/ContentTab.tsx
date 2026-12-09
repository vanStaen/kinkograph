import React from "react";

import { AdminStats, MonthPoint, TopPicture } from "./adminTypes";
import { ChartCard } from "./charts/ChartCard";
import { ColumnChart } from "./charts/ColumnChart";
import { TimeSeriesChart } from "./charts/TimeSeriesChart";
import { BarList, BarListRow } from "./charts/BarList";
import { Heatmap } from "./charts/Heatmap";
import { KpiTile } from "./charts/KpiTile";
import { ProportionBar } from "./charts/ProportionBar";
import {
  formatDay,
  formatGrowth,
  formatMonth,
  formatNumber,
  formatPercent,
} from "./helpers/format";
import { VIZ } from "./helpers/palette";
import { barListTable, seriesTable } from "./helpers/tables";

interface ContentTabProps {
  stats: AdminStats;
  timeline: MonthPoint[];
}

const monthShort = (m: string) => formatMonth(m, true);
const monthLong = (m: string) => formatMonth(m);
const dayShort = (d: string) => formatDay(d);
const dayLong = (d: string) => formatDay(d, true);
const identity = (x: string) => x;

const share = (part: number, total: number) =>
  formatPercent(total > 0 ? part / total : 0);

const pictureRows = (pictures: TopPicture[]): BarListRow[] =>
  pictures.map((p) => ({
    key: String(p.id),
    label: `#${p.id}`,
    value: p.count,
  }));

const bucketData = (entries: { key: string; count: number }[]) =>
  entries.map((e) => ({ bucket: e.key, count: e.count }));

/** The content: pictures, tags, collections and favorites. */
export const ContentTab: React.FC<ContentTabProps> = ({ stats, timeline }) => {
  const { kpis } = stats;

  const uploads = [{ key: "uploads", label: "Pictures", color: VIZ.pictures }];
  const cumulative = [
    { key: "cumulativePictures", label: "Pictures", color: VIZ.pictures },
  ];
  const collections = [
    { key: "collections", label: "Collections", color: VIZ.collections },
  ];
  const countSeries = (label: string, color: string) => [
    { key: "count", label, color },
  ];
  const tagRows = stats.tags.top.map((t) => ({
    key: t.key,
    label: t.key === "__other__" ? "Other tags" : t.key,
    value: t.count,
  }));
  const typeRows = stats.pictures.byType.map((t) => ({
    key: String(t.key),
    label: t.key ? t.key.toUpperCase() : "Unknown",
    value: t.count,
  }));
  const mostFavorited = pictureRows(stats.pictures.mostFavorited);
  const mostCollected = pictureRows(stats.pictures.mostCollected);
  const tagsPerPicture = bucketData(stats.pictures.tagsPerPicture);
  const picturesPerTag = bucketData(stats.tags.picturesPerTag);
  const picturesPerCollection = bucketData(
    stats.collections.picturesPerCollection,
  );

  return (
    <>
      <div className="dashboard__kpis">
        <KpiTile
          label="Pictures"
          value={formatNumber(kpis.totalPictures)}
          caption={`${formatNumber(kpis.taggedPictures)} tagged`}
        />
        <KpiTile
          label="Uploads"
          value={formatNumber(kpis.uploads30d)}
          delta={formatGrowth(kpis.uploadsGrowth)}
          caption="In the last 30 days"
        />
        <KpiTile
          label="Missing tags"
          value={formatNumber(kpis.missingTags)}
          caption={`${share(kpis.missingTags, kpis.totalPictures)} of the pictures · not shown in the gallery`}
        />
        <KpiTile
          label="Possible duplicates"
          value={formatNumber(kpis.withSimilar)}
          caption={`Pictures with similar ones · ${formatNumber(kpis.withFingerprint)} fingerprinted`}
        />
        <KpiTile
          label="Tags"
          value={formatNumber(kpis.totalTags)}
          caption={`${formatNumber(kpis.unusedTags)} unused · ${formatNumber(kpis.avgTagsPerPicture)} per picture on average`}
        />
        <KpiTile
          label="Collections"
          value={formatNumber(kpis.totalCollections)}
          caption={`${formatNumber(kpis.avgPicturesPerCollection)} pictures on average`}
        />
        <KpiTile
          label="Favorites"
          value={formatNumber(kpis.totalFavorites)}
          caption={`${formatNumber(kpis.favoritedPictures)} different pictures`}
        />
        <KpiTile
          label="In a collection"
          value={formatNumber(kpis.picturesInCollections)}
          caption={`${share(kpis.picturesInCollections, kpis.totalPictures)} of the pictures`}
        />
      </div>

      <div className="dashboard__grid">
        <ChartCard
          title="Uploads per month"
          table={seriesTable(timeline, "month", "Month", uploads, monthLong)}
        >
          <ColumnChart
            data={timeline}
            xKey="month"
            series={uploads}
            formatX={monthShort}
            formatXLong={monthLong}
            ariaLabel="Pictures uploaded per month"
            showValues
          />
        </ChartCard>

        <ChartCard
          title="Pictures in the gallery"
          subtitle="Total uploaded, at the end of each month"
          table={seriesTable(timeline, "month", "Month", cumulative, monthLong)}
        >
          <TimeSeriesChart
            data={timeline}
            xKey="month"
            series={cumulative}
            formatX={monthShort}
            formatXLong={monthLong}
            ariaLabel="Total pictures per month"
            area
          />
        </ChartCard>

        <ChartCard
          wide
          title="Uploads per day"
          subtitle="Last 90 days"
          table={seriesTable(stats.daily, "day", "Day", uploads, dayLong)}
        >
          <ColumnChart
            data={stats.daily}
            xKey="day"
            series={uploads}
            formatX={dayShort}
            formatXLong={dayLong}
            ariaLabel="Pictures uploaded per day, last 90 days"
            height={180}
          />
        </ChartCard>

        <ChartCard
          wide
          title="When pictures are uploaded"
          subtitle="Uploads per weekday and hour (UTC), all time"
        >
          <Heatmap values={stats.heatmap} unit="uploads" />
        </ChartCard>

        <ChartCard title="Pictures" subtitle="How the pictures split">
          <div className="dashboard__proportions">
            <ProportionBar
              title="Adult content"
              parts={[
                {
                  label: "Adult",
                  value: kpis.adultPictures,
                  color: VIZ.pictures,
                },
                {
                  label: "Not adult",
                  value: kpis.notAdultPictures,
                  color: VIZ.light,
                },
                {
                  label: "Not set",
                  value: kpis.adultUnknown,
                  color: VIZ.rest,
                },
              ]}
            />
            <ProportionBar
              title="Tags"
              parts={[
                {
                  label: "Tagged",
                  value: kpis.taggedPictures,
                  color: VIZ.pictures,
                },
                {
                  label: "Missing tags",
                  value: kpis.missingTags,
                  color: VIZ.rest,
                },
              ]}
            />
            <ProportionBar
              title="Fingerprint (duplicate detection)"
              parts={[
                {
                  label: "Fingerprinted",
                  value: kpis.withFingerprint,
                  color: VIZ.pictures,
                },
                {
                  label: "Without",
                  value: kpis.totalPictures - kpis.withFingerprint,
                  color: VIZ.rest,
                },
              ]}
            />
          </div>
        </ChartCard>

        <ChartCard title="Collections" subtitle="How the collections split">
          <div className="dashboard__proportions">
            <ProportionBar
              title="Visibility"
              parts={[
                {
                  label: "Public link",
                  value: kpis.totalCollections - kpis.privateCollections,
                  color: VIZ.collections,
                },
                {
                  label: "Private",
                  value: kpis.privateCollections,
                  color: VIZ.pictures,
                },
              ]}
            />
            <ProportionBar
              title="Sharing"
              parts={[
                {
                  label: "Shared with users",
                  value: kpis.sharedCollections,
                  color: VIZ.collections,
                },
                {
                  label: "Not shared",
                  value: kpis.totalCollections - kpis.sharedCollections,
                  color: VIZ.rest,
                },
              ]}
            />
            <ProportionBar
              title="Archived"
              parts={[
                {
                  label: "Active",
                  value: kpis.totalCollections - kpis.archivedCollections,
                  color: VIZ.collections,
                },
                {
                  label: "Archived",
                  value: kpis.archivedCollections,
                  color: VIZ.rest,
                },
              ]}
            />
          </div>
        </ChartCard>

        <ChartCard
          title="Most used tags"
          subtitle="Pictures per tag"
          table={barListTable(tagRows, "Tag")}
        >
          <BarList rows={tagRows} color={VIZ.pictures} />
        </ChartCard>

        <ChartCard
          title="Tags per picture"
          table={seriesTable(
            tagsPerPicture,
            "bucket",
            "Tags",
            countSeries("Pictures", VIZ.pictures),
            identity,
          )}
        >
          <ColumnChart
            data={tagsPerPicture}
            xKey="bucket"
            series={countSeries("Pictures", VIZ.pictures)}
            formatX={identity}
            ariaLabel="Pictures by number of tags"
            showValues
          />
        </ChartCard>

        <ChartCard
          title="Pictures per tag"
          subtitle={`${formatNumber(kpis.unusedTags)} tags on no picture`}
          table={seriesTable(
            picturesPerTag,
            "bucket",
            "Pictures",
            countSeries("Tags", VIZ.pictures),
            identity,
          )}
        >
          <ColumnChart
            data={picturesPerTag}
            xKey="bucket"
            series={countSeries("Tags", VIZ.pictures)}
            formatX={identity}
            ariaLabel="Tags by number of pictures"
            showValues
          />
        </ChartCard>

        <ChartCard
          title="Collections per month"
          subtitle="New collections"
          table={seriesTable(
            timeline,
            "month",
            "Month",
            collections,
            monthLong,
          )}
        >
          <ColumnChart
            data={timeline}
            xKey="month"
            series={collections}
            formatX={monthShort}
            formatXLong={monthLong}
            ariaLabel="Collections created per month"
            showValues
          />
        </ChartCard>

        <ChartCard
          title="Pictures per collection"
          table={seriesTable(
            picturesPerCollection,
            "bucket",
            "Pictures",
            countSeries("Collections", VIZ.collections),
            identity,
          )}
        >
          <ColumnChart
            data={picturesPerCollection}
            xKey="bucket"
            series={countSeries("Collections", VIZ.collections)}
            formatX={identity}
            ariaLabel="Collections by number of pictures"
            showValues
          />
        </ChartCard>

        <ChartCard
          title="Most favorited pictures"
          subtitle="Users who have them in their favorites"
          table={barListTable(mostFavorited, "Picture")}
        >
          <BarList
            rows={mostFavorited}
            color={VIZ.favorites}
            emptyText="No favorites yet"
          />
        </ChartCard>

        <ChartCard
          title="Most collected pictures"
          subtitle="Collections they are in"
          table={barListTable(mostCollected, "Picture")}
        >
          <BarList
            rows={mostCollected}
            color={VIZ.collections}
            emptyText="No collections yet"
          />
        </ChartCard>

        <ChartCard title="File types" table={barListTable(typeRows, "Type")}>
          <BarList rows={typeRows} color={VIZ.pictures} />
        </ChartCard>
      </div>
    </>
  );
};
