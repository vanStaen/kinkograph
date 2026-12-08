/**
 * @jest-environment node
 */
// uuid v14 is ESM only
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/Collection.js", () => ({
  Collection: { findOne: jest.fn() },
}));

const { Collection } = require("../../models/Collection.js");
const { collectionService } = require("./collectionService.js");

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

beforeEach(() => Collection.findOne.mockReset());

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

  it("hides a private collection from strangers", async () => {
    Collection.findOne.mockResolvedValue(collection({ private: true }));
    await expect(
      collectionService.getCollectionByUuid(STRANGER, "c0ffee"),
    ).resolves.toBeNull();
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
    await expect(
      collectionService.getCollectionById(SHARED, 9),
    ).resolves.not.toHaveProperty("sharedWith");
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
