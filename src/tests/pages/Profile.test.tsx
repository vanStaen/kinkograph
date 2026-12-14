import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { notification } from "antd";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.name
        ? `${key}:${options.name}`
        : options?.when
          ? `${key}:${options.when}`
          : key,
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
  updateOwnPendingPicture: jest.fn(),
  putPictureOffline: jest.fn().mockResolvedValue({ id: 2, offline: true }),
  follow: jest.fn().mockResolvedValue({ isFollowing: true }),
  unfollow: jest.fn(),
  requestFriendship: jest.fn().mockResolvedValue({ friendship: "requested" }),
  removeFriendship: jest.fn(),
  getFavorites: jest.fn().mockResolvedValue([]),
  block: jest.fn().mockResolvedValue({ isBlocked: true }),
  unblock: jest.fn().mockResolvedValue({ isBlocked: false }),
  uploadPicture: jest.fn(),
  uploadCover: jest.fn().mockResolvedValue({ cover: null }),
  setCoverStyle: jest.fn().mockResolvedValue({ cover: null }),
  removeCover: jest.fn().mockResolvedValue({ cover: null }),
  searchUsers: jest.fn().mockResolvedValue([]),
}));

jest.mock("../../helpers/toast", () => ({
  ...jest.requireActual("../../helpers/toast"),
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("../../store/calls/getTags", () => ({
  getTags: jest.fn().mockResolvedValue([{ id: 1, tag: "Rope" }]),
}));

import { Profile } from "../../pages/Profile/Profile";
import { PendingPage } from "../../pages/Profile/PendingPage";
import * as api from "../../pages/Profile/profileApi";
import { authStore } from "../../store/authStore";
import { ApiError } from "../../helpers/errors";
import { toast } from "../../helpers/toast";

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
  it("shows only the name of a private profile, and lets ask to be friends", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        counts: null,
        visibility: { profile: false, activity: false, following: false },
      }),
    );
    renderAt("/profile/jane");
    expect(await screen.findByText("profile.private")).toBeInTheDocument();
    expect(screen.queryByText("profile.tabActivity")).not.toBeInTheDocument();
    expect(screen.queryByText("12")).not.toBeInTheDocument();
    expect(mocked.getActivity).not.toHaveBeenCalled();
    expect(screen.getByText("profile.addFriend")).toBeInTheDocument();
  });

  it("hides the tabs the user keeps private", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        visibility: { profile: true, activity: false, following: false },
      }),
    );
    renderAt("/profile/jane");
    expect(await screen.findByText("profile.tabFriends")).toBeInTheDocument();
    expect(screen.queryByText("profile.tabActivity")).not.toBeInTheDocument();
    expect(screen.queryByText("profile.tabFollowing")).not.toBeInTheDocument();
  });

  it("can't ask to be friends when the user doesn't accept it", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        relation: {
          isFollowing: false,
          friendship: "none",
          canRequestFriendship: false,
        },
      }),
    );
    renderAt("/profile/jane");
    const button = await screen.findByRole("button", {
      name: /profile.addFriend/,
    });
    expect(button).toBeDisabled();
  });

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
    // A notification says the request is sent
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("profile.requestSent"),
    );
    // The profile is loaded again, with the new counts
    expect(mocked.getProfile).toHaveBeenCalledTimes(3);
  });

  it("no longer writes under the buttons that a request is sent", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({ relation: { isFollowing: false, friendship: "requested" } }),
    );
    renderAt("/profile/jane");
    expect(
      await screen.findByText("profile.cancelRequest"),
    ).toBeInTheDocument();
    expect(screen.queryByText("profile.requestSent")).not.toBeInTheDocument();
  });

  it("lets a visitor answer the friend request of the user", async () => {
    mocked.requestFriendship.mockResolvedValueOnce({ friendship: "friends" });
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
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("shows a guest no follow nor friend button", async () => {
    Object.assign(authStore, { isGuest: true });
    mocked.getProfile.mockResolvedValue(profile({ relation: null }));
    renderAt("/profile/jane");
    await screen.findByRole("heading", { name: "Jane Doe" });
    expect(screen.queryByText("profile.follow")).not.toBeInTheDocument();
    expect(screen.queryByText("profile.addFriend")).not.toBeInTheDocument();
  });

  it("shows the background of a profile, never its editor", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        user: {
          ...profile().user,
          cover: { type: "image", url: "https://s3/cover" },
        },
      }),
    );
    renderAt("/profile/jane");
    const cover = await screen.findByTestId("profile-cover");
    expect(cover).toHaveStyle({ backgroundImage: 'url("https://s3/cover")' });
    expect(screen.queryByLabelText("profile.changeCover")).toBeNull();
  });

  it("draws a colour background", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        user: { ...profile().user, cover: { type: "color", color: "#112233" } },
      }),
    );
    renderAt("/profile/jane");
    expect(await screen.findByTestId("profile-cover")).toHaveClass(
      "profile__cover--color",
    );
    // A dark colour: the header is dark, whatever the theme of the app
    expect(document.querySelector(".profile__header")).toHaveAttribute(
      "data-theme",
      "dark",
    );
  });

  it("shows a light background in the light tokens", async () => {
    mocked.getProfile.mockResolvedValue(
      profile({
        user: { ...profile().user, cover: { type: "preset", preset: "pearl" } },
      }),
    );
    renderAt("/profile/jane");
    await screen.findByTestId("profile-cover");
    expect(document.querySelector(".profile__header")).toHaveAttribute(
      "data-theme",
      "light",
    );
  });

  it("shows no background when there is none", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    renderAt("/profile/jane");
    await screen.findByText("Jane Doe");
    expect(screen.queryByTestId("profile-cover")).toBeNull();
    // The theme of the app
    expect(document.querySelector(".profile__header")).not.toHaveAttribute(
      "data-theme",
    );
  });

  describe("the background editor", () => {
    // jsdom can't measure pseudo-elements, which the antd modals ask for
    const getComputedStyle = window.getComputedStyle;
    beforeAll(() => {
      window.getComputedStyle = (element) => getComputedStyle(element);
    });
    afterAll(() => {
      window.getComputedStyle = getComputedStyle;
    });
    // No notification left on the page (and its timers) for the next tests
    beforeEach(() => {
      jest.spyOn(notification, "success").mockImplementation(() => {});
    });
    afterEach(() => {
      jest.mocked(notification.success).mockRestore();
    });

    const openEditor = async (cover: api.ProfileData["user"]["cover"]) => {
      mocked.getProfile.mockResolvedValue(
        profile({
          isOwn: true,
          relation: null,
          user: { ...profile().user, cover },
        }),
      );
      mocked.getOwnPictures.mockResolvedValue({
        pending: [],
        online: [],
        onlineTotal: 0,
        offline: [],
      });
      renderAt("/profile/jane");
      fireEvent.click(await screen.findByLabelText("profile.changeCover"));
      return screen.findByText("profile.coverTitle");
    };

    it("saves one of the backgrounds offered", async () => {
      await openEditor(null);
      // Nothing to remove, nothing chosen yet
      expect(screen.queryByText("profile.removeCover")).toBeNull();
      const save = screen.getByText("profile.saveCover").closest("button")!;
      expect(save).toBeDisabled();
      fireEvent.click(screen.getByLabelText("profile.coverPresets.velvet"));
      expect(save).toBeEnabled();
      fireEvent.click(save);
      await waitFor(() =>
        expect(mocked.setCoverStyle).toHaveBeenCalledWith({
          type: "preset",
          preset: "velvet",
        }),
      );
      await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledTimes(2));
    });

    it("saves a colour", async () => {
      await openEditor(null);
      fireEvent.click(screen.getByText("profile.coverModeColor"));
      fireEvent.click(screen.getByLabelText("#0d1433"));
      fireEvent.click(screen.getByText("profile.saveCover"));
      await waitFor(() =>
        expect(mocked.setCoverStyle).toHaveBeenCalledWith({
          type: "color",
          color: "#0d1433",
        }),
      );
      await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledTimes(2));
    });

    it("saves a colour grading", async () => {
      await openEditor(null);
      fireEvent.click(screen.getByText("profile.coverModeGradient"));
      fireEvent.click(screen.getByLabelText("#ff0080 → #2a0a4a"));
      fireEvent.click(screen.getByText("profile.saveCover"));
      await waitFor(() =>
        expect(mocked.setCoverStyle).toHaveBeenCalledWith({
          type: "gradient",
          colors: ["#ff0080", "#2a0a4a"],
        }),
      );
      await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledTimes(2));
    });

    it("opens on the current background, and can remove it", async () => {
      await openEditor({ type: "color", color: "#112233" });
      const preview = screen.getByTestId("cover-preview");
      expect(preview.querySelector(".profile__cover")).toHaveStyle({
        background: "#112233",
      });
      expect(preview).toHaveAttribute("data-theme", "dark");
      fireEvent.click(screen.getByText("profile.removeCover"));
      await waitFor(() => expect(mocked.removeCover).toHaveBeenCalled());
      await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledTimes(2));
    });

    it("uploads a picture", async () => {
      await openEditor(null);
      fireEvent.click(screen.getByText("profile.coverModeImage"));
      const file = new File(["x"], "cover.jpg", { type: "image/jpeg" });
      fireEvent.change(screen.getByTestId("cover-input"), {
        target: { files: [file] },
      });
      await waitFor(() =>
        expect(mocked.uploadCover).toHaveBeenCalledWith(file),
      );
      expect(mocked.setCoverStyle).not.toHaveBeenCalled();
      // The profile is reloaded once it is saved
      await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledTimes(2));
    });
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
      offline: [],
    });
    renderAt("/profile/jane");
    expect(await screen.findByText("profile.pending")).toBeInTheDocument();
    expect(screen.getByText("profile.online")).toBeInTheDocument();
    expect(screen.getByText("profile.noOnline")).toBeInTheDocument();
    expect(screen.getByLabelText("profile.withdraw")).toBeInTheDocument();
    expect(screen.getByLabelText("profile.changeAvatar")).toBeInTheDocument();
    expect(screen.queryByText("profile.follow")).not.toBeInTheDocument();
  });

  describe("one's own pictures", () => {
    // jsdom can't measure pseudo-elements, which the antd modals ask for
    const getComputedStyle = window.getComputedStyle;
    beforeAll(() => {
      window.getComputedStyle = (element) => getComputedStyle(element);
    });
    afterAll(() => {
      window.getComputedStyle = getComputedStyle;
    });

    const picture = (id: number, tags: string[] = []): api.ProfilePicture => ({
      id,
      key: `p${id}`,
      adult_content: null,
      createdAt: "2026-03-01T00:00:00.000Z",
      thumbUrl: `https://s3/p${id}_t`,
      tags,
    });

    beforeEach(() => {
      mocked.getProfile.mockResolvedValue(
        profile({ isOwn: true, relation: null }),
      );
      mocked.getOwnPictures.mockResolvedValue({
        pending: [picture(1, ["Rope"])],
        online: [picture(2, ["Red"])],
        onlineTotal: 1,
        offline: [picture(3)],
      });
    });

    it("tags and flags 18+ only the pictures waiting for moderation", async () => {
      mocked.updateOwnPendingPicture.mockResolvedValue({
        id: 1,
        tags: ["Rope"],
        adult_content: true,
      });
      renderAt("/profile/jane");
      await screen.findByText("profile.pending");
      // One tag button: on the pending picture, none on the online one
      fireEvent.click(screen.getByLabelText("profile.tagsAdd"));
      expect(
        await screen.findByText("profile.tagsPendingHelp"),
      ).toBeInTheDocument();
      // Nothing saved before the participants are picked
      const save = screen.getByText("profile.tagsSave").closest("button")!;
      expect(save).toBeDisabled();
      fireEvent.click(screen.getByRole("radio", { name: "MFF" }));
      // Flagged 18+ by its uploader
      fireEvent.click(screen.getByRole("switch"));
      fireEvent.click(save);
      await waitFor(() =>
        expect(mocked.updateOwnPendingPicture).toHaveBeenCalledWith(1, {
          tags: ["MFF", "Rope"],
          isAdult: true,
        }),
      );
    });

    it("puts an online picture offline, after confirming", async () => {
      renderAt("/profile/jane");
      await screen.findByText("profile.pending");
      fireEvent.click(screen.getByLabelText("profile.putOffline"));
      expect(
        await screen.findByText("profile.putOfflineText"),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByText("profile.putOfflineOk"));
      await waitFor(() =>
        expect(mocked.putPictureOffline).toHaveBeenCalledWith(2),
      );
    });

    it("shows the pictures waiting for moderation in the sidebar only", async () => {
      renderAt("/profile/jane");
      const title = await screen.findByText("profile.pending");
      expect(title.closest("aside")).not.toBeNull();
      // One of each: the pending picture is in the sidebar, not in the tab
      await screen.findByLabelText("profile.withdraw");
      expect(screen.getAllByLabelText("profile.withdraw")).toHaveLength(1);
      // The link of narrower screens, to a page of their own
      expect(
        screen.getByText("profile.sidebarPendingLink").closest("a"),
      ).toHaveAttribute("href", "/pending");
    });

    it("disables the link to the pictures waiting for moderation when there is none", async () => {
      mocked.getOwnPictures.mockResolvedValue({
        pending: [],
        online: [picture(2, ["Red"])],
        onlineTotal: 1,
        offline: [],
      });
      renderAt("/profile/jane");
      await screen.findByText("profile.noPending");
      const link = screen.getByText("profile.sidebarPendingLink");
      expect(link.closest("a")).toBeNull();
      expect(link.closest("[aria-disabled='true']")).not.toBeNull();
    });

    it("shows the pictures waiting for moderation on a page of their own", async () => {
      render(
        <MemoryRouter initialEntries={["/pending"]}>
          <Routes>
            <Route path="/pending" element={<PendingPage />} />
          </Routes>
        </MemoryRouter>,
      );
      expect(
        await screen.findByLabelText("profile.withdraw"),
      ).toBeInTheDocument();
      expect(screen.getByLabelText("profile.tagsAdd")).toBeInTheDocument();
    });

    it("lists the pictures put offline", async () => {
      renderAt("/profile/jane");
      expect(await screen.findByText("profile.offline")).toBeInTheDocument();
      expect(screen.getByText("profile.offlineHelp")).toBeInTheDocument();
    });

    const drop = async (container: HTMLElement) => {
      await screen.findByText("profile.pending");
      const input = container.querySelector(
        'input[type="file"].dropZone__input',
      ) as HTMLInputElement;
      fireEvent.change(input, {
        target: {
          files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })],
        },
      });
    };

    it("asks before uploading a picture already in kinkograph", async () => {
      mocked.uploadPicture
        .mockRejectedValueOnce(new ApiError("unknown", "Duplicate", 409))
        .mockResolvedValueOnce({});
      const { container } = renderAt("/profile/jane");
      await drop(container);
      expect(
        await screen.findByText("profile.duplicateText"),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByText("profile.duplicateUpload"));
      await waitFor(() =>
        expect(mocked.uploadPicture).toHaveBeenLastCalledWith(
          expect.any(File),
          { allowDuplicate: true },
        ),
      );
    });

    it("uploads from the sidebar, and loads one's pictures again", async () => {
      mocked.uploadPicture.mockResolvedValueOnce({});
      const { container } = renderAt("/profile/jane");
      await drop(container);
      // Once more for the tab, once more for the sidebar
      await waitFor(() =>
        expect(mocked.getOwnPictures).toHaveBeenCalledTimes(4),
      );
      expect(mocked.uploadPicture).toHaveBeenCalledWith(expect.any(File));
    });

    it("skips a duplicate the user doesn't want", async () => {
      mocked.uploadPicture.mockRejectedValueOnce(
        new ApiError("unknown", "Duplicate", 409),
      );
      const { container } = renderAt("/profile/jane");
      await drop(container);
      fireEvent.click(await screen.findByText("profile.duplicateSkip"));
      await waitFor(() =>
        expect(
          screen.queryByText("profile.duplicateText"),
        ).not.toBeInTheDocument(),
      );
      expect(mocked.uploadPicture).toHaveBeenCalledTimes(1);
    });
  });

  describe("privacy and blocking", () => {
    const getComputedStyle = window.getComputedStyle;
    beforeAll(() => {
      window.getComputedStyle = (element) => getComputedStyle(element);
    });
    afterAll(() => {
      window.getComputedStyle = getComputedStyle;
    });

    it("shows the favorites the user opens, and never collections", async () => {
      mocked.getProfile.mockResolvedValue(
        profile({
          visibility: {
            profile: true,
            activity: true,
            following: true,
            favorites: true,
          },
        }),
      );
      renderAt("/profile/jane");
      expect(
        await screen.findByText("profile.tabFavorites"),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("tab", { name: /collection/i }),
      ).not.toBeInTheDocument();
      expect(screen.getAllByRole("tab").length).toBeGreaterThan(0);
    });

    it("hides the favorites by default", async () => {
      mocked.getProfile.mockResolvedValue(profile());
      renderAt("/profile/jane");
      await screen.findByText("profile.tabActivity");
      expect(
        screen.queryByText("profile.tabFavorites"),
      ).not.toBeInTheDocument();
    });

    it("shows when the user was last online", async () => {
      const today = new Date();
      const day = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0"),
      ].join("-");
      mocked.getProfile.mockResolvedValue(
        profile({ user: { ...profile().user, lastOnline: day } }),
      );
      renderAt("/profile/jane");
      expect(
        await screen.findByText("profile.lastOnline:profile.lastOnlineToday"),
      ).toBeInTheDocument();
    });

    it("blocks a user, after confirming", async () => {
      mocked.getProfile.mockResolvedValue(profile());
      renderAt("/profile/jane");
      fireEvent.click(
        await screen.findByRole("button", { name: "profile.block" }),
      );
      fireEvent.click(await screen.findByText("profile.blockText"));
      const dialog = screen.getByRole("dialog");
      fireEvent.click(
        Array.from(dialog.querySelectorAll("button")).find(
          (button) => button.textContent === "profile.block",
        )!,
      );
      await waitFor(() => expect(mocked.block).toHaveBeenCalledWith("jane"));
    });

    it("only offers to unblock a blocked user", async () => {
      mocked.getProfile.mockResolvedValue(
        profile({
          counts: null,
          visibility: { profile: false, activity: false, following: false },
          relation: {
            isFollowing: false,
            friendship: "none",
            canRequestFriendship: false,
            isBlocked: true,
          },
        }),
      );
      renderAt("/profile/jane");
      fireEvent.click(await screen.findByText("profile.unblock"));
      await waitFor(() => expect(mocked.unblock).toHaveBeenCalledWith("jane"));
      expect(screen.queryByText("profile.follow")).not.toBeInTheDocument();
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
      offline: [],
    });
    renderAt("/profile");
    await waitFor(() => expect(mocked.getProfile).toHaveBeenCalledWith("me"));
  });
});

describe("Profile page: finding other users", () => {
  it("searches users by name once one types, and links to their profiles", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    mocked.searchUsers.mockResolvedValue([
      {
        id: 7,
        username: "maxi",
        firstname: "Max",
        lastname: null,
        avatarUrl: null,
      },
    ]);
    renderAt("/profile/jane");
    expect(await screen.findByText("profile.searchHint")).toBeInTheDocument();

    const input = screen.getByLabelText("profile.searchPlaceholder");
    // Too short: nothing is sent
    fireEvent.change(input, { target: { value: "m" } });
    expect(screen.getByText("profile.searchHint")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "ma" } });
    expect(await screen.findByText("Max")).toBeInTheDocument();
    expect(mocked.searchUsers).toHaveBeenCalledTimes(1);
    expect(mocked.searchUsers).toHaveBeenCalledWith("ma");
    expect(screen.getByText("Max").closest("a")).toHaveAttribute(
      "href",
      "/profile/maxi",
    );
  });

  it("tells when no user is found", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    mocked.searchUsers.mockResolvedValue([]);
    renderAt("/profile/jane");
    fireEvent.change(
      await screen.findByLabelText("profile.searchPlaceholder"),
      { target: { value: "zzz" } },
    );
    expect(
      await screen.findByText("profile.searchNoResult"),
    ).toBeInTheDocument();
  });

  it("shows a guest no search", async () => {
    Object.assign(authStore, { isGuest: true });
    mocked.getProfile.mockResolvedValue(profile({ relation: null }));
    renderAt("/profile/jane");
    expect(await screen.findByText("Jane Doe")).toBeInTheDocument();
    expect(
      screen.queryByLabelText("profile.searchPlaceholder"),
    ).not.toBeInTheDocument();
  });
});

describe("Profile page: the sidebar of the logged in user", () => {
  it("shows who is logged in, whoever's profile is shown", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    renderAt("/profile/jane");
    expect((await screen.findByText("@me")).closest("a")).toHaveAttribute(
      "href",
      "/profile/me",
    );
  });

  it("uploads a picture from the profile of someone else", async () => {
    mocked.getProfile.mockResolvedValue(profile());
    mocked.uploadPicture.mockResolvedValueOnce({});
    const { container } = renderAt("/profile/jane");
    await screen.findByRole("heading", { name: "profile.uploadTitle" });
    fireEvent.change(
      container.querySelector(
        'input[type="file"].dropZone__input',
      ) as HTMLInputElement,
      {
        target: {
          files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })],
        },
      },
    );
    await waitFor(() =>
      expect(mocked.uploadPicture).toHaveBeenCalledWith(expect.any(File)),
    );
    // Not one's own profile: no tab of one's pictures, only the sidebar
    // loads the ones waiting for moderation (again after the upload)
    await waitFor(() => expect(mocked.getOwnPictures).toHaveBeenCalledTimes(2));
  });

  it("is not shown to a guest", async () => {
    Object.assign(authStore, { isGuest: true });
    mocked.getProfile.mockResolvedValue(profile({ relation: null }));
    renderAt("/profile/jane");
    await screen.findByRole("heading", { name: "Jane Doe" });
    expect(screen.queryAllByText("profile.uploadTitle")).toHaveLength(0);
  });
});
