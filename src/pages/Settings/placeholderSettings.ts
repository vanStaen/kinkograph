/**
 * Settings that are shown on the settings page but not working yet.
 *
 * They are placeholders: the controls are disabled and show their default
 * value. Each one is described here so that the page can render it, and so
 * that the future implementation knows where it would be saved:
 * - `profilSettings`: the JSON settings of the user (like the theme)
 * - `emailSettings`: the email settings column of the user
 * - `user`: a column or an action on the user itself
 * - `browser`: this browser only (localStorage), also for visitors
 *
 * Labels and help texts are i18n keys under `settings.<section>.<setting>`.
 */

export type SettingStorage =
  "profilSettings" | "emailSettings" | "user" | "browser";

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
}

export interface ActionSetting extends BaseSetting {
  type: "action";
  danger?: boolean;
}

export type PlaceholderSetting =
  SwitchSetting | ChoiceSetting | TagsSetting | ActionSetting;

export interface PlaceholderSection {
  key: string;
  /** Only makes sense with an account (not for visitors and guests) */
  needsAccount: boolean;
  settings: PlaceholderSetting[];
}

export const PLACEHOLDER_SECTIONS: PlaceholderSection[] = [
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
      {
        key: "startOn",
        type: "select",
        options: ["all", "newSinceLastVisit", "favorites"],
        defaultValue: "all",
        storage: "profilSettings",
        help: true,
      },
      {
        key: "highlightNew",
        type: "switch",
        defaultValue: true,
        storage: "profilSettings",
        help: true,
      },
      {
        key: "slideshow",
        type: "select",
        options: ["off", "3s", "5s", "10s"],
        defaultValue: "off",
        storage: "profilSettings",
        help: true,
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
        key: "neutralTab",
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
  {
    key: "account",
    needsAccount: true,
    settings: [
      {
        key: "language",
        type: "select",
        options: ["en", "de", "fr"],
        defaultValue: "en",
        storage: "user",
        help: true,
      },
      { key: "editProfile", type: "action", storage: "user" },
      { key: "changePassword", type: "action", storage: "user" },
      { key: "exportData", type: "action", storage: "user", help: true },
      {
        key: "deleteAccount",
        type: "action",
        storage: "user",
        danger: true,
        help: true,
      },
    ],
  },
];
