// Aggregates the raw rows of the database into the statistics shown on the
// admin dashboard. Pure function (no database access), so it can be unit
// tested. Ported from the admin page of rewaer, adapted to Kinkograph.
//
// Archived accounts are not counted as users: they are left out, together
// with their collections and favorites, except in the "archived" count and
// in the list of accounts (so that they can be restored or deleted).

const DAY = 24 * 60 * 60 * 1000;

const toDate = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const time = (value) => toDate(value)?.getTime() ?? null;
const iso = (value) => toDate(value)?.toISOString() ?? null;

// "2024-03" (UTC)
export const monthKey = (date) => {
  const d = toDate(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// "2024-03-15" (UTC)
export const dayKey = (date) => toDate(date).toISOString().slice(0, 10);

// All the months from the month of `from` to the month of `to`, included
export const monthRange = (from, to) => {
  const months = [];
  const start = toDate(from);
  const end = toDate(to);
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  while (
    year < end.getUTCFullYear() ||
    (year === end.getUTCFullYear() && month <= end.getUTCMonth())
  ) {
    months.push(`${year}-${String(month + 1).padStart(2, "0")}`);
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return months;
};

/**
 * The tags of a picture. They are stored as a JSON array in a string column
 * ('["rope","latex"]'); anything else counts as no tag.
 */
export const parseTags = (value) => {
  if (Array.isArray(value)) return value.filter((t) => typeof t === "string");
  if (typeof value !== "string" || value.trim() === "") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((t) => typeof t === "string" && t))]
      : [];
  } catch {
    return [];
  }
};

const countBy = (rows, getKey) => {
  const counts = new Map();
  rows.forEach((row) => {
    [].concat(getKey(row)).forEach((key) => {
      const k = key === null || key === undefined || key === "" ? null : key;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    });
  });
  return counts;
};

// Map of key -> sorted user names
const namesBy = (users, getKey) => {
  const names = new Map();
  users.forEach((u) => {
    const key = getKey(u);
    if (!names.has(key)) names.set(key, []);
    names.get(key).push(u.username);
  });
  names.forEach((list) => list.sort((a, b) => a.localeCompare(b)));
  return names;
};

// [{ key, count }] sorted by count (desc), the null key last. Above `limit`
// entries, the rest is summed up in "__other__".
const toSortedList = (counts, limit) => {
  const list = [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => {
      if (a.key === null) return 1;
      if (b.key === null) return -1;
      return b.count - a.count || String(a.key).localeCompare(String(b.key));
    });
  if (!limit || list.length <= limit) return list;
  const others = list.slice(limit).reduce((sum, e) => sum + e.count, 0);
  return [...list.slice(0, limit), { key: "__other__", count: others }];
};

const ratio = (part, total) => (total > 0 ? part / total : 0);
const round = (value, digits = 2) =>
  Math.round(value * 10 ** digits) / 10 ** digits;

const median = (values) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const growth = (current, previous) =>
  previous > 0 ? round((current - previous) / previous, 4) : null;

const arrayOf = (value) => (Array.isArray(value) ? value : []);

const RECENCY_BUCKETS = [
  { key: "today", maxDays: 1 },
  { key: "week", maxDays: 7 },
  { key: "month", maxDays: 30 },
  { key: "quarter", maxDays: 90 },
  { key: "year", maxDays: 365 },
  { key: "older", maxDays: Infinity },
];

const bucketize = (values, buckets) =>
  buckets.map(({ key, min, max }) => ({
    key,
    count: values.filter((v) => v >= min && v <= max).length,
  }));

const PER_USER_BUCKETS = [
  { key: "0", min: 0, max: 0 },
  { key: "1–5", min: 1, max: 5 },
  { key: "6–20", min: 6, max: 20 },
  { key: "21–50", min: 21, max: 50 },
  { key: "51–100", min: 51, max: 100 },
  { key: "100+", min: 101, max: Infinity },
];

const TAGS_PER_PICTURE_BUCKETS = [
  { key: "0", min: 0, max: 0 },
  { key: "1", min: 1, max: 1 },
  { key: "2", min: 2, max: 2 },
  { key: "3", min: 3, max: 3 },
  { key: "4–5", min: 4, max: 5 },
  { key: "6–10", min: 6, max: 10 },
  { key: "10+", min: 11, max: Infinity },
];

const PICTURES_PER_TAG_BUCKETS = [
  { key: "0", min: 0, max: 0 },
  { key: "1", min: 1, max: 1 },
  { key: "2–5", min: 2, max: 5 },
  { key: "6–20", min: 6, max: 20 },
  { key: "21–50", min: 21, max: 50 },
  { key: "51–100", min: 51, max: 100 },
  { key: "100+", min: 101, max: Infinity },
];

// One row per account, with what they did. Never a password nor an access
// code: only whether the user logs in with a code (`has_access_code`).
const buildUserList = ({ users, collections, pictureIds }) => {
  const perUser = new Map(
    users.map((u) => [
      u.id,
      { collections: 0, privateCollections: 0, picturesInCollections: 0 },
    ]),
  );
  collections.forEach((c) => {
    const stats = perUser.get(c.userId);
    if (!stats) return;
    stats.collections += 1;
    if (c.private) stats.privateCollections += 1;
    stats.picturesInCollections += arrayOf(c.pictures).length;
  });
  return users
    .map((u) => {
      // Favorites of pictures that still exist
      const favoriteIds = arrayOf(u.favorites).filter((id) =>
        pictureIds.has(id),
      );
      return {
        id: u.id,
        username: u.username,
        firstname: u.firstname ?? null,
        lastname: u.lastname ?? null,
        email: u.email ?? null,
        avatar: u.avatar || null,
        language: u.language ?? null,
        verifiedEmail: Boolean(u.verifiedEmail),
        archived: Boolean(u.archived),
        is_admin: Boolean(u.is_admin),
        has_access_code: Boolean(u.has_access_code),
        createdAt: iso(u.createdAt),
        last_login: iso(u.last_login),
        favorites: favoriteIds.length,
        favoriteIds,
        ...perUser.get(u.id),
      };
    })
    .sort((a, b) => a.id - b.id);
};

// Leaves the archived accounts out, with their collections and favorites,
// and their id from the collections shared with them.
const withoutArchivedUsers = (data) => {
  const users = (data.users ?? []).filter((u) => !u.archived);
  const ids = new Set(users.map((u) => u.id));
  return {
    ...data,
    users,
    collections: (data.collections ?? [])
      .filter((c) => ids.has(c.userId))
      .map((c) => ({
        ...c,
        sharedWith: arrayOf(c.sharedWith).filter((id) => ids.has(id)),
      })),
  };
};

const computeStats = (
  { users = [], pictures = [], tags = [], collections = [] },
  now,
) => {
  const nowTime = time(now);
  const daysAgo = (value) => {
    const t = time(value);
    return t === null ? Infinity : (nowTime - t) / DAY;
  };
  const within = (value, days) => daysAgo(value) < days;
  const between = (value, from, to) =>
    daysAgo(value) >= from && daysAgo(value) < to;

  const pictureIds = new Set(pictures.map((p) => p.id));
  const userList = buildUserList({ users, collections, pictureIds });

  // ---------- Users ----------
  const totalUsers = users.length;
  const verifiedUsers = users.filter((u) => u.verifiedEmail).length;
  const dau = users.filter((u) => within(u.last_login, 1)).length;
  const wau = users.filter((u) => within(u.last_login, 7)).length;
  const mau = users.filter((u) => within(u.last_login, 30)).length;
  const neverLoggedIn = users.filter((u) => !toDate(u.last_login)).length;
  const newUsers30d = users.filter((u) => within(u.createdAt, 30)).length;
  const newUsersPrev30d = users.filter((u) =>
    between(u.createdAt, 30, 60),
  ).length;
  const usersWithFavorites = userList.filter((u) => u.favorites > 0).length;
  const usersWithCollections = userList.filter((u) => u.collections > 0).length;
  const activeUsers = userList.filter(
    (u) => u.favorites > 0 || u.collections > 0,
  ).length;

  // ---------- Pictures ----------
  const pictureTags = pictures.map((p) => parseTags(p.tags));
  const totalPictures = pictures.length;
  const missingTags = pictures.filter((p) => p.tags_missing !== false).length;
  const adultPictures = pictures.filter((p) => p.adult_content === true).length;
  const notAdultPictures = pictures.filter(
    (p) => p.adult_content === false,
  ).length;
  const uploads30d = pictures.filter((p) => within(p.createdAt, 30)).length;
  const uploadsPrev30d = pictures.filter((p) =>
    between(p.createdAt, 30, 60),
  ).length;

  // ---------- Tags ----------
  const tagUse = countBy(
    pictureTags.flatMap((list) => list),
    (t) => t,
  );
  const tagNames = new Set(tags.map((t) => t.tag).filter(Boolean));
  const unusedTags = [...tagNames].filter((t) => !tagUse.has(t)).length;
  // Tags used on pictures but missing from the list of tags
  const unlistedTags = [...tagUse.keys()].filter(
    (t) => t !== null && !tagNames.has(t),
  ).length;
  const picturesPerTag = [...tagNames].map((t) => tagUse.get(t) ?? 0);

  // ---------- Collections ----------
  const totalCollections = collections.length;
  const privateCollections = collections.filter((c) => c.private).length;
  const sharedCollections = collections.filter(
    (c) => arrayOf(c.sharedWith).length > 0,
  ).length;
  const picturesPerCollection = collections.map(
    (c) => arrayOf(c.pictures).length,
  );
  const collectedPictures = new Set(
    collections.flatMap((c) => arrayOf(c.pictures)),
  );

  // ---------- Favorites (of existing pictures only) ----------
  const favoriteLists = users.map((u) =>
    arrayOf(u.favorites).filter((id) => pictureIds.has(id)),
  );
  const favoriteCount = countBy(
    favoriteLists.flatMap((list) => [...new Set(list)]),
    (id) => id,
  );
  const totalFavorites = favoriteLists.reduce((s, l) => s + l.length, 0);
  const inCollections = countBy(
    collections.flatMap((c) => [...new Set(arrayOf(c.pictures))]),
    (id) => id,
  );
  const pictureByID = new Map(pictures.map((p) => [p.id, p]));
  const topPictures = (counts) =>
    toSortedList(counts)
      .filter((e) => e.key !== null && pictureByID.has(e.key))
      .slice(0, 10)
      .map(({ key, count }) => ({
        id: key,
        key: pictureByID.get(key).key ?? null,
        count,
      }));

  const kpis = {
    totalUsers,
    verifiedUsers,
    unverifiedUsers: totalUsers - verifiedUsers,
    verificationRate: round(ratio(verifiedUsers, totalUsers), 4),
    admins: users.filter((u) => u.is_admin).length,
    accessCodeUsers: users.filter((u) => u.has_access_code).length,
    usersWithAvatar: users.filter((u) => u.avatar).length,
    dau,
    wau,
    mau,
    neverLoggedIn,
    newUsers30d,
    newUsersGrowth: growth(newUsers30d, newUsersPrev30d),
    usersWithFavorites,
    usersWithCollections,
    activationRate: round(ratio(activeUsers, totalUsers), 4),
    medianAccountAgeDays: round(
      median(
        users
          .filter((u) => toDate(u.createdAt))
          .map((u) => daysAgo(u.createdAt)),
      ),
      0,
    ),

    totalPictures,
    taggedPictures: totalPictures - missingTags,
    missingTags,
    adultPictures,
    notAdultPictures,
    adultUnknown: totalPictures - adultPictures - notAdultPictures,
    withFingerprint: pictures.filter((p) => p.fingerprint).length,
    withSimilar: pictures.filter((p) => arrayOf(p.similar).length > 0).length,
    uploads30d,
    uploadsGrowth: growth(uploads30d, uploadsPrev30d),
    avgTagsPerPicture: round(
      ratio(
        pictureTags.reduce((s, l) => s + l.length, 0),
        totalPictures,
      ),
      1,
    ),

    totalTags: tagNames.size,
    usedTags: [...tagNames].length - unusedTags,
    unusedTags,
    unlistedTags,

    totalCollections,
    privateCollections,
    sharedCollections,
    archivedCollections: collections.filter((c) => c.archived).length,
    avgPicturesPerCollection: round(
      ratio(
        picturesPerCollection.reduce((s, n) => s + n, 0),
        totalCollections,
      ),
      1,
    ),
    picturesInCollections: [...collectedPictures].filter((id) =>
      pictureIds.has(id),
    ).length,

    totalFavorites,
    favoritedPictures: favoriteCount.size,
    avgFavoritesPerUser: round(ratio(totalFavorites, totalUsers), 1),
  };

  // ---------- Monthly timeline ----------
  const allDates = [
    ...users.map((u) => u.createdAt),
    ...pictures.map((p) => p.createdAt),
    ...collections.map((c) => c.createdAt),
  ]
    .map(time)
    .filter((t) => t !== null);
  const firstTime = allDates.length ? Math.min(...allDates) : nowTime;
  const months = monthRange(new Date(firstTime), now);

  const monthCounts = (rows, field = "createdAt") =>
    countBy(
      rows.filter((r) => toDate(r[field])),
      (r) => monthKey(r[field]),
    );
  const signupsByMonth = monthCounts(users);
  const verifiedByMonth = monthCounts(users.filter((u) => u.verifiedEmail));
  const uploadsByMonth = monthCounts(pictures);
  const collectionsByMonth = monthCounts(collections);
  const lastLoginByMonth = monthCounts(users, "last_login");
  const signupNamesByMonth = namesBy(
    users.filter((u) => toDate(u.createdAt)),
    (u) => monthKey(u.createdAt),
  );
  const lastLoginNamesByMonth = namesBy(
    users.filter((u) => toDate(u.last_login)),
    (u) => monthKey(u.last_login),
  );

  let cumulativeUsers = 0;
  let cumulativePictures = 0;
  const timeline = months.map((month) => {
    const signups = signupsByMonth.get(month) ?? 0;
    const uploads = uploadsByMonth.get(month) ?? 0;
    cumulativeUsers += signups;
    cumulativePictures += uploads;
    return {
      month,
      signups,
      verifiedSignups: verifiedByMonth.get(month) ?? 0,
      uploads,
      collections: collectionsByMonth.get(month) ?? 0,
      lastLogin: lastLoginByMonth.get(month) ?? 0,
      signupUsers: signupNamesByMonth.get(month) ?? [],
      lastLoginUsers: lastLoginNamesByMonth.get(month) ?? [],
      cumulativeUsers,
      cumulativePictures,
    };
  });

  // ---------- Daily (last 90 days) ----------
  const DAYS = 90;
  const dayKeys = [];
  for (let i = DAYS - 1; i >= 0; i -= 1) {
    dayKeys.push(dayKey(new Date(nowTime - i * DAY)));
  }
  const recent = (rows, field) =>
    rows.filter((r) => toDate(r[field]) && within(r[field], DAYS + 1));
  const dayCounts = (rows, field = "createdAt") =>
    countBy(recent(rows, field), (r) => dayKey(r[field]));
  const signupsByDay = dayCounts(users);
  const uploadsByDay = dayCounts(pictures);
  const lastLoginByDay = dayCounts(users, "last_login");
  const lastLoginNamesByDay = namesBy(recent(users, "last_login"), (u) =>
    dayKey(u.last_login),
  );
  const daily = dayKeys.map((day) => ({
    day,
    signups: signupsByDay.get(day) ?? 0,
    uploads: uploadsByDay.get(day) ?? 0,
    lastLogin: lastLoginByDay.get(day) ?? 0,
    lastLoginUsers: lastLoginNamesByDay.get(day) ?? [],
  }));

  // ---------- When are pictures uploaded (weekday x hour, UTC) ----------
  const heatmap = Array.from({ length: 7 }, () => Array(24).fill(0));
  pictures.forEach((p) => {
    const d = toDate(p.createdAt);
    if (!d) return;
    // Monday = 0 ... Sunday = 6
    heatmap[(d.getUTCDay() + 6) % 7][d.getUTCHours()] += 1;
  });

  const recency = RECENCY_BUCKETS.map((bucket, index) => {
    const min = index === 0 ? 0 : RECENCY_BUCKETS[index - 1].maxDays;
    return {
      key: bucket.key,
      count: users.filter((u) => {
        const d = daysAgo(u.last_login);
        return Number.isFinite(d) && d >= min && d < bucket.maxDays;
      }).length,
    };
  });

  return {
    generatedAt: toDate(now).toISOString(),
    kpis,
    timeline,
    daily,
    heatmap,
    users: {
      list: userList,
      recency,
      language: toSortedList(countBy(users, (u) => u.language)),
      funnel: [
        { key: "signedUp", count: totalUsers },
        { key: "verified", count: verifiedUsers },
        { key: "loggedIn", count: totalUsers - neverLoggedIn },
        { key: "favorited", count: usersWithFavorites },
        { key: "collected", count: usersWithCollections },
      ],
      favoritesPerUser: bucketize(
        userList.map((u) => u.favorites),
        PER_USER_BUCKETS,
      ),
    },
    pictures: {
      byType: toSortedList(
        countBy(pictures, (p) => p.original_type?.toLowerCase() ?? null),
      ),
      tagsPerPicture: bucketize(
        pictureTags.map((l) => l.length),
        TAGS_PER_PICTURE_BUCKETS,
      ),
      mostFavorited: topPictures(favoriteCount),
      mostCollected: topPictures(inCollections),
    },
    tags: {
      top: toSortedList(tagUse, 15).filter((e) => e.key !== null),
      picturesPerTag: bucketize(picturesPerTag, PICTURES_PER_TAG_BUCKETS),
    },
    collections: {
      picturesPerCollection: bucketize(
        picturesPerCollection,
        PICTURES_PER_TAG_BUCKETS,
      ),
    },
  };
};

/**
 * @param {{ users?: object[], pictures?: object[], tags?: object[],
 *   collections?: object[] }} data rows of the users (as serialized for
 *   admins), pictures, tags and collections tables
 * @param {Date} [now]
 */
export const computeAdminStats = (data, now = new Date()) => {
  const stats = computeStats(withoutArchivedUsers(data), now);
  const allUsers = data.users ?? [];
  const pictureIds = new Set((data.pictures ?? []).map((p) => p.id));
  const active = new Map(stats.users.list.map((row) => [row.id, row]));
  return {
    ...stats,
    kpis: {
      ...stats.kpis,
      archivedUsers: allUsers.filter((u) => u.archived).length,
    },
    users: {
      ...stats.users,
      // Every account. The rows of the archived ones are computed on all the
      // data, as they are not part of the statistics.
      list: buildUserList({
        users: allUsers,
        collections: data.collections ?? [],
        pictureIds,
      }).map((row) => (row.archived ? row : active.get(row.id))),
    },
  };
};
