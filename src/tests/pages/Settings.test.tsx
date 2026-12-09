import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("../../store/userStore", () => ({
  userStore: {
    username: null,
    updateProfilSettings: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("../../store/authStore", () => ({
  authStore: { hasAccess: false, isGuest: false },
}));

import { Settings } from "../../pages/Settings/Settings";
import { themeStore } from "../../store/themeStore";
import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { PLACEHOLDER_SECTIONS } from "../../pages/Settings/placeholderSettings";
import en from "../../lib/languages/en/translation.json";
import de from "../../lib/languages/de/translation.json";
import fr from "../../lib/languages/fr/translation.json";

const renderSettings = () =>
  render(
    <MemoryRouter>
      <Settings />
    </MemoryRouter>,
  );

describe("Settings Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
    Object.assign(authStore, { hasAccess: true, isGuest: false });
    Object.assign(userStore, { username: "clem" });
    renderSettings();
    fireEvent.click(screen.getByText("settings.themeSystem"));
    expect(themeStore.themeMode).toBe("system");
    await waitFor(() =>
      expect(userStore.updateProfilSettings).toHaveBeenCalledWith({
        theme: "system",
      }),
    );
  });

  it("shows the settings that don't work yet as disabled placeholders", () => {
    Object.assign(authStore, { hasAccess: false, isGuest: false });
    renderSettings();
    PLACEHOLDER_SECTIONS.forEach((section) => {
      expect(
        screen.getByRole("heading", {
          name: `settings.${section.key}.title`,
        }),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText("settings.soon")).toHaveLength(
      PLACEHOLDER_SECTIONS.length,
    );
    expect(
      screen.getAllByRole("switch").every((el) => el.hasAttribute("disabled")),
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "settings.account.deleteAccount" }),
    ).toBeDisabled();
    // The sections that need an account say so to visitors
    expect(screen.getAllByText("settings.needsAccount").length).toBe(
      PLACEHOLDER_SECTIONS.filter((section) => section.needsAccount).length,
    );
  });

  it("does not say that an account is needed to a logged in user", () => {
    Object.assign(authStore, { hasAccess: true, isGuest: false });
    renderSettings();
    expect(screen.queryByText("settings.needsAccount")).toBeNull();
  });

  it.each([
    ["en", en],
    ["de", de],
    ["fr", fr],
  ])("has every placeholder text in %s", (_lang, translation) => {
    const settings = translation.settings as Record<string, unknown>;
    const keys = ["soon", "needsAccount", "notificationsLegal"];
    PLACEHOLDER_SECTIONS.forEach((section) => {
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
