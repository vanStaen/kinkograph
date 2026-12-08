type Listener = (event: { matches: boolean }) => void;

/** Loads a fresh themeStore, with the system in dark mode or not */
const loadThemeStore = (systemDark = false) => {
  const listeners: Listener[] = [];
  window.matchMedia = jest.fn().mockImplementation(() => ({
    matches: systemDark,
    addEventListener: (_: string, listener: Listener) =>
      listeners.push(listener),
  })) as unknown as typeof window.matchMedia;
  let module: typeof import("../../store/themeStore");
  jest.isolateModules(() => {
    // A fresh store, reading localStorage and the system again
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require("../../store/themeStore");
  });
  const setSystemDark = (matches: boolean) =>
    listeners.forEach((listener) => listener({ matches }));
  return { ...module!, setSystemDark };
};

describe("themeStore", () => {
  beforeEach(() => localStorage.clear());

  it("is dark by default: the gallery has always been black", () => {
    const { themeStore } = loadThemeStore(false);
    expect(themeStore.themeMode).toBe("dark");
    expect(themeStore.isDark).toBe(true);
  });

  it("starts with the theme saved in this browser", () => {
    localStorage.setItem("themeMode", "light");
    const { themeStore } = loadThemeStore();
    expect(themeStore.themeMode).toBe("light");
    expect(themeStore.isDark).toBe(false);
  });

  it("ignores an unknown saved value", () => {
    localStorage.setItem("themeMode", "purple");
    const { themeStore } = loadThemeStore();
    expect(themeStore.themeMode).toBe("dark");
  });

  it("saves the chosen theme and ignores unknown ones", () => {
    const { themeStore } = loadThemeStore();
    themeStore.setThemeMode("light");
    expect(localStorage.getItem("themeMode")).toBe("light");
    themeStore.setThemeMode("purple");
    themeStore.setThemeMode(undefined);
    expect(themeStore.themeMode).toBe("light");
  });

  it("follows the system, live, when set to system", () => {
    const { themeStore, setSystemDark } = loadThemeStore(true);
    themeStore.setThemeMode("system");
    expect(themeStore.isDark).toBe(true);
    setSystemDark(false);
    expect(themeStore.isDark).toBe(false);
    setSystemDark(true);
    expect(themeStore.isDark).toBe(true);
  });

  it("does not follow the system when a theme is chosen", () => {
    const { themeStore, setSystemDark } = loadThemeStore(false);
    themeStore.setThemeMode("dark");
    setSystemDark(false);
    expect(themeStore.isDark).toBe(true);
  });
});
