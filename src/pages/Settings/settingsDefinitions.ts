/**
 * The settings of the settings page, by section. Each one says where it is
 * saved:
 * - `profilSettings`: the JSON settings of the user (like the theme). In a
 *   section open to visitors, a visitor's choice stays in this browser.
 * - `emailSettings`: the emails the user wants
 * - `browser`: this browser only (localStorage), also for visitors
 * The values each one accepts, and the defaults, match the server
 * (server/lib/userSettings.js).
 *
 * The language and the account actions have their own controls (see
 * AccountSection). Labels and help texts are i18n keys under
 * `settings.<section>.<setting>`.
 */

export type SettingStorage = "profilSettings" | "emailSettings" | "browser";

interface BaseSetting {
  key: string;
  storage: SettingStorage;
  /** Shows the help text `settings.<section>.<key>Help` under the row */
  help?: boolean;
}

export interface SwitchSetting extends BaseSetting {
  type: "switch";
  defaultValue: boolean;
}

export interface ChoiceSetting extends BaseSetting {
  /** `segmented` for 2-3 short options, `select` for more */
  type: "segmented" | "select";
  /** i18n keys `settings.<section>.<key>_<option>` */
  options: string[];
  defaultValue: string;
}

export interface TagsSetting extends BaseSetting {
  type: "tags";
  defaultValue: string[];
}

export type Setting = SwitchSetting | ChoiceSetting | TagsSetting;

export type SettingValue = boolean | string | string[];

export interface SettingsSectionDefinition {
  key: string;
  /** Only makes sense with an account (not for visitors and guests) */
  needsAccount: boolean;
  settings: Setting[];
}

export const SETTINGS_SECTIONS: SettingsSectionDefinition[] = [
  {
    key: "gallery",
    needsAccount: false,
    settings: [
      {
        key: "density",
        type: "segmented",
        options: ["compact", "comfortable", "large"],
        defaultValue: "comfortable",
        storage: "profilSettings",
      },
    ],
  },
  {
    key: "content",
    needsAccount: true,
    settings: [
      {
        key: "adult",
        type: "segmented",
        options: ["show", "blur", "hide"],
        defaultValue: "show",
        storage: "profilSettings",
        help: true,
      },
      {
        key: "mutedTags",
        type: "tags",
        defaultValue: [],
        storage: "profilSettings",
        help: true,
      },
    ],
  },
  {
    key: "discretion",
    needsAccount: false,
    settings: [
      {
        key: "blurUntilHover",
        type: "switch",
        defaultValue: false,
        storage: "browser",
        help: true,
      },
      {
        key: "panicKey",
        type: "switch",
        defaultValue: false,
        storage: "browser",
        help: true,
      },
      {
        key: "autoLock",
        type: "select",
        options: ["never", "5min", "15min", "1h"],
        defaultValue: "never",
        storage: "browser",
        help: true,
      },
    ],
  },
  {
    key: "privacy",
    needsAccount: true,
    settings: [
      {
        key: "profileVisibility",
        type: "segmented",
        options: ["everyone", "members", "friends"],
        defaultValue: "everyone",
        storage: "profilSettings",
        help: true,
      },
      {
        key: "activityVisibility",
        type: "segmented",
        options: ["everyone", "friends", "nobody"],
        defaultValue: "everyone",
        storage: "profilSettings",
      },
      {
        key: "activityFriendships",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
      },
      {
        key: "activityUploads",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
      },
      {
        key: "activityFavorites",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
        help: true,
      },
      {
        key: "showFollowing",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
      },
      {
        key: "friendRequests",
        type: "segmented",
        options: ["everyone", "following", "nobody"],
        defaultValue: "everyone",
        storage: "profilSettings",
        help: true,
      },
    ],
  },
  {
    key: "notifications",
    needsAccount: true,
    settings: [
      {
        key: "friendRequest",
        type: "switch",
        defaultValue: true,
        storage: "emailSettings",
      },
      {
        key: "newFollower",
        type: "switch",
        defaultValue: false,
        storage: "emailSettings",
      },
      {
        key: "moderation",
        type: "switch",
        defaultValue: true,
        storage: "emailSettings",
        help: true,
      },
      {
        key: "followingUploads",
        type: "switch",
        defaultValue: false,
        storage: "emailSettings",
      },
      {
        key: "digest",
        type: "select",
        options: ["never", "weekly", "monthly", "quarterly"],
        defaultValue: "quarterly",
        storage: "emailSettings",
        help: true,
      },
    ],
  },
  {
    key: "uploads",
    needsAccount: true,
    settings: [
      {
        key: "defaultAdult",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
        help: true,
      },
      {
        key: "stripMetadata",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
        help: true,
      },
      {
        key: "credit",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
        help: true,
      },
    ],
  },
];

/** A setting by its key */
export const findSetting = (key: string): Setting | undefined => {
  for (const section of SETTINGS_SECTIONS) {
    const setting = section.settings.find((s) => s.key === key);
    if (setting) return setting;
  }
  return undefined;
};

const sectionOf = (key: string) =>
  SETTINGS_SECTIONS.find((section) =>
    section.settings.some((setting) => setting.key === key),
  );

/** Whether a visitor's choice of this setting stays in the browser */
export const isOpenToVisitors = (key: string) =>
  sectionOf(key)?.needsAccount === false;

/** The value if the setting accepts it, otherwise undefined */
export const validSettingValue = (
  setting: Setting,
  value: unknown,
): SettingValue | undefined => {
  switch (setting.type) {
    case "switch":
      return typeof value === "boolean" ? value : undefined;
    case "segmented":
    case "select":
      return setting.options.includes(value as string)
        ? (value as string)
        : undefined;
    case "tags":
      return Array.isArray(value) &&
        value.every((tag) => typeof tag === "string")
        ? value
        : undefined;
  }
};
