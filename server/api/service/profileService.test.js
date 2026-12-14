/**
 * @jest-environment node
 */
jest.mock("uuid", () => ({ v4: () => "uuid" }));
const model = () => ({
  findOne: jest.fn(),
  findAll: jest.fn(),
  findByPk: jest.fn(),
  findOrCreate: jest.fn(),
  count: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  destroy: jest.fn(),
});
jest.mock("../../models/User.js", () => ({ User: model() }));
jest.mock("../../models/Follow.js", () => ({ Follow: model() }));
jest.mock("../../models/Block.js", () => ({ Block: model() }));
jest.mock("../../models/Collection.js", () => ({ Collection: model() }));
jest.mock("../../models/Friendship.js", () => ({
  Friendship: model(),
  FRIENDSHIP_PENDING: "pending",
  FRIENDSHIP_ACCEPTED: "accepted",
}));
jest.mock("./pictureService.js", () => ({
  pictureService: {
    getPicturesOfUser: jest.fn(),
    countPicturesOfUser: jest.fn(),
    deletePendingPictureOf: jest.fn(),
    updatePendingPictureOfUser: jest.fn(),
    putPictureOfUserOffline: jest.fn(),
    getOnlinePicturesByIds: jest.fn(),
  },
}));
jest.mock("./settingsService.js", () => ({
  settingsService: { contentFilterOf: jest.fn(async () => null) },
}));
jest.mock("./notificationService.js", () => ({
  notificationService: { friendRequest: jest.fn(), newFollower: jest.fn() },
}));
jest.mock("./tagService.js", () => ({
  tagService: { getTags: jest.fn() },
}));
jest.mock("./favoriteEventService.js", () => ({
  favoriteEventService: { getLatest: jest.fn() },
}));
jest.mock("../../helpers/avatar.js", () => ({
  avatarUrlOf: jest.fn(async (user) =>
    user.avatar ? `https://signed/${user.avatar}` : null,
  ),
  createAvatarImage: jest.fn(async () => ({
    buffer: Buffer.from("jpg"),
    mimetype: "image/jpeg",
  })),
  ownAvatarKey: jest.requireActual("../../helpers/avatarKey.js").ownAvatarKey,
}));
jest.mock("../../helpers/cover.js", () => ({
  ...jest.requireActual("../../helpers/cover.js"),
  createCoverImage: jest.fn(async () => ({
    buffer: Buffer.from("jpg"),
    mimetype: "image/jpeg",
    tone: "light",
  })),
}));
jest.mock("../../helpers/S3/uploadFileToS3.js", () => ({
  uploadFileToS3: jest.fn(),
}));
jest.mock("../../helpers/S3/deleteFileFromS3.js", () => ({
  deleteFileFromS3: jest.fn(),
}));
jest.mock("../../helpers/S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(async (path) => `https://s3/${path}`),
}));

const { User } = require("../../models/User.js");
const { Follow } = require("../../models/Follow.js");
const { Friendship } = require("../../models/Friendship.js");
const { Block } = require("../../models/Block.js");
const { Collection } = require("../../models/Collection.js");
const { settingsService } = require("./settingsService.js");
const { pictureService } = require("./pictureService.js");
const { favoriteEventService } = require("./favoriteEventService.js");
const { createAvatarImage } = require("../../helpers/avatar.js");
const { createCoverImage } = require("../../helpers/cover.js");
const { uploadFileToS3 } = require("../../helpers/S3/uploadFileToS3.js");
const { deleteFileFromS3 } = require("../../helpers/S3/deleteFileFromS3.js");
const {
  profileService,
  buildActivity,
  relationOf,
  ProfileError,
} = require("./profileService.js");

const JANE = {
  id: 3,
  username: "jane",
  firstname: "Jane",
  lastname: "Doe",
  avatar: "3/avatar_a.jpg",
  cover: "3/cover_a.jpg",
  archived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
};
const MEMBER = { userId: 5, isMember: true };
const GUEST = { userId: "guest", isMember: false };

beforeEach(() => {
  jest.clearAllMocks();
  User.findOne.mockResolvedValue(JANE);
  Follow.count.mockResolvedValue(0);
  Friendship.count.mockResolvedValue(0);
  pictureService.countPicturesOfUser.mockResolvedValue(0);
  pictureService.getOnlinePicturesByIds.mockResolvedValue([]);
  favoriteEventService.getLatest.mockResolvedValue([]);
  Block.findAll.mockResolvedValue([]);
});

describe("relationOf", () => {
  it.each([
    [null, "none"],
    [{ status: "accepted", requesterId: 5, addresseeId: 3 }, "friends"],
    [{ status: "pending", requesterId: 5, addresseeId: 3 }, "requested"],
    [{ status: "pending", requesterId: 3, addresseeId: 5 }, "incoming"],
  ])("%p -> %s for the user 5", (friendship, expected) => {
    expect(relationOf(friendship, 5)).toBe(expected);
  });
});

describe("buildActivity", () => {
  const picture = (id, createdAt) => ({ id, key: `k${id}`, createdAt });

  it("groups the pictures by day and merges the friendships, newest first", () => {
    const friend = { id: 8, username: "bob" };
    const activity = buildActivity({
      friendships: [{ date: "2026-03-02T12:00:00.000Z", friend }],
      pictures: [
        picture(3, "2026-03-03T09:00:00.000Z"),
        picture(2, "2026-03-01T18:00:00.000Z"),
        picture(1, "2026-03-01T08:00:00.000Z"),
      ],
    });
    expect(activity).toEqual([
      {
        type: "pictures",
        date: "2026-03-03T09:00:00.000Z",
        pictures: [picture(3, "2026-03-03T09:00:00.000Z")],
      },
      { type: "friendship", date: "2026-03-02T12:00:00.000Z", friend },
      {
        type: "pictures",
        date: "2026-03-01T18:00:00.000Z",
        pictures: [
          picture(2, "2026-03-01T18:00:00.000Z"),
          picture(1, "2026-03-01T08:00:00.000Z"),
        ],
      },
    ]);
  });

  it("groups the favorites by the day they were favorited", () => {
    const activity = buildActivity({
      pictures: [picture(1, "2026-03-01T08:00:00.000Z")],
      favorites: [
        { id: 7, key: "k7", date: "2026-03-05T10:00:00.000Z" },
        { id: 6, key: "k6", date: "2026-03-05T09:00:00.000Z" },
      ],
    });
    expect(activity).toEqual([
      {
        type: "favorites",
        date: "2026-03-05T10:00:00.000Z",
        pictures: [
          { id: 7, key: "k7" },
          { id: 6, key: "k6" },
        ],
      },
      {
        type: "pictures",
        date: "2026-03-01T08:00:00.000Z",
        pictures: [picture(1, "2026-03-01T08:00:00.000Z")],
      },
    ]);
  });

  it("keeps the latest items only", () => {
    const friendships = Array.from({ length: 5 }, (_, i) => ({
      date: `2026-03-0${i + 1}T00:00:00.000Z`,
      friend: { id: i },
    }));
    expect(buildActivity({ friendships }, 2).map((i) => i.friend.id)).toEqual([
      4, 3,
    ]);
  });
});

describe("profileService.getProfile", () => {
  it("shows the names and avatar, never the email nor the collections", async () => {
    const profile = await profileService.getProfile(MEMBER, "jane");
    expect(User.findOne.mock.calls[0][0].attributes).not.toContain("email");
    expect(profile.user).toEqual({
      id: 3,
      username: "jane",
      firstname: "Jane",
      lastname: "Doe",
      avatarUrl: "https://signed/3/avatar_a.jpg",
      cover: { type: "image", url: "https://s3/3/cover_a.jpg", tone: "dark" },
      createdAt: JANE.createdAt,
      // Jane never logged in
      lastOnline: null,
    });
    expect(profile).not.toHaveProperty("collections");
    expect(profile.isOwn).toBe(false);
  });

  it("tells a member whether they follow the user and are friends", async () => {
    Follow.findOne.mockResolvedValue({ id: 1 });
    Friendship.findOne.mockResolvedValue({
      status: "pending",
      requesterId: 3,
      addresseeId: 5,
    });
    const profile = await profileService.getProfile(MEMBER, "jane");
    expect(profile.relation).toEqual({
      isFollowing: true,
      friendship: "incoming",
      canRequestFriendship: true,
      isBlocked: false,
    });
  });

  it("has no relation on one's own profile", async () => {
    const profile = await profileService.getProfile(
      { userId: 3, isMember: true },
      "jane",
    );
    expect(profile.isOwn).toBe(true);
    expect(profile.relation).toBeNull();
  });

  it("counts no 18+ picture for a guest, and has no relation", async () => {
    const profile = await profileService.getProfile(GUEST, "jane");
    expect(pictureService.countPicturesOfUser).toHaveBeenCalledWith(3, {
      online: true,
      includeAdult: false,
    });
    expect(profile.relation).toBeNull();
    expect(profile.isOwn).toBe(false);
  });

  it.each([[null], [{ ...JANE, archived: true }]])(
    "answers 404 for a missing or archived user",
    async (user) => {
      User.findOne.mockResolvedValue(user);
      await expect(
        profileService.getProfile(MEMBER, "jane"),
      ).rejects.toMatchObject({ status: 404 });
    },
  );
});

describe("profileService.getActivity", () => {
  it("shows the new friends and the pictures online, without 18+ for guests", async () => {
    Friendship.findAll.mockResolvedValue([
      {
        requesterId: 3,
        addresseeId: 8,
        acceptedAt: "2026-03-02T00:00:00.000Z",
      },
    ]);
    User.findAll.mockResolvedValue([
      { id: 8, username: "bob", firstname: null, lastname: null },
    ]);
    pictureService.getPicturesOfUser.mockResolvedValue([
      { id: 1, key: "k1", userId: 3, createdAt: "2026-03-01T00:00:00.000Z" },
    ]);
    const activity = await profileService.getActivity(GUEST, "jane");
    expect(pictureService.getPicturesOfUser).toHaveBeenCalledWith(3, {
      online: true,
      includeAdult: false,
      limit: expect.any(Number),
    });
    expect(activity).toEqual([
      {
        type: "friendship",
        date: "2026-03-02T00:00:00.000Z",
        friend: {
          id: 8,
          username: "bob",
          firstname: null,
          lastname: null,
          avatarUrl: null,
        },
      },
      {
        type: "pictures",
        date: "2026-03-01T00:00:00.000Z",
        pictures: [
          {
            id: 1,
            key: "k1",
            adult_content: null,
            createdAt: "2026-03-01T00:00:00.000Z",
            thumbUrl: "https://s3/3/k1_t",
          },
        ],
      },
    ]);
  });
});

describe("profileService.getActivity (favorites)", () => {
  it("shows the online pictures favorited, dated when favorited, no 18+ for guests", async () => {
    Friendship.findAll.mockResolvedValue([]);
    pictureService.getPicturesOfUser.mockResolvedValue([]);
    favoriteEventService.getLatest.mockResolvedValue([
      { pictureId: 4, createdAt: "2026-03-09T10:00:00.000Z" },
      // Offline, 18+ for a guest, or deleted: not in the answer
      { pictureId: 5, createdAt: "2026-03-08T10:00:00.000Z" },
    ]);
    pictureService.getOnlinePicturesByIds.mockResolvedValue([
      { id: 4, key: "k4", userId: 1, createdAt: "2025-01-01T00:00:00.000Z" },
    ]);
    const activity = await profileService.getActivity(GUEST, "jane");
    expect(favoriteEventService.getLatest).toHaveBeenCalledWith(
      3,
      expect.any(Number),
    );
    expect(pictureService.getOnlinePicturesByIds).toHaveBeenCalledWith([4, 5], {
      includeAdult: false,
    });
    expect(activity).toEqual([
      {
        type: "favorites",
        date: "2026-03-09T10:00:00.000Z",
        pictures: [
          {
            id: 4,
            key: "k4",
            adult_content: null,
            createdAt: "2025-01-01T00:00:00.000Z",
            thumbUrl: "https://s3/1/k4_t",
          },
        ],
      },
    ]);
  });
});

describe("profileService.getFollowing", () => {
  it("lists who the user follows, in order, without archived accounts", async () => {
    Follow.findAll.mockResolvedValue([{ followingId: 9 }, { followingId: 8 }]);
    User.findAll.mockResolvedValue([
      { id: 8, username: "bob" },
      { id: 9, username: "eve" },
    ]);
    const users = await profileService.getFollowing(MEMBER, "jane");
    expect(users.map((user) => user.username)).toEqual(["eve", "bob"]);
    expect(User.findAll.mock.calls[0][0].where.archived).toBeDefined();
  });
});

describe("follow", () => {
  it("follows another user once", async () => {
    await expect(profileService.follow(5, "jane")).resolves.toEqual({
      isFollowing: true,
    });
    expect(Follow.findOrCreate).toHaveBeenCalledWith({
      where: { followerId: 5, followingId: 3 },
    });
  });

  it("can't follow oneself", async () => {
    await expect(profileService.follow(3, "jane")).rejects.toBeInstanceOf(
      ProfileError,
    );
    expect(Follow.findOrCreate).not.toHaveBeenCalled();
  });

  it("unfollows", async () => {
    await profileService.unfollow(5, "jane");
    expect(Follow.destroy).toHaveBeenCalledWith({
      where: { followerId: 5, followingId: 3 },
    });
  });
});

describe("friendships", () => {
  it("asks to be friends", async () => {
    Friendship.findOne.mockResolvedValue(null);
    Friendship.create.mockImplementation(async (data) => data);
    await expect(profileService.requestFriendship(5, "jane")).resolves.toEqual({
      friendship: "requested",
    });
    expect(Friendship.create).toHaveBeenCalledWith({
      requesterId: 5,
      addresseeId: 3,
      status: "pending",
    });
  });

  it("accepts when the other user asked first", async () => {
    const friendship = {
      status: "pending",
      requesterId: 3,
      addresseeId: 5,
      save: jest.fn(),
    };
    Friendship.findOne.mockResolvedValue(friendship);
    await expect(profileService.requestFriendship(5, "jane")).resolves.toEqual({
      friendship: "friends",
    });
    expect(friendship.status).toBe("accepted");
    expect(friendship.acceptedAt).toBeInstanceOf(Date);
    expect(friendship.save).toHaveBeenCalled();
    expect(Friendship.create).not.toHaveBeenCalled();
  });

  it("changes nothing when asking again", async () => {
    const friendship = {
      status: "pending",
      requesterId: 5,
      addresseeId: 3,
      save: jest.fn(),
    };
    Friendship.findOne.mockResolvedValue(friendship);
    await expect(profileService.requestFriendship(5, "jane")).resolves.toEqual({
      friendship: "requested",
    });
    expect(friendship.save).not.toHaveBeenCalled();
  });

  it("removes the friendship whoever asked", async () => {
    await profileService.removeFriendship(5, "jane");
    const { where } = Friendship.destroy.mock.calls[0][0];
    expect(Object.getOwnPropertySymbols(where)).toHaveLength(1);
  });
});

describe("avatar", () => {
  it("uploads the avatar in the user's folder, then deletes the old one", async () => {
    User.findByPk.mockResolvedValue({ id: 3, avatar: "3/avatar_old.jpg" });
    const result = await profileService.setAvatar(3, {
      buffer: Buffer.from("x"),
    });
    expect(uploadFileToS3).toHaveBeenCalledWith(
      "avatar_uuid.jpg",
      expect.objectContaining({ mimetype: "image/jpeg" }),
      "users",
      3,
    );
    expect(User.update).toHaveBeenCalledWith(
      { avatar: "3/avatar_uuid.jpg" },
      { where: { id: 3 } },
    );
    expect(deleteFileFromS3).toHaveBeenCalledWith("3/avatar_old.jpg", "users");
    expect(result).toEqual({ avatarUrl: "https://signed/3/avatar_uuid.jpg" });
  });

  it("never deletes a file of another folder", async () => {
    User.findByPk.mockResolvedValue({ id: 3, avatar: "4/avatar.jpg" });
    await profileService.removeAvatar(3);
    expect(User.update).toHaveBeenCalledWith(
      { avatar: null },
      { where: { id: 3 } },
    );
    expect(deleteFileFromS3).not.toHaveBeenCalled();
  });

  it("refuses a file that is not a picture", async () => {
    createAvatarImage.mockRejectedValueOnce(new Error("bad"));
    await expect(
      profileService.setAvatar(3, { buffer: Buffer.from("x") }),
    ).rejects.toMatchObject({ status: 400 });
    expect(uploadFileToS3).not.toHaveBeenCalled();
  });
});

describe("cover", () => {
  it("uploads the cover in the user's folder, then deletes the old one", async () => {
    User.findByPk.mockResolvedValue({ id: 3, cover: "3/cover_old.jpg" });
    const result = await profileService.setCover(3, {
      buffer: Buffer.from("x"),
    });
    expect(uploadFileToS3).toHaveBeenCalledWith(
      "cover_uuid_light.jpg",
      { buffer: Buffer.from("jpg"), mimetype: "image/jpeg" },
      "users",
      3,
    );
    expect(User.update).toHaveBeenCalledWith(
      { cover: "3/cover_uuid_light.jpg" },
      { where: { id: 3 } },
    );
    expect(deleteFileFromS3).toHaveBeenCalledWith("3/cover_old.jpg", "users");
    expect(result).toEqual({
      cover: {
        type: "image",
        url: "https://s3/3/cover_uuid_light.jpg",
        tone: "light",
      },
    });
  });

  it("removes the cover and its file", async () => {
    User.findByPk.mockResolvedValue({ id: 3, cover: "3/cover_old.jpg" });
    await expect(profileService.removeCover(3)).resolves.toEqual({
      cover: null,
    });
    expect(User.update).toHaveBeenCalledWith(
      { cover: null },
      { where: { id: 3 } },
    );
    expect(deleteFileFromS3).toHaveBeenCalledWith("3/cover_old.jpg", "users");
  });

  it("never deletes a file of another folder", async () => {
    User.findByPk.mockResolvedValue({ id: 3, cover: "4/cover.jpg" });
    await profileService.removeCover(3);
    expect(deleteFileFromS3).not.toHaveBeenCalled();
  });

  it("sets a preset, a colour or a gradient, deleting the old picture", async () => {
    User.findByPk.mockResolvedValue({ id: 3, cover: "3/cover_old.jpg" });
    await expect(
      profileService.setCoverStyle(3, { type: "preset", preset: "velvet" }),
    ).resolves.toEqual({ cover: { type: "preset", preset: "velvet" } });
    expect(User.update).toHaveBeenCalledWith(
      { cover: "preset:velvet" },
      { where: { id: 3 } },
    );
    expect(deleteFileFromS3).toHaveBeenCalledWith("3/cover_old.jpg", "users");

    User.findByPk.mockResolvedValue({ id: 3, cover: "preset:velvet" });
    deleteFileFromS3.mockClear();
    await expect(
      profileService.setCoverStyle(3, {
        type: "gradient",
        colors: ["#AA0000", "#000000"],
      }),
    ).resolves.toEqual({
      cover: { type: "gradient", colors: ["#aa0000", "#000000"] },
    });
    // A preset is no file
    expect(deleteFileFromS3).not.toHaveBeenCalled();
  });

  it("refuses an unknown background", async () => {
    await expect(
      profileService.setCoverStyle(3, { type: "preset", preset: "nope" }),
    ).rejects.toMatchObject({ status: 400 });
    expect(User.update).not.toHaveBeenCalled();
  });

  it("refuses a file that is not a picture", async () => {
    createCoverImage.mockRejectedValueOnce(new Error("bad"));
    await expect(
      profileService.setCover(3, { buffer: Buffer.from("x") }),
    ).rejects.toMatchObject({ status: 400 });
    expect(uploadFileToS3).not.toHaveBeenCalled();
  });
});

describe("own pictures", () => {
  it("withdraws a pending picture of the user only", async () => {
    pictureService.deletePendingPictureOf.mockResolvedValue(false);
    await expect(
      profileService.deleteOwnPendingPicture(5, 12),
    ).rejects.toMatchObject({ status: 404 });
    expect(pictureService.deletePendingPictureOf).toHaveBeenCalledWith(5, 12);
  });
});

describe("privacy settings", () => {
  const janeWith = (settings) => ({
    ...JANE,
    profilSettings: JSON.stringify(settings),
  });
  const FRIENDS = { status: "accepted", requesterId: 5, addresseeId: 3 };

  it.each([
    ["everyone", GUEST, null, true],
    ["members", GUEST, null, false],
    ["members", MEMBER, null, true],
    ["friends", MEMBER, null, false],
    ["friends", MEMBER, FRIENDS, true],
  ])(
    "a profile open to %s, seen by %o (friendship %o): %p",
    async (profileVisibility, viewer, friendship, visible) => {
      User.findOne.mockResolvedValue(janeWith({ profileVisibility }));
      Friendship.findOne.mockResolvedValue(friendship);
      const profile = await profileService.getProfile(viewer, "jane");
      expect(profile.visibility.profile).toBe(visible);
      expect(profile.counts === null).toBe(!visible);
      // The name and avatar always show, to ask to be friends
      expect(profile.user.username).toBe("jane");
    },
  );

  it("always shows everything on one's own profile", async () => {
    User.findOne.mockResolvedValue(
      janeWith({
        profileVisibility: "friends",
        activityVisibility: "nobody",
        showFollowing: false,
      }),
    );
    const profile = await profileService.getProfile(
      { userId: 3, isMember: true },
      "jane",
    );
    expect(profile.visibility).toEqual({
      profile: true,
      activity: true,
      following: true,
      favorites: true,
    });
  });

  it("refuses the activity hidden from the viewer", async () => {
    User.findOne.mockResolvedValue(janeWith({ activityVisibility: "nobody" }));
    await expect(
      profileService.getActivity(MEMBER, "jane"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("refuses who the user follows when they hide it", async () => {
    User.findOne.mockResolvedValue(janeWith({ showFollowing: false }));
    await expect(
      profileService.getFollowing(MEMBER, "jane"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("leaves out of the activity what the user doesn't show", async () => {
    User.findOne.mockResolvedValue(
      janeWith({ activityUploads: false, activityFavorites: false }),
    );
    Friendship.findAll.mockResolvedValue([]);
    await profileService.getActivity(MEMBER, "jane");
    expect(pictureService.getPicturesOfUser).not.toHaveBeenCalled();
    expect(favoriteEventService.getLatest).not.toHaveBeenCalled();
  });

  it("leaves out the pictures with a tag the viewer muted", async () => {
    const { settingsService } = require("./settingsService.js");
    settingsService.contentFilterOf.mockResolvedValueOnce({
      hideAdult: false,
      mutedTags: ["rope"],
    });
    Friendship.findAll.mockResolvedValue([]);
    pictureService.getPicturesOfUser.mockResolvedValue([
      { id: 1, key: "a", tags: '["Rope"]', createdAt: "2026-03-01" },
      { id: 2, key: "b", tags: '["Wax"]', createdAt: "2026-03-01" },
    ]);
    const activity = await profileService.getActivity(MEMBER, "jane");
    expect(activity[0].pictures.map((p) => p.id)).toEqual([2]);
  });

  it.each([
    ["nobody", null, false],
    ["following", null, false],
    ["following", { id: 1 }, true],
    ["everyone", null, true],
  ])(
    "friend requests from %s (jane follows the viewer: %o): %p",
    async (friendRequests, follow, accepted) => {
      const { notificationService } = require("./notificationService.js");
      User.findOne.mockResolvedValue(janeWith({ friendRequests }));
      Friendship.findOne.mockResolvedValue(null);
      Follow.findOne.mockResolvedValue(follow);
      Friendship.create.mockImplementation(async (data) => data);
      const request = profileService.requestFriendship(5, "jane");
      if (accepted) {
        await expect(request).resolves.toEqual({ friendship: "requested" });
        expect(notificationService.friendRequest).toHaveBeenCalledWith(3, 5);
      } else {
        await expect(request).rejects.toMatchObject({ status: 403 });
        expect(Friendship.create).not.toHaveBeenCalled();
      }
    },
  );
});

describe("tags of own pictures", () => {
  const { tagService } = require("./tagService.js");
  const { knownTagsOf } = require("./profileService.js");

  beforeEach(() =>
    tagService.getTags.mockResolvedValue([
      { id: 1, tag: "Rope" },
      { id: 2, tag: "Red light" },
    ]),
  );

  it("keeps known tags only, spelled as in the list, without duplicates", async () => {
    expect(await knownTagsOf([" rope ", "ROPE", "", "red light"])).toEqual([
      "Rope",
      "Red light",
    ]);
  });

  it("always knows the participants tags", async () => {
    expect(await knownTagsOf(["fff+", "Rope"])).toEqual(["FFF+", "Rope"]);
  });

  it.each([
    ["not a list", "rope"],
    ["not strings", [1]],
    ["unknown", ["Rope", "Blue"]],
    ["too many", Array.from({ length: 21 }, (_, i) => `tag${i}`)],
  ])("refuses tags %s", async (_, tags) => {
    await expect(knownTagsOf(tags)).rejects.toMatchObject({ status: 400 });
  });

  it("saves the suggested tags of a pending picture of the user", async () => {
    pictureService.updatePendingPictureOfUser.mockResolvedValue(true);
    await expect(
      profileService.updateOwnPendingPicture(5, 12, { tags: ["mf", "rope"] }),
    ).resolves.toEqual({ id: 12, tags: ["MF", "Rope"] });
    expect(pictureService.updatePendingPictureOfUser).toHaveBeenCalledWith(
      5,
      12,
      { tags: ["MF", "Rope"], isAdult: undefined },
    );
  });

  it("saves the 18+ flag of a pending picture", async () => {
    pictureService.updatePendingPictureOfUser.mockResolvedValue(true);
    await expect(
      profileService.updateOwnPendingPicture(5, 12, {
        tags: ["F"],
        isAdult: true,
      }),
    ).resolves.toEqual({ id: 12, tags: ["F"], adult_content: true });
    expect(pictureService.updatePendingPictureOfUser).toHaveBeenCalledWith(
      5,
      12,
      { tags: ["F"], isAdult: true },
    );
  });

  it("refuses an 18+ flag that is not a boolean", async () => {
    await expect(
      profileService.updateOwnPendingPicture(5, 12, {
        tags: [],
        isAdult: "yes",
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(pictureService.updatePendingPictureOfUser).not.toHaveBeenCalled();
  });

  it("answers 404 for a picture not waiting for moderation", async () => {
    pictureService.updatePendingPictureOfUser.mockResolvedValue(false);
    await expect(
      profileService.updateOwnPendingPicture(5, 12, { tags: ["MF"] }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it.each([
    ["none", ["Rope"]],
    ["two", ["MF", "FF", "Rope"]],
  ])("refuses %s participants tag, saving nothing", async (_, tags) => {
    await expect(
      profileService.updateOwnPendingPicture(5, 12, { tags }),
    ).rejects.toMatchObject({ status: 400 });
    expect(pictureService.updatePendingPictureOfUser).not.toHaveBeenCalled();
  });

  it("saves nothing with an unknown tag", async () => {
    await expect(
      profileService.updateOwnPendingPicture(5, 12, { tags: ["Blue"] }),
    ).rejects.toMatchObject({ status: 400 });
    expect(pictureService.updatePendingPictureOfUser).not.toHaveBeenCalled();
  });
});

describe("putting a picture offline", () => {
  it("puts an online picture of the user offline", async () => {
    pictureService.putPictureOfUserOffline.mockResolvedValue(true);
    await expect(profileService.putOwnPictureOffline(5, 12)).resolves.toEqual({
      id: 12,
      offline: true,
    });
    expect(pictureService.putPictureOfUserOffline).toHaveBeenCalledWith(5, 12);
  });

  it("answers 404 when the user has no such picture online", async () => {
    pictureService.putPictureOfUserOffline.mockResolvedValue(false);
    await expect(
      profileService.putOwnPictureOffline(5, 12),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("blocking", () => {
  // Jane (3) blocked the member (5)
  const JANE_BLOCKED_MEMBER = { blockerId: 3, blockedId: 5 };
  // The member (5) blocked Jane (3)
  const MEMBER_BLOCKED_JANE = { blockerId: 5, blockedId: 3 };

  it("blocks a user, and ends the follows and the friendship both ways", async () => {
    await expect(profileService.block(5, "jane")).resolves.toEqual({
      isBlocked: true,
    });
    expect(Block.findOrCreate).toHaveBeenCalledWith({
      where: { blockerId: 5, blockedId: 3 },
    });
    expect(Follow.destroy.mock.calls[0][0].where).toBeDefined();
    expect(Friendship.destroy).toHaveBeenCalled();
    // Their collections are no longer shared with each other
    expect(
      Collection.update.mock.calls.map(([, options]) => options.where.userId),
    ).toEqual([5, 3]);
  });

  it("can't block oneself", async () => {
    await expect(profileService.block(3, "jane")).rejects.toBeInstanceOf(
      ProfileError,
    );
    expect(Block.findOrCreate).not.toHaveBeenCalled();
  });

  it("unblocks", async () => {
    await profileService.unblock(5, "jane");
    expect(Block.destroy).toHaveBeenCalledWith({
      where: { blockerId: 5, blockedId: 3 },
    });
  });

  it("hides the profile from a user one blocked (404)", async () => {
    Block.findAll.mockResolvedValue([JANE_BLOCKED_MEMBER]);
    await expect(
      profileService.getProfile(MEMBER, "jane"),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      profileService.getActivity(MEMBER, "jane"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("shows nothing but the unblock to the blocker", async () => {
    Block.findAll.mockResolvedValue([MEMBER_BLOCKED_JANE]);
    const profile = await profileService.getProfile(MEMBER, "jane");
    expect(profile.visibility.profile).toBe(false);
    expect(profile.counts).toBeNull();
    expect(profile.relation).toMatchObject({
      isBlocked: true,
      canRequestFriendship: false,
    });
  });

  it.each([
    ["Jane blocked the member", JANE_BLOCKED_MEMBER, 404],
    ["the member blocked Jane", MEMBER_BLOCKED_JANE, 403],
  ])("can't follow nor ask to be friends when %s", async (_, block, status) => {
    Block.findAll.mockResolvedValue([block]);
    await expect(profileService.follow(5, "jane")).rejects.toMatchObject({
      status,
    });
    await expect(
      profileService.requestFriendship(5, "jane"),
    ).rejects.toMatchObject({ status });
    expect(Follow.findOrCreate).not.toHaveBeenCalled();
    expect(Friendship.create).not.toHaveBeenCalled();
  });

  it("lists the users one blocked, the latest first", async () => {
    Block.findAll.mockResolvedValue([{ blockedId: 9 }, { blockedId: 8 }]);
    User.findAll.mockResolvedValue([
      { id: 8, username: "bob" },
      { id: 9, username: "eve" },
    ]);
    const users = await profileService.getBlocked(5);
    expect(users.map((user) => user.username)).toEqual(["eve", "bob"]);
    expect(Block.findAll.mock.calls[0][0]).toMatchObject({
      where: { blockerId: 5 },
    });
  });
});

describe("lists of other profiles", () => {
  beforeEach(() => {
    Follow.findAll.mockResolvedValue([
      { followingId: 9 },
      { followingId: 8 },
      { followingId: 7 },
    ]);
    User.findAll.mockResolvedValue([
      { id: 7, username: "ann", profilSettings: "{}" },
      { id: 8, username: "bob", profilSettings: '{"listed":false}' },
      { id: 9, username: "eve", profilSettings: "{}" },
    ]);
  });

  it("leaves out the users who don't want to be listed, and the blocked ones", async () => {
    // Eve (9) blocked the viewer (5)
    Block.findAll.mockResolvedValue([{ blockerId: 9, blockedId: 5 }]);
    const users = await profileService.getFollowing(MEMBER, "jane");
    expect(users.map((user) => user.username)).toEqual(["ann"]);
  });

  it("shows a user who isn't listed to themselves", async () => {
    const users = await profileService.getFollowing(
      { userId: 8, isMember: true },
      "jane",
    );
    expect(users.map((user) => user.username)).toEqual(["eve", "bob", "ann"]);
  });

  it("shows one's own list in full", async () => {
    const users = await profileService.getFollowing(
      { userId: 3, isMember: true },
      "jane",
    );
    expect(users.map((user) => user.username)).toEqual(["eve", "bob", "ann"]);
  });
});

describe("last online and favorites", () => {
  const janeWith = (settings, extra = {}) => ({
    ...JANE,
    profilSettings: JSON.stringify(settings),
    ...extra,
  });
  const FRIENDS = { status: "accepted", requesterId: 5, addresseeId: 3 };

  it.each([
    ["everyone", null, "2026-03-04"],
    ["friends", null, null],
    ["friends", FRIENDS, "2026-03-04"],
    ["nobody", FRIENDS, null],
  ])(
    "shows the day of the last visit to %s (friendship %o): %p",
    async (lastOnlineVisibility, friendship, expected) => {
      User.findOne.mockResolvedValue(
        janeWith(
          { lastOnlineVisibility },
          { last_login: "2026-03-04T21:30:00.000Z" },
        ),
      );
      Friendship.findOne.mockResolvedValue(friendship);
      const profile = await profileService.getProfile(MEMBER, "jane");
      expect(profile.user.lastOnline).toBe(expected);
    },
  );

  it("hides the favorites by default", async () => {
    User.findOne.mockResolvedValue(janeWith({}));
    const profile = await profileService.getProfile(MEMBER, "jane");
    expect(profile.visibility.favorites).toBe(false);
    await expect(
      profileService.getFavorites(MEMBER, "jane"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("lists the favorites the user shows, the latest first, filtered for the viewer", async () => {
    User.findOne
      .mockResolvedValueOnce(janeWith({ favoritesVisibility: "everyone" }))
      .mockResolvedValueOnce({ id: 3, favorites: [10, 11, 12] });
    pictureService.getOnlinePicturesByIds.mockResolvedValue([
      { id: 10, key: "a", userId: 1 },
      { id: 11, key: "b", userId: 4 },
      { id: 12, key: "c", userId: 1 },
    ]);
    settingsService.contentFilterOf.mockResolvedValueOnce({
      hideAdult: false,
      mutedTags: [],
      hiddenUserIds: [4],
    });
    const pictures = await profileService.getFavorites(MEMBER, "jane");
    expect(pictureService.getOnlinePicturesByIds).toHaveBeenCalledWith(
      [12, 11, 10],
      { includeAdult: true },
    );
    expect(pictures.map((picture) => picture.id)).toEqual([12, 10]);
  });
});
