import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", changeLanguage: jest.fn() },
  }),
}));
jest.mock("../../pages/EmailPreferences/emailPreferencesApi", () => ({
  getEmailPreferences: jest.fn(),
  saveEmailPreferences: jest.fn(),
  unsubscribeFromAll: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { EmailPreferences } from "../../pages/EmailPreferences/EmailPreferences";
import {
  getEmailPreferences,
  saveEmailPreferences,
  unsubscribeFromAll,
} from "../../pages/EmailPreferences/emailPreferencesApi";
import { ApiError } from "../../helpers/errors";

const SETTINGS = {
  friendRequest: true,
  newFollower: false,
  moderation: true,
  followingUploads: false,
  favorited: "never",
  contactReply: true,
  collectionInvite: true,
  digest: "quarterly",
};

const preferences = (settings = SETTINGS) => ({
  email: "jane@example.com",
  username: "jane",
  settings,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/email-preferences/the-token"]}>
      <Routes>
        <Route
          path="/email-preferences/:token"
          element={<EmailPreferences />}
        />
      </Routes>
    </MemoryRouter>,
  );

describe("EmailPreferences Page", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the email settings of the link's account", async () => {
    (getEmailPreferences as jest.Mock).mockResolvedValue(preferences());
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "emailPreferences.title" }),
    ).toBeInTheDocument();
    expect(getEmailPreferences).toHaveBeenCalledWith("the-token");
    expect(
      screen.getByRole("switch", {
        name: "settings.notifications.friendRequest",
      }),
    ).toBeChecked();
    expect(
      screen.getByRole("switch", {
        name: "settings.notifications.newFollower",
      }),
    ).not.toBeChecked();
  });

  it("saves a change right away", async () => {
    (getEmailPreferences as jest.Mock).mockResolvedValue(preferences());
    (saveEmailPreferences as jest.Mock).mockResolvedValue(
      preferences({ ...SETTINGS, friendRequest: false }),
    );
    renderPage();
    fireEvent.click(
      await screen.findByRole("switch", {
        name: "settings.notifications.friendRequest",
      }),
    );
    expect(saveEmailPreferences).toHaveBeenCalledWith("the-token", {
      friendRequest: false,
    });
    await waitFor(() =>
      expect(
        screen.getByRole("switch", {
          name: "settings.notifications.friendRequest",
        }),
      ).not.toBeChecked(),
    );
  });

  it("unsubscribes from every email in one click", async () => {
    (getEmailPreferences as jest.Mock).mockResolvedValue(preferences());
    (unsubscribeFromAll as jest.Mock).mockResolvedValue(
      preferences({
        friendRequest: false,
        newFollower: false,
        moderation: false,
        followingUploads: false,
        favorited: "never",
        contactReply: false,
        collectionInvite: false,
        digest: "never",
      }),
    );
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "emailPreferences.unsubscribeAll",
      }),
    );
    expect(unsubscribeFromAll).toHaveBeenCalledWith("the-token");
    expect(
      await screen.findByText("emailPreferences.unsubscribed", {
        exact: false,
      }),
    ).toBeInTheDocument();
  });

  it.each([
    [403, "emailPreferences.invalidTitle"],
    [404, "emailPreferences.noAccountTitle"],
    [500, "emailPreferences.failedTitle"],
  ])("says why it can't show the settings (%s)", async (status, title) => {
    (getEmailPreferences as jest.Mock).mockRejectedValue(
      new ApiError("unknown", "x", status),
    );
    renderPage();
    expect(
      await screen.findByRole("heading", { name: title }),
    ).toBeInTheDocument();
  });
});
