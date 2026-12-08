import { action, computed, makeObservable, observable } from "mobx";

export type ThemeMode = "light" | "dark" | "system";

export const THEME_MODES: ThemeMode[] = ["light", "dark", "system"];

// Kinkograph is a photo gallery and has always been black: dark is the
// theme of anyone who did not choose one.
export const DEFAULT_THEME_MODE: ThemeMode = "dark";

const STORAGE_KEY = "themeMode";
const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

export const isThemeMode = (value: unknown): value is ThemeMode =>
  THEME_MODES.includes(value as ThemeMode);

/** The theme saved in this browser (by a visitor, or the last user) */
const readStoredThemeMode = (): ThemeMode => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isThemeMode(stored) ? stored : DEFAULT_THEME_MODE;
  } catch {
    return DEFAULT_THEME_MODE;
  }
};

const getDarkSchemeMediaQuery = (): MediaQueryList | null =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(DARK_SCHEME_QUERY)
    : null;

export class ThemeStore {
  themeMode: ThemeMode = readStoredThemeMode();
  // Whether the computer (or phone) of the user is set to dark mode
  systemPrefersDark = !!getDarkSchemeMediaQuery()?.matches;

  constructor() {
    makeObservable(this, {
      themeMode: observable,
      setThemeMode: action,
      systemPrefersDark: observable,
      setSystemPrefersDark: action,
      isDark: computed,
    });

    // Follow the system when it switches between light and dark
    const mediaQuery = getDarkSchemeMediaQuery();
    const onSystemSchemeChange = (event: MediaQueryListEvent) =>
      this.setSystemPrefersDark(event.matches);
    if (mediaQuery?.addEventListener) {
      mediaQuery.addEventListener("change", onSystemSchemeChange);
    } else if (mediaQuery?.addListener) {
      mediaQuery.addListener(onSystemSchemeChange);
    }
  }

  /** Whether the app is shown in dark, given the theme chosen */
  get isDark(): boolean {
    if (this.themeMode === "system") {
      return this.systemPrefersDark;
    }
    return this.themeMode === "dark";
  }

  /**
   * Applies a theme and remembers it in this browser, so the next visit
   * starts with it (before the settings of the user are loaded).
   */
  setThemeMode = (themeMode: unknown): void => {
    if (!isThemeMode(themeMode)) {
      return;
    }
    this.themeMode = themeMode;
    try {
      localStorage.setItem(STORAGE_KEY, themeMode);
    } catch {
      // Private mode or storage disabled: the theme lasts for this visit
    }
  };

  setSystemPrefersDark = (systemPrefersDark: boolean): void => {
    this.systemPrefersDark = systemPrefersDark;
  };
}

export const themeStore = new ThemeStore();
