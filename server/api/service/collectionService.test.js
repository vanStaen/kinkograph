/**
 * @jest-environment node
 */
// uuid v14 is ESM only
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/Collection.js", () => ({
  Collection: { findOne: jest.fn(), findAll: jest.fn(), update: jest.fn() },
}));
jest.mock("../../models/User.js", () => ({
  User: { findOne: jest.fn(), findAll: jest.fn() },
}));
jest.mock("../../models/Block.js", () => ({
  Block: { findAll: jest.fn() },
}));
jest.mock("./notificationService.js", () => ({
  notificationService: { collectionInvite: jest.fn() },
}));
jest.mock("../../helpers/avatar.js", () => ({
  avatarUrlOf: jest.fn(async (user) => (user.avatar ? "avatar-url" : null)),
}));

const { Collection } = require("../../models/Collection.js");
const { User } = require("../../models/User.js");
const { Block } = require("../../models/Block.js");
const { notificationService } = require("./notificationService.js");
const {
  collectionService,
  CollectionError,
  MAX_COLLABORATORS,
} = require("./collectionService.js");

const collection = (overrides = {}) => ({
  id: 9,
  uuid: "c0ffee",
  title: "Mine",
  desc: null,
  pictures: [1, 2],
  sharedWith: [5],
  private: false,
  archived: false,
  userId: 3,
  ...overrides,
});

const OWNER = { userId: 3, isAdmin: false };
const SHARED = { userId: 5, isAdmin: false };
const STRANGER = { userId: 8, isAdmin: false };
const GUEST = { userId: "guest", isAdmin: false };
const ADMIN = { userId: 1, isAdmin: true };

beforeEach(() => {
  jest.clearAllMocks();
  Collection.findOne.mockReset();
  Collection.update.mockResolvedValue([1]);
  User.findAll.mockResolvedValue([]);
  Block.findAll.mockResolvedValue([]);
});

const USERS = {
  3: { id: 3, username: "owner", firstname: "Olga", lastname: null },
  5: { id: 5, username: "friend", firstname: null, lastname: null },
  6: { id: 6, username: "other", firstname: null, lastname: null },
};

describe("getCollectionByUuid (share link)", () => {
  it("is open to anyone with the link, without the owner's data", async () => {
    Collection.findOne.mockResolvedValue(collection());
    const result = await collectionService.getCollectionByUuid(GUEST, "c0ffee");
    expect(result).toEqual({
      id: 9,
      uuid: "c0ffee",
      title: "Mine",
      desc: null,
      pictures: [1, 2],
    });
  });

  it("opens every collection, even one made private before", async () => {
    Collection.findOne.mockResolvedValue(collection({ private: true }));
    await expect(
      collectionService.getCollectionByUuid(STRANGER, "c0ffee"),
    ).resolves.toMatchObject({ id: 9 });
    await expect(
      collectionService.getCollectionByUuid(SHARED, "c0ffee"),
    ).resolves.toMatchObject({ id: 9 });
    await expect(
      collectionService.getCollectionByUuid(OWNER, "c0ffee"),
    ).resolves.toMatchObject({ sharedWith: [5] });
  });
});

describe("getCollectionById", () => {
  it("is only for the owner, the users it is shared with and admins", async () => {
    Collection.findOne.mockResolvedValue(collection());
    await expect(
      collectionService.getCollectionById(STRANGER, 9),
    ).resolves.toBeNull();
    await expect(
      collectionService.getCollectionById(GUEST, 9),
    ).resolves.toBeNull();
    // A collaborator sees who else it is shared with, not a stranger
    await expect(
      collectionService.getCollectionById(SHARED, 9),
    ).resolves.toMatchObject({ userId: 3, sharedWith: [5] });
    await expect(
      collectionService.getCollectionById(OWNER, 9),
    ).resolves.toMatchObject({ userId: 3 });
    await expect(
      collectionService.getCollectionById(ADMIN, 9),
    ).resolves.toMatchObject({ userId: 3 });
  });

  it("answers null for an unknown collection", async () => {
    Collection.findOne.mockResolvedValue(null);
    await expect(
      collectionService.getCollectionById(OWNER, 99),
    ).resolves.toBeNull();
  });
});

describe("getCollections", () => {
  it("lists the own collections and the shared ones, with their people", async () => {
    Collection.findAll.mockResolvedValue([
      collection({ id: 10, userId: 5, sharedWith: [3, 6] }),
      collection({ id: 9, userId: 3, sharedWith: [5] }),
    ]);
    User.findAll.mockResolvedValue([USERS[3], USERS[5], USERS[6]]);
    const [shared, own] = await collectionService.getCollections(3);
    expect(shared).toMatchObject({
      id: 10,
      isOwner: false,
      owner: { id: 5, username: "friend" },
      collaborators: [
        { id: 3, username: "owner" },
        { id: 6, username: "other" },
      ],
    });
    expect(own).toMatchObject({
      id: 9,
      isOwner: true,
      owner: { id: 3 },
      collaborators: [{ id: 5 }],
    });
  });

  it("leaves out the archived (unknown) users", async () => {
    Collection.findAll.mockResolvedValue([collection({ sharedWith: [5, 6] })]);
    User.findAll.mockResolvedValue([USERS[3], USERS[5]]);
    const [own] = await collectionService.getCollections(3);
    expect(own.collaborators.map((user) => user.id)).toEqual([5]);
  });
});

describe("shareWith", () => {
  beforeEach(() => {
    User.findOne.mockImplementation(async ({ where }) => USERS[where.id]);
  });

  it("invites any user (pending), and tells them", async () => {
    Collection.findOne
      .mockResolvedValueOnce(collection({ sharedWith: [] }))
      .mockResolvedValueOnce(collection({ sharedWith: [], pendingWith: [6] }));
    User.findAll.mockResolvedValue([USERS[3], USERS[6]]);
    const result = await collectionService.shareWith(3, 9, 6);
    expect(Collection.update).toHaveBeenCalledTimes(1);
    const [changes, { where }] = Collection.update.mock.calls[0];
    expect(Object.keys(changes)).toEqual(["pendingWith"]);
    expect(where.id).toBe(9);
    expect(notificationService.collectionInvite).toHaveBeenCalledWith(
      6,
      3,
      "Mine",
    );
    expect(result).toMatchObject({
      isOwner: true,
      collaborators: [],
      pending: [{ id: 6, username: "other" }],
    });
  });

  it("counts the invited people in the limit", async () => {
    Collection.findOne.mockResolvedValue(
      collection({
        sharedWith: [100],
        pendingWith: Array.from(
          { length: MAX_COLLABORATORS - 1 },
          (_, i) => 200 + i,
        ),
      }),
    );
    await expect(collectionService.shareWith(3, 9, 6)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("never with a user blocked either way, nor an unknown one", async () => {
    Collection.findOne.mockResolvedValue(collection({ sharedWith: [] }));
    Block.findAll.mockResolvedValue([{ blockerId: 6, blockedId: 3 }]);
    await expect(collectionService.shareWith(3, 9, 6)).rejects.toMatchObject({
      status: 404,
    });
    Block.findAll.mockResolvedValue([]);
    await expect(collectionService.shareWith(3, 9, 99)).rejects.toMatchObject({
      status: 404,
    });
    expect(Collection.update).not.toHaveBeenCalled();
  });

  it("only by the owner", async () => {
    Collection.findOne.mockResolvedValue(collection());
    await expect(collectionService.shareWith(5, 9, 6)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("never with oneself, nor past the limit", async () => {
    Collection.findOne.mockResolvedValue(collection({ sharedWith: [] }));
    await expect(collectionService.shareWith(3, 9, 3)).rejects.toBeInstanceOf(
      CollectionError,
    );
    Collection.findOne.mockResolvedValue(
      collection({
        sharedWith: Array.from(
          { length: MAX_COLLABORATORS },
          (_, i) => 100 + i,
        ),
      }),
    );
    await expect(collectionService.shareWith(3, 9, 6)).rejects.toMatchObject({
      status: 400,
    });
    expect(Collection.update).not.toHaveBeenCalled();
  });

  it("changes nothing when already shared or invited", async () => {
    Collection.findOne.mockResolvedValue(collection({ pendingWith: [6] }));
    await collectionService.shareWith(3, 9, 5);
    await collectionService.shareWith(3, 9, 6);
    expect(Collection.update).not.toHaveBeenCalled();
    expect(notificationService.collectionInvite).not.toHaveBeenCalled();
  });
});

describe("invitations", () => {
  it("are listed to the invited user, without who else is invited", async () => {
    Collection.findAll.mockResolvedValue([
      collection({ sharedWith: [], pendingWith: [5, 6] }),
    ]);
    User.findAll.mockResolvedValue([USERS[3]]);
    const [invitation] = await collectionService.getCollections(5);
    expect(invitation).toMatchObject({
      id: 9,
      title: "Mine",
      isOwner: false,
      isPending: true,
      owner: { username: "owner" },
    });
    expect(invitation).not.toHaveProperty("pending");
    expect(invitation).not.toHaveProperty("pendingWith");
  });

  it("are accepted: the user joins the people it is shared with", async () => {
    Collection.findOne
      .mockResolvedValueOnce(collection({ sharedWith: [], pendingWith: [5] }))
      .mockResolvedValueOnce(collection({ sharedWith: [5], pendingWith: [] }));
    const joined = await collectionService.acceptInvitation(5, 9);
    const [changes, { where }] = Collection.update.mock.calls[0];
    expect(Object.keys(changes).sort()).toEqual(["pendingWith", "sharedWith"]);
    expect(where.id).toBe(9);
    expect(joined).toMatchObject({ isOwner: false, isPending: false });
  });

  it("can't be accepted once cancelled", async () => {
    Collection.findOne.mockResolvedValue(collection({ pendingWith: [5] }));
    // The owner cancelled it between the read and the update
    Collection.update.mockResolvedValue([0]);
    await expect(
      collectionService.acceptInvitation(5, 9),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("can only be accepted or declined by the invited user", async () => {
    Collection.findOne.mockResolvedValue(collection({ pendingWith: [5] }));
    await expect(
      collectionService.acceptInvitation(6, 9),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      collectionService.declineInvitation(6, 9),
    ).rejects.toMatchObject({ status: 404 });
    expect(Collection.update).not.toHaveBeenCalled();
  });

  it("are declined", async () => {
    Collection.findOne.mockResolvedValue(collection({ pendingWith: [5] }));
    await expect(collectionService.declineInvitation(5, 9)).resolves.toBeNull();
    expect(Object.keys(Collection.update.mock.calls[0][0])).toEqual([
      "pendingWith",
    ]);
  });

  it("don't let the invited user change the pictures yet", async () => {
    Collection.findOne.mockResolvedValue(
      collection({ sharedWith: [], pendingWith: [5] }),
    );
    await expect(collectionService.addPicture(5, 9, 7)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("are cancelled by the owner", async () => {
    Collection.findOne.mockResolvedValue(collection({ pendingWith: [6] }));
    await collectionService.unshare(3, 9, 6);
    expect(Object.keys(Collection.update.mock.calls[0][0]).sort()).toEqual([
      "pendingWith",
      "sharedWith",
    ]);
  });
});

describe("unshare", () => {
  it("lets the owner remove a collaborator", async () => {
    Collection.findOne.mockResolvedValue(collection());
    await expect(collectionService.unshare(3, 9, 5)).resolves.toMatchObject({
      id: 9,
    });
    expect(Collection.update).toHaveBeenCalled();
  });

  it("lets a collaborator leave", async () => {
    Collection.findOne.mockResolvedValue(collection());
    await expect(collectionService.unshare(5, 9, 5)).resolves.toBeNull();
    expect(Collection.update).toHaveBeenCalled();
  });

  it("does not let a collaborator remove someone else", async () => {
    Collection.findOne.mockResolvedValue(collection({ sharedWith: [5, 6] }));
    await expect(collectionService.unshare(5, 9, 6)).rejects.toMatchObject({
      status: 403,
    });
    expect(Collection.update).not.toHaveBeenCalled();
  });
});

describe("pictures", () => {
  it("can be added and removed by the owner and the collaborators", async () => {
    Collection.findOne.mockResolvedValue(collection({ pictures: [1, 2, 7] }));
    await expect(collectionService.addPicture(5, 9, 7)).resolves.toEqual({
      pictures: [1, 2, 7],
    });
    await expect(collectionService.removePicture(3, 9, 7)).resolves.toEqual({
      pictures: [1, 2, 7],
    });
    expect(Collection.update).toHaveBeenCalledTimes(2);
  });

  it("not by a stranger (404), nor with an invalid id", async () => {
    Collection.findOne.mockResolvedValue(collection());
    await expect(collectionService.addPicture(8, 9, 7)).rejects.toMatchObject({
      status: 404,
    });
    await expect(collectionService.addPicture(3, 9, "x")).rejects.toMatchObject(
      { status: 400 },
    );
    expect(Collection.update).not.toHaveBeenCalled();
  });
});

describe("updateCollection", () => {
  it("never changes who it is shared with", async () => {
    Collection.update.mockResolvedValue([1, [collection()]]);
    await collectionService.updateCollection(3, 9, {
      input: { title: "New", sharedWith: [6] },
    });
    expect(Collection.update.mock.calls[0][0]).toEqual({ title: "New" });
  });
});

describe("unshareBetween", () => {
  it("stops sharing the collections of each with the other", async () => {
    await collectionService.unshareBetween(3, 5);
    const owners = Collection.update.mock.calls.map(
      ([, options]) => options.where.userId,
    );
    expect(owners).toEqual([3, 5]);
  });
});

describe("searchUsers", () => {
  const found = (overrides) => ({
    firstname: null,
    lastname: null,
    avatar: null,
    profilSettings: "{}",
    ...overrides,
  });

  it("finds users by a part of their name, but the blocked ones", async () => {
    User.findAll.mockResolvedValue([
      found({ id: 5, username: "janet" }),
      found({ id: 6, username: "jane" }),
      found({ id: 7, username: "jane_blocked" }),
    ]);
    Block.findAll.mockResolvedValue([{ blockerId: 3, blockedId: 7 }]);
    const users = await collectionService.searchUsers(3, " jane ");
    // The exact username first
    expect(users.map((user) => user.username)).toEqual(["jane", "janet"]);
    expect(users[0]).toEqual({
      id: 6,
      username: "jane",
      firstname: null,
      lastname: null,
      avatarUrl: null,
    });
    const { where } = User.findAll.mock.calls[0][0];
    expect(where.id).toBeDefined();
  });

  it("finds the users who are not listed by their exact username only", async () => {
    const hidden = '{"listed":false}';
    User.findAll.mockResolvedValue([
      found({ id: 5, username: "janet", profilSettings: hidden }),
      found({ id: 6, username: "jane", profilSettings: hidden }),
    ]);
    const users = await collectionService.searchUsers(3, "JANE");
    expect(users.map((user) => user.username)).toEqual(["jane"]);
  });

  it("answers nothing to a too short search", async () => {
    await expect(collectionService.searchUsers(3, "j")).resolves.toEqual([]);
    await expect(collectionService.searchUsers(3, undefined)).resolves.toEqual(
      [],
    );
    expect(User.findAll).not.toHaveBeenCalled();
  });
});
