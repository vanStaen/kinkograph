/**
 * @jest-environment node
 */
import {
  computeAdminStats,
  monthKey,
  monthRange,
  parseTags,
} from "./adminStats.js";

const NOW = new Date("2026-06-15T12:00:00Z");
const daysAgo = (days) => new Date(NOW.getTime() - days * 86400000);

const user = (overrides) => ({
  id: 1,
  username: "user",
  firstname: "First",
  lastname: "Last",
  email: "user@example.com",
  avatar: null,
  language: "en",
  verifiedEmail: true,
  archived: false,
  is_admin: false,
  has_access_code: false,
  favorites: [],
  last_login: daysAgo(2),
  createdAt: daysAgo(100),
  ...overrides,
});

const picture = (overrides) => ({
  id: 1,
  key: "k1",
  tags: '["rope"]',
  tags_missing: false,
  adult_content: false,
  original_type: "jpeg",
  fingerprint: true,
  similar: [],
  createdAt: daysAgo(10),
  ...overrides,
});

const data = () => ({
  users: [
    user({
      id: 1,
      username: "admin",
      is_admin: true,
      favorites: [10, 11, 999],
      last_login: daysAgo(0.1),
    }),
    user({
      id: 2,
      username: "bea",
      has_access_code: true,
      verifiedEmail: false,
      language: "de",
      favorites: [10],
      createdAt: daysAgo(5),
      avatar: "https://example.com/a.png",
    }),
    user({
      id: 3,
      username: "carl",
      last_login: null,
      language: "fr",
      createdAt: daysAgo(40),
    }),
    // Archived: only counted as archived
    user({
      id: 4,
      username: "dora",
      archived: true,
      is_admin: false,
      favorites: [10, 11, 12],
      last_login: daysAgo(0.5),
      createdAt: daysAgo(3),
    }),
  ],
  pictures: [
    picture({ id: 10, key: "k10", tags: '["rope","latex"]' }),
    picture({
      id: 11,
      key: "k11",
      tags: '["rope"]',
      adult_content: true,
      createdAt: daysAgo(45),
    }),
    picture({
      id: 12,
      key: "k12",
      tags: null,
      tags_missing: true,
      adult_content: null,
      fingerprint: false,
      similar: [10],
      createdAt: new Date("2026-06-08T09:30:00Z"), // a Monday, 9h UTC
    }),
  ],
  tags: [
    { id: 1, tag: "rope" },
    { id: 2, tag: "latex" },
    { id: 3, tag: "leather" },
  ],
  collections: [
    {
      id: 1,
      userId: 1,
      pictures: [10, 11],
      sharedWith: [2, 4],
      private: false,
      archived: false,
      createdAt: daysAgo(3),
    },
    {
      id: 2,
      userId: 2,
      pictures: [10],
      sharedWith: [],
      private: true,
      archived: false,
      createdAt: daysAgo(3),
    },
    // Of an archived account: left out
    {
      id: 3,
      userId: 4,
      pictures: [12],
      sharedWith: [1],
      private: false,
      archived: false,
      createdAt: daysAgo(1),
    },
  ],
});

describe("helpers", () => {
  it("formats months and ranges in UTC", () => {
    expect(monthKey("2026-01-31T23:30:00Z")).toBe("2026-01");
    expect(monthRange("2025-11-10", "2026-02-01")).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });

  it("parses the tags column", () => {
    expect(parseTags('["a","b","a"]')).toEqual(["a", "b"]);
    expect(parseTags(null)).toEqual([]);
    expect(parseTags("not json")).toEqual([]);
    expect(parseTags('{"a":1}')).toEqual([]);
  });
});

describe("computeAdminStats", () => {
  const stats = computeAdminStats(data(), NOW);

  it("does not count archived accounts as users", () => {
    expect(stats.kpis.totalUsers).toBe(3);
    expect(stats.kpis.archivedUsers).toBe(1);
    expect(stats.kpis.admins).toBe(1);
    expect(stats.kpis.verifiedUsers).toBe(2);
    expect(stats.kpis.accessCodeUsers).toBe(1);
    expect(stats.kpis.usersWithAvatar).toBe(1);
    expect(stats.kpis.newUsers30d).toBe(1);
    expect(stats.kpis.neverLoggedIn).toBe(1);
    // dora logged in 12 hours ago, but is archived
    expect(stats.kpis.dau).toBe(1);
    expect(stats.kpis.wau).toBe(2);
  });

  it("leaves out the collections and favorites of archived accounts", () => {
    expect(stats.kpis.totalCollections).toBe(2);
    expect(stats.kpis.privateCollections).toBe(1);
    // Shared with bea (dora is archived)
    expect(stats.kpis.sharedCollections).toBe(1);
    // admin: 10, 11 (999 does not exist), bea: 10
    expect(stats.kpis.totalFavorites).toBe(3);
    expect(stats.kpis.usersWithFavorites).toBe(2);
    expect(stats.pictures.mostFavorited).toEqual([
      { id: 10, key: "k10", count: 2 },
      { id: 11, key: "k11", count: 1 },
    ]);
    expect(stats.pictures.mostCollected[0]).toEqual({
      id: 10,
      key: "k10",
      count: 2,
    });
  });

  it("counts pictures and tags", () => {
    expect(stats.kpis.totalPictures).toBe(3);
    expect(stats.kpis.missingTags).toBe(1);
    expect(stats.kpis.adultPictures).toBe(1);
    expect(stats.kpis.notAdultPictures).toBe(1);
    expect(stats.kpis.adultUnknown).toBe(1);
    expect(stats.kpis.withFingerprint).toBe(2);
    expect(stats.kpis.withSimilar).toBe(1);
    expect(stats.kpis.uploads30d).toBe(2);
    expect(stats.kpis.totalTags).toBe(3);
    expect(stats.kpis.unusedTags).toBe(1);
    expect(stats.tags.top).toEqual([
      { key: "rope", count: 2 },
      { key: "latex", count: 1 },
    ]);
    expect(stats.pictures.tagsPerPicture.slice(0, 3)).toEqual([
      { key: "0", count: 1 },
      { key: "1", count: 1 },
      { key: "2", count: 1 },
    ]);
  });

  it("builds the timeline, the daily series and the heatmap", () => {
    const last = stats.timeline[stats.timeline.length - 1];
    expect(last.month).toBe("2026-06");
    expect(last.signups).toBe(1);
    expect(last.signupUsers).toEqual(["bea"]);
    expect(last.uploads).toBe(2);
    expect(last.cumulativeUsers).toBe(3);
    expect(last.cumulativePictures).toBe(3);
    expect(stats.daily).toHaveLength(90);
    expect(stats.daily[89].day).toBe("2026-06-15");
    expect(stats.daily[89].lastLoginUsers).toEqual(["admin"]);
    expect(stats.heatmap[0][9]).toBe(1);
    expect(stats.heatmap.flat().reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("lists every account, without any secret", () => {
    expect(stats.users.list.map((u) => u.id)).toEqual([1, 2, 3, 4]);
    const dora = stats.users.list.find((u) => u.id === 4);
    expect(dora).toMatchObject({
      archived: true,
      favorites: 3,
      collections: 1,
    });
    const admin = stats.users.list.find((u) => u.id === 1);
    expect(admin).toMatchObject({
      favorites: 2,
      favoriteIds: [10, 11],
      collections: 1,
    });
    stats.users.list.forEach((row) => {
      expect(row).not.toHaveProperty("pwd");
      expect(row).not.toHaveProperty("access_code");
    });
    expect(JSON.stringify(stats)).not.toMatch(/"access_code"|"pwd"/);
  });

  it("splits users by language and recency", () => {
    expect(stats.users.language).toEqual([
      { key: "de", count: 1 },
      { key: "en", count: 1 },
      { key: "fr", count: 1 },
    ]);
    expect(stats.users.recency.find((r) => r.key === "today").count).toBe(1);
    expect(stats.users.recency.reduce((s, r) => s + r.count, 0)).toBe(2);
  });

  it("works on an empty database", () => {
    const empty = computeAdminStats({}, NOW);
    expect(empty.kpis.totalUsers).toBe(0);
    expect(empty.kpis.activationRate).toBe(0);
    expect(empty.timeline).toHaveLength(1);
    expect(empty.users.list).toEqual([]);
  });
});
