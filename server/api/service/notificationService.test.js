/**
 * @jest-environment node
 */
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/User.js", () => ({
  User: { findOne: jest.fn(), findAll: jest.fn() },
}));
jest.mock("../../models/Follow.js", () => ({ Follow: { findAll: jest.fn() } }));
jest.mock("../../models/Picture.js", () => ({
  Picture: { findAll: jest.fn() },
}));
jest.mock("../../models/Notification.js", () => ({
  Notification: { create: jest.fn(), destroy: jest.fn() },
}));
jest.mock("./mailService.js", () => ({
  mailService: { send: jest.fn(async () => true) },
}));

const { User } = require("../../models/User.js");
const { Follow } = require("../../models/Follow.js");
const { mailService } = require("./mailService.js");
const { Picture } = require("../../models/Picture.js");
const { Notification } = require("../../models/Notification.js");
const { notificationService } = require("./notificationService.js");

const account = (id, username, emailSettings = {}, extra = {}) => ({
  id,
  username,
  email: `${username}@example.com`,
  verifiedEmail: true,
  archived: false,
  emailSettings: JSON.stringify(emailSettings),
  profilSettings: "{}",
  ...extra,
});

const users = {};
beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(users).forEach((id) => delete users[id]);
  User.findOne.mockImplementation(async ({ where }) => users[where.id] ?? null);
  User.findAll.mockImplementation(async () => Object.values(users));
  Follow.findAll.mockResolvedValue([]);
});

describe("friend requests and followers", () => {
  it("emails a friend request (on by default)", async () => {
    users[3] = account(3, "jane");
    users[5] = account(5, "bob", {}, { firstname: "Bob" });
    await expect(notificationService.friendRequest(3, 5)).resolves.toBe(true);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "friendRequest",
      expect.objectContaining({ from: "Bob", username: "jane" }),
    );
  });

  it("tells about an invitation to a collection, in the app and by email", async () => {
    users[3] = account(3, "jane");
    users[5] = account(5, "bob", {}, { firstname: "Bob" });
    await expect(
      notificationService.collectionInvite(3, 5, "Rope"),
    ).resolves.toBe(true);
    expect(
      Notification.create.mock.calls.map(([row]) => ({
        userId: row.userId,
        kind: row.kind,
        data: JSON.parse(row.data),
      })),
    ).toEqual([
      {
        userId: 3,
        kind: "collectionInvite",
        data: { username: "bob", title: "Rope" },
      },
    ]);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "collectionInvite",
      expect.objectContaining({
        from: "Bob",
        username: "jane",
        title: "Rope",
        link: expect.stringContaining("/my-collections"),
      }),
    );
  });

  it("emails no invitation to a collection when turned off", async () => {
    users[3] = account(3, "jane", { collectionInvite: false });
    users[5] = account(5, "bob");
    await expect(
      notificationService.collectionInvite(3, 5, "Rope"),
    ).resolves.toBe(false);
    expect(mailService.send).not.toHaveBeenCalled();
  });

  it("emails no new follower unless asked (off by default)", async () => {
    users[3] = account(3, "jane");
    users[5] = account(5, "bob");
    await notificationService.newFollower(3, 5);
    expect(mailService.send).not.toHaveBeenCalled();
    users[3] = account(3, "jane", { newFollower: true });
    await notificationService.newFollower(3, 5);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "newFollower",
      expect.anything(),
    );
  });

  it.each([
    [{ verifiedEmail: false }],
    [{ archived: true }],
    [{ email: null }],
  ])("never emails an account with %p", async (extra) => {
    users[3] = account(3, "jane", {}, extra);
    users[5] = account(5, "bob");
    await expect(notificationService.friendRequest(3, 5)).resolves.toBe(false);
    expect(mailService.send).not.toHaveBeenCalled();
  });

  it("never throws", async () => {
    User.findOne.mockRejectedValue(new Error("db down"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(notificationService.friendRequest(3, 5)).resolves.toBe(false);
  });
});

describe("moderation, grouped", () => {
  it("sends one email for several pictures reviewed", async () => {
    users[7] = account(7, "jane");
    notificationService.pictureReviewed({ id: 1, userId: 7, tags: "[]" }, true);
    notificationService.pictureReviewed({ id: 2, userId: 7, tags: "[]" }, true);
    notificationService.pictureReviewed({ id: 3, userId: 7 }, false);
    await notificationService.flush();
    expect(mailService.send).toHaveBeenCalledTimes(1);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "picturesReviewed",
      expect.objectContaining({
        summary: "2 pictures were put online. 1 picture was refused.",
      }),
    );
  });

  it("tells the followers who want it, without their muted tags", async () => {
    users[7] = account(7, "jane", { moderation: false });
    users[8] = account(
      8,
      "bob",
      { followingUploads: true },
      { profilSettings: '{"mutedTags":["Rope"]}' },
    );
    users[9] = account(9, "eve");
    Follow.findAll.mockResolvedValue([
      { followerId: 8, followingId: 7 },
      { followerId: 9, followingId: 7 },
    ]);
    notificationService.pictureReviewed(
      { id: 1, userId: 7, tags: '["Rope"]' },
      true,
    );
    notificationService.pictureReviewed(
      { id: 2, userId: 7, tags: '["Wax"]' },
      true,
    );
    await notificationService.flush();
    // jane turned the moderation emails off, eve did not ask for these
    expect(mailService.send).toHaveBeenCalledTimes(1);
    expect(mailService.send).toHaveBeenCalledWith(
      "bob@example.com",
      "followingUploads",
      expect.objectContaining({ summary: "jane: 1 picture" }),
    );
  });
});

describe("in the app", () => {
  const notified = () =>
    Notification.create.mock.calls.map(([row]) => ({
      userId: row.userId,
      kind: row.kind,
      data: JSON.parse(row.data),
    }));

  it("shows a friend request and a new follower, even without the emails", async () => {
    users[3] = account(3, "jane", { friendRequest: false });
    users[5] = account(5, "bob");
    await notificationService.friendRequest(3, 5);
    await notificationService.newFollower(3, 5);
    expect(mailService.send).not.toHaveBeenCalled();
    expect(notified()).toEqual([
      { userId: 3, kind: "friendRequest", data: { username: "bob" } },
      { userId: 3, kind: "newFollower", data: { username: "bob" } },
    ]);
  });

  it("shows nothing the user turned off", async () => {
    users[3] = account(
      3,
      "jane",
      {},
      {
        profilSettings: '{"notifyFriendRequest":false}',
      },
    );
    users[5] = account(5, "bob");
    await notificationService.friendRequest(3, 5);
    expect(Notification.create).not.toHaveBeenCalled();
    // The email is still sent
    expect(mailService.send).toHaveBeenCalled();
  });

  it("shows the moderation and the new pictures of people followed", async () => {
    users[7] = account(7, "jane");
    users[8] = account(8, "bob");
    Follow.findAll.mockResolvedValue([{ followerId: 8, followingId: 7 }]);
    notificationService.pictureReviewed({ id: 1, userId: 7, tags: "[]" }, true);
    await notificationService.flush();
    expect(notified()).toEqual([
      { userId: 7, kind: "moderation", data: { online: 1, refused: 0 } },
      {
        userId: 8,
        kind: "followingUploads",
        data: { summary: "jane: 1 picture" },
      },
    ]);
    // Bob didn't ask for the email of new pictures
    expect(mailService.send).not.toHaveBeenCalledWith(
      "bob@example.com",
      expect.anything(),
      expect.anything(),
    );
  });

  it("tells a member the team answered", async () => {
    users[3] = account(3, "jane");
    await notificationService.contactReply(3);
    expect(notified()).toEqual([{ userId: 3, kind: "contactReply", data: {} }]);
  });
});

describe("pictures added to favorites", () => {
  beforeEach(() => {
    Picture.findAll.mockResolvedValue([
      { id: 1, userId: 7 },
      { id: 2, userId: 7 },
      // Bob's own picture doesn't count
      { id: 3, userId: 8 },
    ]);
  });

  it("emails at once (grouped) when the uploader asked for it", async () => {
    users[7] = account(7, "jane", { favorited: "instant" });
    await notificationService.picturesFavorited(8, [1, 2, 3]);
    await notificationService.flush();
    expect(mailService.send).toHaveBeenCalledTimes(1);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "picturesFavorited",
      expect.objectContaining({
        summary: "2 of your pictures were added to favorites.",
      }),
    );
    expect(Notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 7, kind: "favorited" }),
    );
  });

  it.each(["never", "daily"])(
    "sends no email at once when the uploader chose %s",
    async (favorited) => {
      users[7] = account(7, "jane", { favorited });
      await notificationService.picturesFavorited(8, [1, 2]);
      await notificationService.flush();
      expect(mailService.send).not.toHaveBeenCalled();
      // Still shown in the app
      expect(Notification.create).toHaveBeenCalled();
    },
  );
});
