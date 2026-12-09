// Statistics for the admin dashboard tests (and screenshots), computed by
// the real aggregation of the server from a few made-up rows.
import { computeAdminStats } from "../../../server/lib/adminStats.js";
import type { AdminStats } from "../../pages/Admin/Dashboard/adminTypes";

export const FIXTURE_NOW = new Date("2026-06-15T12:00:00Z");

const daysAgo = (days: number) =>
  new Date(FIXTURE_NOW.getTime() - days * 86400000).toISOString();

const user = (id: number, username: string, overrides = {}) => ({
  id,
  username,
  firstname: username[0].toUpperCase() + username.slice(1),
  lastname: "Doe",
  email: `${username}@example.com`,
  avatar: null,
  language: "en",
  verifiedEmail: true,
  archived: false,
  is_admin: false,
  has_access_code: false,
  favorites: [],
  last_login: daysAgo(3),
  createdAt: daysAgo(200),
  ...overrides,
});

export const fixtureRows = () => ({
  users: [
    user(1, "admin", { is_admin: true, last_login: daysAgo(0.1) }),
    user(2, "bea", { favorites: [1, 2], language: "de" }),
    user(3, "carl", { verifiedEmail: false, last_login: null }),
    user(4, "dora", { archived: true, favorites: [1] }),
    user(5, "emil", { has_access_code: true, createdAt: daysAgo(5) }),
  ],
  pictures: [1, 2, 3, 4].map((id) => ({
    id,
    key: `key${id}`,
    tags: id === 4 ? null : '["rope","latex"]',
    tags_missing: id === 4,
    adult_content: id % 2 === 0,
    original_type: "jpeg",
    fingerprint: true,
    similar: [],
    createdAt: daysAgo(id * 20),
  })),
  tags: [
    { id: 1, tag: "rope" },
    { id: 2, tag: "latex" },
  ],
  collections: [
    {
      id: 1,
      userId: 2,
      pictures: [1, 3],
      sharedWith: [],
      private: true,
      archived: false,
      createdAt: daysAgo(10),
    },
    {
      id: 2,
      userId: 4,
      pictures: [2],
      sharedWith: [],
      private: false,
      archived: false,
      createdAt: daysAgo(10),
    },
  ],
});

export const buildAdminStats = (rows = fixtureRows()): AdminStats =>
  computeAdminStats(rows, FIXTURE_NOW);
