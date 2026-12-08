jest.mock("../../store/calls/getUserInfo", () => ({
  getUserInfo: jest.fn(),
}));
jest.mock("../../store/calls/patchUser", () => ({
  patchUser: jest.fn().mockResolvedValue({}),
}));
jest.mock("../../store/collectionStore", () => ({
  collectionStore: { fetchCollections: jest.fn() },
}));

import { userStore } from "../../store/userStore";
import { themeStore } from "../../store/themeStore";
import { getUserInfo } from "../../store/calls/getUserInfo";
import { patchUser } from "../../store/calls/patchUser";

describe("userStore settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    themeStore.setThemeMode("dark");
    userStore.setProfilSettings({});
  });

  it("applies the theme saved in the settings of the user", async () => {
    (getUserInfo as jest.Mock).mockResolvedValue({
      username: "clem",
      profilSettings: JSON.stringify({ theme: "light", other: 1 }),
    });
    await userStore.fetchUserData();
    expect(themeStore.themeMode).toBe("light");
    expect(userStore.profilSettings).toEqual({ theme: "light", other: 1 });
  });

  it("keeps the theme of this browser when the user has none saved", async () => {
    themeStore.setThemeMode("system");
    (getUserInfo as jest.Mock).mockResolvedValue({
      username: "clem",
      profilSettings: "not json",
    });
    await userStore.fetchUserData();
    expect(themeStore.themeMode).toBe("system");
    expect(userStore.profilSettings).toEqual({});
  });

  it("merges new settings into the saved ones", async () => {
    userStore.setProfilSettings({ other: 1 });
    await userStore.updateProfilSettings({ theme: "dark" });
    expect(patchUser).toHaveBeenCalledWith({
      profilSettings: JSON.stringify({ other: 1, theme: "dark" }),
    });
  });
});
