import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.name ? `${key}:${options.name}` : key,
    i18n: { language: "en" },
  }),
}));

jest.mock("../../store/authStore", () => ({
  authStore: { loading: false, hasAccess: true, isGuest: false },
}));

jest.mock("../../store/userStore", () => ({
  userStore: { username: "me", setAvatar: jest.fn() },
}));

jest.mock("../../pages/Profile/profileApi", () => ({
  ...jest.requireActual("../../pages/Profile/profileApi"),
  getProfile: jest.fn(),
  getActivity: jest.fn().mockResolvedValue([]),
  getFollowing: jest.fn().mockResolvedValue([]),
  getFriends: jest.fn().mockResolvedValue([]),
  getFriendRequests: jest.fn().mockResolvedValue([]),
  getOwnPictures: jest.fn(),
  setOwnPictureTags: jest.fn(),
  follow: jest.fn().mockResolvedValue({ isFollowing: true }),
  unfollow: jest.fn(),
  requestFriendship: jest.fn().mockResolvedValue({ friendship: "requested" }),
  removeFriendship: jest.fn(),
}));

jest.mock("../../store/calls/getTags", () => ({
  getTags: jest.fn().mockResolvedValue([{ id: 1, tag: "Rope" }]),
}));

import { Profile } from "../../pages/Profile/Profile";
import * as api from "../../pages/Profile/profileApi";
import { authStore } from "../../store/authStore";
import { ApiError } from "../../helpers/errors";

const mocked = api as jest.Mocked<typeof api>;

const profile = (
  overrides: Partial<api.ProfileData> = {},
): api.ProfileData => ({
  user: {
    id: 3,
    username: "jane",
    firstname: "Jane",
    lastname: "Doe",
    avatarUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  isOwn: false,
  counts: { following: 2, followers: 5, friends: 1, pictures: 12 },
  relation: { isFollowing: false, friendship: "none" },
  ...overrides,
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(authStore, { loading: false, hasAccess: true, isGuest: false });
});

describe("Profile page", () => {
  it("shows the names, the counts and the activity of a user", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    renderAt("/profile/jane");
    expect(
      await screen.findByRole("heading", { name: "Jane Doe" }),
    ).toBeInTheDocument();
    expect(screen.getByText("@jane")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    await waitFor(() =>
      expect(mocked.getActivity).toHaveBeenCalledWith("jane"),
    );
    // Collections are never on a profile, nor the own pictures tab
    expect(screen.queryByText("profile.tabMyPictures")).not.toBeInTheDocument();
  });

  it("shows the pictures the user added to their favorites", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    mocked.getActivity.mockResolvedValueOnce([
      {
        type: "favorites",
        date: "2026-03-05T10:00:00.000Z",
        pictures: [
          {
            id: 7,
            key: "k7",
            adult_content: false,
            createdAt: "2026-01-01T00:00:00.000Z",
            thumbUrl: "https://s3/k7_t",
          },
        ],
      },
    ]);
    renderAt("/profile/jane");
    expect(
      await screen.findByText("profile.activityFavorites"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "#7" })).toHaveAttribute(
      "href",
      "/k7",
    );
  });

  it("lets a visitor follow the user and ask to be friends", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    renderAt("/profile/jane");
    fireEvent.click(await screen.findByText("profile.follow"));
    await waitFor(() => expect(mocked.follow).toHaveBeenCalledWith("jane"));
    fireEvent.click(screen.getByText("profile.addFriend"));
    await waitFor(() =>
      expect(mocked.requestFriendship).toHaveBeenCalledWith("jane"),
    );
    // The profile is loaded again, with the new counts
    expect(mocked.getProfile).toHaveBeenCalledTimes(3);
  });

  it("lets a visitor answer the friend request of the user", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({ relation: { isFollowing: true, friendship: "incoming" } }),
    );
    renderAt("/profile/jane");
    expect(
      await screen.findByText("profile.incomingRequest:Jane Doe"),
    ).toBeInTheDocument();
    expect(screen.getByText("profile.unfollow")).toBeInTheDocument();
    fireEvent.click(screen.getByText("profile.accept"));
    await waitFor(() =>
      expect(mocked.requestFriendship).toHaveBeenCalledWith("jane"),
    );
  });

  it("shows a guest no follow nor friend button", async () => {
    Object.assign(authStore, { isGuest: true });
    mocked.getProfile.mockResolvedValue(profile({ relation: null }));
    renderAt("/profile/jane");
    await screen.findByRole("heading", { name: "Jane Doe" });
    expect(screen.queryByText("profile.follow")).not.toBeInTheDocument();
    expect(screen.queryByText("profile.addFriend")).not.toBeInTheDocument();
  });

  it("shows one's own pictures, waiting for moderation and online", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({ isOwn: true, relation: null }),
    );
    mocked.getOwnPictures.mockResolvedValue({
      pending: [
        {
          id: 1,
          key: "p1",
          adult_content: null,
          createdAt: "2026-03-01T00:00:00.000Z",
          thumbUrl: "https://s3/p1_t",
        },
      ],
      online: [],
      onlineTotal: 0,
    });
    renderAt("/profile/jane");
    expect(await screen.findByText("profile.pending")).toBeInTheDocument();
    expect(screen.getByText("profile.online")).toBeInTheDocument();
    expect(screen.getByText("profile.noOnline")).toBeInTheDocument();
    expect(screen.getByLabelText("profile.withdraw")).toBeInTheDocument();
    expect(screen.getByLabelText("profile.changeAvatar")).toBeInTheDocument();
    expect(screen.queryByText("profile.follow")).not.toBeInTheDocument();
  });

  describe("tags of one's pictures", () => {
    // jsdom can't measure pseudo-elements, which the antd modal asks for
    const getComputedStyle = window.getComputedStyle;
    beforeAll(() => {
      window.getComputedStyle = (element) => getComputedStyle(element);
    });
    afterAll(() => {
      window.getComputedStyle = getComputedStyle;
    });

    it("lets the user tag their pictures", async () => {
      mocked.getProfile.mockResolvedValue(
        profile({ isOwn: true, relation: null }),
      );
      mocked.getOwnPictures.mockResolvedValue({
        pending: [
          {
            id: 1,
            key: "p1",
            adult_content: null,
            createdAt: "2026-03-01T00:00:00.000Z",
            thumbUrl: "https://s3/p1_t",
            tags: ["Rope"],
          },
        ],
        online: [
          {
            id: 2,
            key: "p2",
            adult_content: null,
            createdAt: "2026-02-01T00:00:00.000Z",
            thumbUrl: "https://s3/p2_t",
            tags: ["Red"],
          },
        ],
        onlineTotal: 1,
      });
      mocked.setOwnPictureTags.mockResolvedValue({
        id: 1,
        tags: ["Rope"],
        online: false,
      });
      renderAt("/profile/jane");
      await screen.findByText("profile.pending");
      const buttons = screen.getAllByLabelText("profile.tagsAdd");
      expect(buttons).toHaveLength(2);

      // A pending picture: its suggested tags, saved as they are
      fireEvent.click(buttons[0]);
      expect(
        await screen.findByText("profile.tagsPendingHelp"),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByText("profile.tagsSave"));
      await waitFor(() =>
        expect(mocked.setOwnPictureTags).toHaveBeenCalledWith(1, ["Rope"]),
      );
    });

    it("only adds tags to an online picture", async () => {
      mocked.getProfile.mockResolvedValue(
        profile({ isOwn: true, relation: null }),
      );
      mocked.getOwnPictures.mockResolvedValue({
        pending: [],
        online: [
          {
            id: 2,
            key: "p2",
            adult_content: null,
            createdAt: "2026-02-01T00:00:00.000Z",
            thumbUrl: "https://s3/p2_t",
            tags: ["Red"],
          },
        ],
        onlineTotal: 1,
      });
      renderAt("/profile/jane");
      fireEvent.click(await screen.findByLabelText("profile.tagsAdd"));
      expect(
        await screen.findByText("profile.tagsOnlineHelp"),
      ).toBeInTheDocument();
      // The tags of the moderator are shown, nothing new to save yet
      expect(screen.getByText("Red")).toBeInTheDocument();
      expect(
        screen.getByText("profile.tagsSave").closest("button"),
      ).toBeDisabled();
    });
  });

  it("shows the 404 page for an unknown user", async () => {
    mocked.getProfile.mockRejectedValue(new ApiError("notFound"));
    renderAt("/profile/nobody");
    expect(await screen.findByText("profile.notFound")).toBeInTheDocument();
  });

  it("opens one's own profile at /profile", async () => {
    mocked.getProfile.mockResolvedValue(profile({ isOwn: true }));
    mocked.getOwnPictures.mockResolvedValue({
      pending: [],
      online: [],
      onlineTotal: 0,
    });
    renderAt("/profile");
    await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledWith("me"));
  });
});
