import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("../../store/userStore", () => ({
  userStore: {
    username: null,
    language: "en",
    profilSettings: {},
    emailSettings: {},
    updateProfilSettings: jest.fn().mockResolvedValue(undefined),
    updateEmailSettings: jest.fn().mockResolvedValue(undefined),
    updateLanguage: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("../../store/authStore", () => ({
  authStore: { hasAccess: false, isGuest: false },
}));

jest.mock("../../store/calls/getTags", () => ({
  getTags: jest.fn().mockResolvedValue([{ tag: "Rope" }, { tag: "Wax" }]),
}));

import { Settings } from "../../pages/Settings/Settings";
import { themeStore } from "../../store/themeStore";
import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { settingsStore } from "../../store/settingsStore";
import { SETTINGS_SECTIONS } from "../../pages/Settings/settingsDefinitions";
import en from "../../lib/languages/en/translation.json";
import de from "../../lib/languages/de/translation.json";
import fr from "../../lib/languages/fr/translation.json";

const renderSettings = () =>
  render(
    <MemoryRouter>
      <Settings />
    </MemoryRouter>,
  );

const logIn = () => {
  Object.assign(authStore, { hasAccess: true, isGuest: false });
  Object.assign(userStore, { username: "clem" });
};

describe("Settings Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    settingsStore.loadBrowserValues();
    Object.assign(authStore, { hasAccess: false, isGuest: false });
    Object.assign(userStore, {
      username: null,
      profilSettings: {},
      emailSettings: {},
    });
    themeStore.setThemeMode("dark");
  });

  it("offers a light, dark and system theme", () => {
    renderSettings();
    expect(screen.getByText("settings.themeLight")).toBeInTheDocument();
    expect(screen.getByText("settings.themeDark")).toBeInTheDocument();
    expect(screen.getByText("settings.themeSystem")).toBeInTheDocument();
  });

  it("keeps the theme of a visitor in this browser only", () => {
    renderSettings();
    fireEvent.click(screen.getByText("settings.themeLight"));
    expect(themeStore.themeMode).toBe("light");
    expect(localStorage.getItem("themeMode")).toBe("light");
    expect(userStore.updateProfilSettings).not.toHaveBeenCalled();
  });

  it("saves the theme in the settings of a logged in user", async () => {
    logIn();
    renderSettings();
    fireEvent.click(screen.getByText("settings.themeSystem"));
    expect(themeStore.themeMode).toBe("system");
    await waitFor(() =>
      expect(userStore.updateProfilSettings).toHaveBeenCalledWith({
        theme: "system",
      }),
    );
  });

  it("has no legal text and nothing 'soon' anymore", () => {
    renderSettings();
    expect(screen.queryByText("settings.soon")).toBeNull();
    expect(screen.queryByText("settings.notificationsLegal")).toBeNull();
    expect(screen.queryByText(/Consent to Receive Notifications/)).toBeNull();
  });

  it("shows every section; a visitor can only use the browser ones", () => {
    renderSettings();
    SETTINGS_SECTIONS.forEach((section) => {
      expect(
        screen.getByRole("heading", { name: `settings.${section.key}.title` }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "settings.account.title" }),
    ).toBeInTheDocument();
    // The sections that need an account (and the account and the danger
    // zone) say so
    expect(screen.getAllByText("settings.needsAccount")).toHaveLength(
      SETTINGS_SECTIONS.filter((section) => section.needsAccount).length + 2,
    );
    expect(
      screen.getByRole("button", { name: /settings.danger.archiveAccount/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("switch", { name: "settings.notifications.moderation" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("switch", {
        name: "settings.gallery.blurUntilHover",
      }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "settings.account.changePassword" }),
    ).toBeDisabled();
  });

  it("keeps the blur of all pictures in this browser", () => {
    renderSettings();
    fireEvent.click(
      screen.getByRole("switch", {
        name: "settings.gallery.blurUntilHover",
      }),
    );
    expect(settingsStore.value("blurUntilHover")).toBe(true);
    expect(localStorage.getItem("kg.setting.blurUntilHover")).toBe("true");
    expect(userStore.updateProfilSettings).not.toHaveBeenCalled();
  });

  it("keeps the thumbnail size of a visitor in this browser", () => {
    renderSettings();
    fireEvent.click(screen.getByText("settings.gallery.density_large"));
    expect(settingsStore.value("density")).toBe("large");
    expect(userStore.updateProfilSettings).not.toHaveBeenCalled();
  });

  it("saves the settings of a logged in user with their account", async () => {
    logIn();
    renderSettings();
    expect(screen.queryByText("settings.needsAccount")).toBeNull();
    fireEvent.click(
      screen.getByRole("switch", { name: "settings.uploads.credit" }),
    );
    await waitFor(() =>
      expect(userStore.updateProfilSettings).toHaveBeenCalledWith({
        credit: false,
      }),
    );
    fireEvent.click(
      screen.getByRole("switch", {
        name: "settings.notifications.newFollower",
      }),
    );
    await waitFor(() =>
      expect(userStore.updateEmailSettings).toHaveBeenCalledWith({
        newFollower: true,
      }),
    );
  });

  it("shows the saved value of a setting, its default otherwise", () => {
    logIn();
    Object.assign(userStore, {
      profilSettings: { stripMetadata: false },
      emailSettings: { followingUploads: true },
    });
    renderSettings();
    expect(
      screen.getByRole("switch", { name: "settings.uploads.stripMetadata" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("switch", { name: "settings.uploads.credit" }),
    ).toBeChecked();
    expect(
      screen.getByRole("switch", {
        name: "settings.notifications.followingUploads",
      }),
    ).toBeChecked();
  });

  it.each([
    ["en", en],
    ["de", de],
    ["fr", fr],
  ])("has every settings text in %s", (_lang, translation) => {
    const settings = translation.settings as Record<string, unknown>;
    const keys = [
      "needsAccount",
      "saveFailed",
      "account.title",
      "account.intro",
      "account.language",
      "account.languageHelp",
      "account.editProfile",
      "account.changePassword",
      "account.exportData",
      "account.exportDataHelp",
    ];
    ["en", "de", "fr"].forEach((code) => keys.push(`account.language_${code}`));
    SETTINGS_SECTIONS.forEach((section) => {
      keys.push(`${section.key}.title`, `${section.key}.intro`);
      section.settings.forEach((setting) => {
        keys.push(`${section.key}.${setting.key}`);
        if (setting.help) keys.push(`${section.key}.${setting.key}Help`);
        if (setting.type === "tags") {
          keys.push(`${section.key}.${setting.key}Placeholder`);
        }
        if (setting.type === "segmented" || setting.type === "select") {
          setting.options.forEach((option) =>
            keys.push(`${section.key}.${setting.key}_${option}`),
          );
        }
      });
    });
    const missing = keys.filter((key) => {
      const value = key
        .split(".")
        .reduce<unknown>(
          (node, part) => (node as Record<string, unknown>)?.[part],
          settings,
        );
      return typeof value !== "string" || value === "";
    });
    expect(missing).toEqual([]);
  });
});

describe("Settings Page header", () => {
  beforeEach(() => {
    Object.assign(authStore, { hasAccess: false, isGuest: false });
  });

  it("lights the settings in the switcher of a logged in user", () => {
    Object.assign(authStore, { hasAccess: true, isGuest: false });
    renderSettings();
    const nav = screen.getByRole("navigation", {
      name: "personal.navigation",
    });
    expect(nav).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "personal.settings" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: "personal.profile" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("shows no switcher to visitors", () => {
    renderSettings();
    expect(
      screen.queryByRole("navigation", { name: "personal.navigation" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("personal.close")).toBeInTheDocument();
  });
});
