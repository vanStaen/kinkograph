import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { notification } from "antd";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("../../store/userStore", () => ({
  userStore: { username: "clem", isAdmin: false },
}));

jest.mock("../../store/settingsStore", () => ({
  settingsStore: { hasAccount: true },
}));

jest.mock("../../pages/Settings/accountApi", () => ({
  archiveAccount: jest.fn(),
}));

jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { DangerZone } from "../../pages/Settings/DangerZone";
import { archiveAccount } from "../../pages/Settings/accountApi";
import { userStore } from "../../store/userStore";
import { settingsStore } from "../../store/settingsStore";
import { notifyError } from "../../helpers/notifyError";

const archiveButton = () =>
  screen.getByRole("button", { name: /settings.danger.archiveAccount/ });
const confirmButton = () =>
  screen.queryByRole("button", { name: /settings.danger.areYouSure/ });

describe("Settings danger zone", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    Object.assign(userStore, { isAdmin: false });
    Object.assign(settingsStore, { hasAccount: true });
    jest.spyOn(notification, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("asks for a confirmation, which goes away after 5 seconds", () => {
    render(<DangerZone />);
    expect(confirmButton()).toBeNull();
    fireEvent.click(archiveButton());
    expect(archiveButton()).toBeDisabled();
    expect(confirmButton()).toHaveTextContent("... 5");
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(confirmButton()).toHaveTextContent("... 4");
    act(() => {
      jest.advanceTimersByTime(4000);
    });
    expect(confirmButton()).toBeNull();
    expect(archiveButton()).toBeEnabled();
    expect(archiveAccount).not.toHaveBeenCalled();
  });

  it("archives the account once confirmed, and says how to come back", async () => {
    (archiveAccount as jest.Mock).mockResolvedValue({ archived: true });
    render(<DangerZone />);
    fireEvent.click(archiveButton());
    await act(async () => {
      fireEvent.click(confirmButton()!);
    });
    expect(archiveAccount).toHaveBeenCalledTimes(1);
    expect(notification.error).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "settings.danger.archived",
        description: "settings.danger.loginToReactivate",
      }),
    );
  });

  it("says so when the account could not be archived", async () => {
    const error = new Error("nope");
    (archiveAccount as jest.Mock).mockRejectedValue(error);
    render(<DangerZone />);
    fireEvent.click(archiveButton());
    await act(async () => {
      fireEvent.click(confirmButton()!);
    });
    expect(notifyError).toHaveBeenCalledWith(
      error,
      "settings.danger.archiveFailed",
    );
    expect(confirmButton()).toBeNull();
    expect(archiveButton()).toBeEnabled();
  });

  it("can't be used by an admin, nor without an account", () => {
    Object.assign(userStore, { isAdmin: true });
    const { unmount } = render(<DangerZone />);
    expect(archiveButton()).toBeDisabled();
    expect(
      screen.getByText("settings.danger.adminCantArchive"),
    ).toBeInTheDocument();
    unmount();
    Object.assign(userStore, { isAdmin: false });
    Object.assign(settingsStore, { hasAccount: false });
    render(<DangerZone />);
    expect(archiveButton()).toBeDisabled();
    expect(screen.getByText("settings.needsAccount")).toBeInTheDocument();
  });
});
