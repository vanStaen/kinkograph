import { action, makeObservable, observable } from "mobx";

import { authStore } from "./authStore";
import { userStore } from "./userStore";
import {
  SETTINGS_SECTIONS,
  Setting,
  SettingValue,
  findSetting,
  isOpenToVisitors,
  validSettingValue,
} from "../pages/Settings/settingsDefinitions";

// The settings kept in this browser: `kg.setting.<key>` (JSON)
const BROWSER_PREFIX = "kg.setting.";

const readBrowserValue = (key: string): unknown => {
  try {
    const stored = localStorage.getItem(BROWSER_PREFIX + key);
    return stored === null ? undefined : JSON.parse(stored);
  } catch {
    return undefined;
  }
};

const writeBrowserValue = (key: string, value: SettingValue) => {
  try {
    localStorage.setItem(BROWSER_PREFIX + key, JSON.stringify(value));
  } catch {
    // Private mode or storage disabled: the choice lasts for this visit
  }
};

/**
 * The value of every setting of the settings page, wherever it is saved
 * (see settingsDefinitions.ts), and how to change it.
 */
export class SettingsStore {
  // The values saved in this browser, by key
  browserValues: Record<string, unknown> = {};

  constructor() {
    makeObservable(this, {
      browserValues: observable,
      setBrowserValue: action,
      loadBrowserValues: action,
    });
    this.loadBrowserValues();
  }

  /** Reads the settings kept in this browser */
  loadBrowserValues = () => {
    const values: Record<string, unknown> = {};
    SETTINGS_SECTIONS.forEach((section) =>
      section.settings.forEach((setting) => {
        if (setting.storage === "browser" || !section.needsAccount) {
          values[setting.key] = readBrowserValue(setting.key);
        }
      }),
    );
    this.browserValues = values;
  };

  /** Whether the settings are saved with an account (not a visitor/guest) */
  get hasAccount(): boolean {
    return (
      authStore.hasAccess && !authStore.isGuest && Boolean(userStore.username)
    );
  }

  private browserValue(key: string): unknown {
    return this.browserValues[key];
  }

  setBrowserValue = (key: string, value: unknown) => {
    this.browserValues[key] = value;
  };

  private savedValue(setting: Setting): unknown {
    switch (setting.storage) {
      case "browser":
        return this.browserValue(setting.key);
      case "emailSettings":
        return userStore.emailSettings?.[setting.key];
      case "profilSettings":
        if (this.hasAccount && setting.key in (userStore.profilSettings ?? {}))
          return userStore.profilSettings[setting.key];
        return isOpenToVisitors(setting.key)
          ? this.browserValue(setting.key)
          : undefined;
    }
  }

  /** The value of a setting: the saved one, or its default */
  value<T extends SettingValue = SettingValue>(key: string): T {
    const setting = findSetting(key);
    if (!setting) {
      throw new Error(`Unknown setting: ${key}`);
    }
    const saved = validSettingValue(setting, this.savedValue(setting));
    return (saved ?? setting.defaultValue) as T;
  }

  /**
   * Changes a setting, where it is saved. Rejects (and keeps the previous
   * value) when the server could not save it.
   */
  set = async (key: string, value: SettingValue): Promise<void> => {
    const setting = findSetting(key);
    if (!setting || validSettingValue(setting, value) === undefined) {
      throw new Error(`Invalid value for the setting ${key}`);
    }
    if (setting.storage === "browser") {
      this.setBrowserValue(key, value);
      writeBrowserValue(key, value);
      return;
    }
    if (setting.storage === "emailSettings") {
      await userStore.updateEmailSettings({ [key]: value });
      return;
    }
    // A setting open to visitors is also kept in this browser
    if (isOpenToVisitors(key)) {
      this.setBrowserValue(key, value);
      writeBrowserValue(key, value);
    }
    if (this.hasAccount) {
      await userStore.updateProfilSettings({ [key]: value });
    }
  };
}

export const settingsStore = new SettingsStore();
