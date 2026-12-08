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
});
