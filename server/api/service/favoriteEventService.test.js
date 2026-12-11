/**
 * @jest-environment node
 */
// uuid v14 is ESM only (sequelize loads it)
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/FavoriteEvent.js", () => ({
  FavoriteEvent: {
    bulkCreate: jest.fn(),
    destroy: jest.fn(),
    findAll: jest.fn(),
  },
}));
jest.mock("./notificationService.js", () => ({
  notificationService: { picturesFavorited: jest.fn() },
}));

const { Op } = require("sequelize");
const { FavoriteEvent } = require("../../models/FavoriteEvent.js");
const {
  diffFavorites,
  favoriteEventService,
} = require("./favoriteEventService.js");

beforeEach(() => jest.clearAllMocks());

describe("diffFavorites", () => {
  it("tells the pictures added and removed", () => {
    expect(diffFavorites([1, 2, 3], [2, 3, 4, 5])).toEqual({
      added: [4, 5],
      removed: [1],
    });
  });

  it("reads missing lists as empty, and ignores what is not an id", () => {
    expect(diffFavorites(null, [1, 1, "x"])).toEqual({
      added: [1],
      removed: [],
    });
  });
});

describe("favoriteEventService.recordChanges", () => {
  it("dates the pictures added, and forgets the ones removed", async () => {
    await favoriteEventService.recordChanges(3, [1, 2], [2, 7]);
    expect(FavoriteEvent.bulkCreate).toHaveBeenCalledWith(
      [{ userId: 3, pictureId: 7 }],
      { ignoreDuplicates: true },
    );
    expect(FavoriteEvent.destroy).toHaveBeenCalledWith({
      where: { userId: 3, pictureId: { [Op.in]: [1] } },
    });
  });

  it("does nothing when the favorites did not change", async () => {
    await favoriteEventService.recordChanges(3, [1, 2], [2, 1]);
    expect(FavoriteEvent.bulkCreate).not.toHaveBeenCalled();
    expect(FavoriteEvent.destroy).not.toHaveBeenCalled();
  });

  it("never fails the saving of the favorites", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    FavoriteEvent.bulkCreate.mockRejectedValue(new Error("db down"));
    await expect(
      favoriteEventService.recordChanges(3, [], [1]),
    ).resolves.toBeUndefined();
    spy.mockRestore();
  });
});
