// The settings a user changes on the settings page, their defaults and the
// values each one accepts. Two JSON columns of the users table hold them:
// `profilSettings` (display, content, privacy, uploads) and `emailSettings`
// (which emails the user wants). The settings saved in the browser only
// (discretion) never reach the server.
//
// A setting never saved has its default value: read them with
// readProfilSettings / readEmailSettings. What a user saves is checked with
// sanitizeProfilSettings / sanitizeEmailSettings: unknown keys and invalid
// values are dropped, never stored.

const bool = (defaultValue) => ({ type: "boolean", defaultValue });
const choice = (options, defaultValue) => ({
  type: "choice",
  options,
  defaultValue,
});

export const MAX_MUTED_TAGS = 100;

// The gallery: pictures per page (strings, like every choice), their order,
// and whether a picture needs all the tags of the search or any of them
export const PAGE_SIZES = ["12", "24", "48", "96"];
export const GALLERY_SORTS = ["newest", "oldest", "random"];
export const TAG_MATCHES = ["all", "any"];

// The kinds of notifications shown in the app, each with its setting
// (`notify` + the kind: notifyFriendRequest...)
export const IN_APP_NOTIFICATIONS = [
  "friendRequest",
  "newFollower",
  "moderation",
  "followingUploads",
  "favorited",
  "contactReply",
  "collectionInvite",
];
export const inAppSettingOf = (kind) =>
  `notify${kind[0].toUpperCase()}${kind.slice(1)}`;
const MAX_TAG_LENGTH = 100;

export const PROFIL_SETTINGS = {
  // No default: the browser keeps its own until the user picks one
  theme: choice(["light", "dark", "system"], undefined),
  density: choice(["compact", "comfortable", "large"], "comfortable"),
  pageSize: choice(PAGE_SIZES, "24"),
  sort: choice(GALLERY_SORTS, "newest"),
  galleryMode: choice(["scroll", "pages"], "scroll"),
  tagMatch: choice(TAG_MATCHES, "all"),
  adult: choice(["show", "blur", "hide"], "show"),
  mutedTags: { type: "tags", defaultValue: [] },
  hideBlockedPictures: bool(true),
  profileVisibility: choice(["everyone", "members", "friends"], "everyone"),
  activityVisibility: choice(["everyone", "friends", "nobody"], "everyone"),
  activityFriendships: bool(true),
  activityUploads: bool(true),
  activityFavorites: bool(true),
  showFollowing: bool(true),
  friendRequests: choice(["everyone", "following", "nobody"], "everyone"),
  lastOnlineVisibility: choice(["everyone", "friends", "nobody"], "friends"),
  favoritesVisibility: choice(["everyone", "friends", "nobody"], "nobody"),
  collectionsVisibility: choice(["everyone", "friends", "nobody"], "nobody"),
  listed: bool(true),
  defaultAdult: bool(true),
  stripMetadata: bool(true),
  credit: bool(true),
  warnDuplicates: bool(true),
  // The notifications shown in the app (the bell), by kind
  ...Object.fromEntries(
    IN_APP_NOTIFICATIONS.map((kind) => [inAppSettingOf(kind), bool(true)]),
  ),
};

export const EMAIL_SETTINGS = {
  friendRequest: bool(true),
  newFollower: bool(false),
  moderation: bool(true),
  followingUploads: bool(false),
  favorited: choice(["never", "instant", "daily"], "never"),
  contactReply: bool(true),
  collectionInvite: bool(true),
  digest: choice(["never", "weekly", "monthly", "quarterly"], "quarterly"),
};

// How long between two summaries of new pictures, in days
export const DIGEST_PERIOD_DAYS = { weekly: 7, monthly: 30, quarterly: 91 };

export const LANGUAGES = ["en", "de", "fr"];

/** The JSON of a settings column as an object ({} when unreadable) */
export const parseSettings = (value) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
};

const cleanTags = (value) => {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set();
  const tags = [];
  value.forEach((tag) => {
    if (typeof tag !== "string") return;
    const trimmed = tag.trim().slice(0, MAX_TAG_LENGTH);
    const lower = trimmed.toLowerCase();
    if (trimmed && !seen.has(lower)) {
      seen.add(lower);
      tags.push(trimmed);
    }
  });
  return tags.slice(0, MAX_MUTED_TAGS);
};

/** The value if the setting accepts it, otherwise undefined */
const validValue = (definition, value) => {
  switch (definition.type) {
    case "boolean":
      return typeof value === "boolean" ? value : undefined;
    case "choice":
      return definition.options.includes(value) ? value : undefined;
    case "tags":
      return cleanTags(value);
    default:
      return undefined;
  }
};

const sanitize = (definitions, input) => {
  const settings = parseSettings(input);
  const clean = {};
  Object.entries(definitions).forEach(([key, definition]) => {
    if (!(key in settings)) return;
    const value = validValue(definition, settings[key]);
    if (value !== undefined) clean[key] = value;
  });
  return clean;
};

const withDefaults = (definitions, saved) => {
  const values = sanitize(definitions, saved);
  Object.entries(definitions).forEach(([key, definition]) => {
    if (!(key in values) && definition.defaultValue !== undefined) {
      values[key] = Array.isArray(definition.defaultValue)
        ? [...definition.defaultValue]
        : definition.defaultValue;
    }
  });
  return values;
};

/** Only the known settings with a valid value: what may be saved */
export const sanitizeProfilSettings = (input) =>
  sanitize(PROFIL_SETTINGS, input);

export const sanitizeEmailSettings = (input) => sanitize(EMAIL_SETTINGS, input);

/** Every profile setting of a user, the default for the ones not saved */
export const readProfilSettings = (saved) =>
  withDefaults(PROFIL_SETTINGS, saved);

/** Every email setting of a user, the default for the ones not saved */
export const readEmailSettings = (saved) => withDefaults(EMAIL_SETTINGS, saved);

/**
 * What the gallery leaves out for a user: the 18+ pictures when they chose
 * to hide them, the pictures with one of their muted tags, and the pictures
 * of the users they blocked (`blockedUserIds`, when they chose to hide them).
 */
export const contentFilterOf = (profilSettings, blockedUserIds = []) => {
  const settings = readProfilSettings(profilSettings);
  return {
    hideAdult: settings.adult === "hide",
    mutedTags: settings.mutedTags,
    hiddenUserIds: settings.hideBlockedPictures ? [...blockedUserIds] : [],
  };
};

const pictureTags = (picture) => {
  const tags = picture?.tags;
  if (Array.isArray(tags)) return tags;
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** Whether a picture passes the content filter of a user */
export const passesContentFilter = (picture, filter) => {
  if (!filter) return true;
  if (filter.hideAdult && picture?.adult_content) return false;
  if (
    filter.hiddenUserIds?.length &&
    picture?.userId !== null &&
    picture?.userId !== undefined &&
    filter.hiddenUserIds.some((id) => String(id) === String(picture.userId))
  ) {
    return false;
  }
  if (filter.mutedTags?.length) {
    const muted = new Set(filter.mutedTags.map((tag) => tag.toLowerCase()));
    return !pictureTags(picture).some(
      (tag) => typeof tag === "string" && muted.has(tag.toLowerCase()),
    );
  }
  return true;
};
