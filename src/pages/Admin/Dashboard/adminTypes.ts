// The shape of GET /admin/stats (see server/lib/adminStats.js)

export interface CountEntry<K = string> {
  key: K;
  count: number;
}

export interface MonthPoint {
  month: string;
  signups: number;
  verifiedSignups: number;
  uploads: number;
  collections: number;
  lastLogin: number;
  signupUsers: string[];
  lastLoginUsers: string[];
  cumulativeUsers: number;
  cumulativePictures: number;
}

export interface DayPoint {
  day: string;
  signups: number;
  uploads: number;
  lastLogin: number;
  lastLoginUsers: string[];
}

export interface AdminUserRow {
  id: number;
  username: string;
  firstname: string | null;
  lastname: string | null;
  email: string | null;
  avatar: string | null;
  language: string | null;
  verifiedEmail: boolean;
  archived: boolean;
  is_admin: boolean;
  has_access_code: boolean;
  createdAt: string | null;
  last_login: string | null;
  favorites: number;
  // Ids of their favorite pictures (existing ones only)
  favoriteIds: number[];
  collections: number;
  privateCollections: number;
  picturesInCollections: number;
}

export interface TopPicture {
  id: number;
  key: string | null;
  count: number;
}

export interface AdminKpis {
  totalUsers: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  verificationRate: number;
  archivedUsers: number;
  admins: number;
  accessCodeUsers: number;
  usersWithAvatar: number;
  dau: number;
  wau: number;
  mau: number;
  neverLoggedIn: number;
  newUsers30d: number;
  newUsersGrowth: number | null;
  usersWithFavorites: number;
  usersWithCollections: number;
  activationRate: number;
  medianAccountAgeDays: number;

  totalPictures: number;
  taggedPictures: number;
  missingTags: number;
  adultPictures: number;
  notAdultPictures: number;
  adultUnknown: number;
  withFingerprint: number;
  withSimilar: number;
  uploads30d: number;
  uploadsGrowth: number | null;
  avgTagsPerPicture: number;

  totalTags: number;
  usedTags: number;
  unusedTags: number;
  unlistedTags: number;

  totalCollections: number;
  privateCollections: number;
  sharedCollections: number;
  archivedCollections: number;
  avgPicturesPerCollection: number;
  picturesInCollections: number;

  totalFavorites: number;
  favoritedPictures: number;
  avgFavoritesPerUser: number;
}

export interface AdminStats {
  generatedAt: string;
  kpis: AdminKpis;
  timeline: MonthPoint[];
  daily: DayPoint[];
  // 7 rows (Monday first) of 24 hours (UTC)
  heatmap: number[][];
  users: {
    list: AdminUserRow[];
    recency: CountEntry[];
    language: CountEntry<string | null>[];
    funnel: CountEntry[];
    favoritesPerUser: CountEntry[];
  };
  pictures: {
    byType: CountEntry<string | null>[];
    tagsPerPicture: CountEntry[];
    mostFavorited: TopPicture[];
    mostCollected: TopPicture[];
  };
  tags: {
    top: CountEntry[];
    picturesPerTag: CountEntry[];
  };
  collections: {
    picturesPerCollection: CountEntry[];
  };
}
