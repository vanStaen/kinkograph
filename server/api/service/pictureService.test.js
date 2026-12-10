/**
 * @jest-environment node
 */
// uuid v14 (used by sequelize) is ESM only
jest.mock("uuid", () => ({ v4: () => "uuid" }));
const { Op } = require("sequelize");

jest.mock("../../models/Picture.js", () => ({
  Picture: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findAndCountAll: jest.fn(),
    update: jest.fn(),
  },
}));
jest.mock("../../helpers/createFingerPrintImage.js", () => ({}));
jest.mock("../../helpers/S3/deleteFileFromS3.js", () => ({}));

const { Picture } = require("../../models/Picture.js");
const {
  applyTagChanges,
  buildManagedWhere,
  buildWhere,
  pictureService,
} = require("./pictureService.js");

beforeEach(() => jest.clearAllMocks());

describe("buildManagedWhere", () => {
  it("only keeps tagged pictures still online without filters", () => {
    expect(buildManagedWhere({})).toEqual({
      [Op.and]: [{ tags_missing: false, offline: false }],
    });
  });

  it("filters by tag", () => {
    expect(buildManagedWhere({ tag: "Rope" })[Op.and][1]).toEqual({
      tags: { [Op.like]: '%"Rope"%' },
    });
  });

  it("filters by 18+ flag, a missing flag counting as not 18+", () => {
    expect(buildManagedWhere({ adult: "yes" })[Op.and][1]).toEqual({
      adult_content: true,
    });
    expect(buildManagedWhere({ adult: "no" })[Op.and][1]).toEqual({
      adult_content: { [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }] },
    });
  });

  it("finds a single picture by id", () => {
    expect(buildManagedWhere({ id: 42 })[Op.and][1]).toEqual({ id: 42 });
  });
});

describe("applyTagChanges", () => {
  it("adds and removes tags, ignoring the case and duplicates", () => {
    expect(
      applyTagChanges(["Rope", "Latex"], ["rope", "Leather"], ["LATEX"]),
    ).toEqual(["Rope", "Leather"]);
  });
});

describe("getManagedPictures", () => {
  it("asks for one page of light columns, newest first", async () => {
    Picture.findAndCountAll.mockResolvedValue({ rows: [{ id: 1 }], count: 7 });
    const result = await pictureService.getManagedPictures({}, 48, 96);
    expect(result).toEqual({ pictures: [{ id: 1 }], total: 7 });
    const query = Picture.findAndCountAll.mock.calls[0][0];
    expect(query).toMatchObject({ limit: 48, offset: 96 });
    expect(query.order).toEqual([["id", "DESC"]]);
    expect(query.attributes).not.toContain("fingerprint");
  });
});

describe("bulkUpdatePictures", () => {
  it("changes the tags and the flag of every picture", async () => {
    Picture.findAll.mockResolvedValue([
      { id: 1, tags: '["Rope"]', adult_content: false },
      { id: 2, tags: '["Latex"]', adult_content: null },
    ]);
    const result = await pictureService.bulkUpdatePictures([1, 2], {
      addTags: ["Leather"],
      removeTags: ["Latex"],
      isAdult: true,
    });
    expect(Picture.update).toHaveBeenCalledWith(
      {
        tags: '["Rope","Leather"]',
        tags_missing: false,
        adult_content: true,
      },
      { where: { id: 1 } },
    );
    expect(result).toEqual([
      {
        id: 1,
        tags: '["Rope","Leather"]',
        adult_content: true,
        tags_missing: false,
      },
      { id: 2, tags: '["Leather"]', adult_content: true, tags_missing: false },
    ]);
  });

  it("sends a picture left without tags back to moderation", async () => {
    Picture.findAll.mockResolvedValue([
      { id: 3, tags: '["Rope"]', adult_content: true },
    ]);
    const [picture] = await pictureService.bulkUpdatePictures([3], {
      removeTags: ["Rope"],
    });
    expect(Picture.update).toHaveBeenCalledWith(
      { tags: "[]", tags_missing: true },
      { where: { id: 3 } },
    );
    expect(picture.tags_missing).toBe(true);
  });

  it("only touches the flag when no tag changes", async () => {
    Picture.findAll.mockResolvedValue([
      { id: 4, tags: '["Rope"]', adult_content: true },
    ]);
    await pictureService.bulkUpdatePictures([4], { isAdult: false });
    expect(Picture.update).toHaveBeenCalledWith(
      { adult_content: false },
      { where: { id: 4 } },
    );
  });
});

describe("buildWhere (gallery)", () => {
  it("leaves out the 18+ pictures and the muted tags of the viewer", () => {
    const where = buildWhere(false, ["Rope"], {
      hideAdult: true,
      mutedTags: ["Wax_1"],
    });
    expect(where.tags_missing).toBe(false);
    expect(where.offline).toBe(false);
    expect(where.adult_content).toEqual({
      [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }],
    });
    expect(where.tags[Op.and]).toEqual([
      { [Op.and]: [{ [Op.like]: '%"Rope"%' }] },
      { [Op.notILike]: '%"Wax\\_1"%' },
    ]);
  });

  it("filters nothing more without settings", () => {
    expect(buildWhere(false, [], null)).toEqual({
      tags_missing: false,
      offline: false,
    });
  });
  it("matches any of the tags when asked to", () => {
    const where = buildWhere(false, ["Rope", "Wax"], null, "any");
    expect(where.tags).toEqual({
      [Op.or]: [{ [Op.like]: '%"Rope"%' }, { [Op.like]: '%"Wax"%' }],
    });
  });

  it("leaves out the pictures of the users the viewer hides", () => {
    const where = buildWhere(false, [], {
      hideAdult: false,
      mutedTags: [],
      hiddenUserIds: [7, 9],
    });
    expect(where.userId).toEqual({
      [Op.or]: [{ [Op.notIn]: [7, 9] }, { [Op.is]: null }],
    });
  });
});

describe("hasPictureWithFingerprint", () => {
  it("finds a picture with the same fingerprint", async () => {
    Picture.findOne.mockResolvedValue({ id: 3 });
    expect(await pictureService.hasPictureWithFingerprint("abc")).toBe(true);
    expect(Picture.findOne).toHaveBeenCalledWith({
      attributes: ["id"],
      where: { fingerprint: "abc" },
    });
  });

  it("finds nothing without a fingerprint", async () => {
    expect(await pictureService.hasPictureWithFingerprint(null)).toBe(false);
    expect(Picture.findOne).not.toHaveBeenCalled();
  });
});

describe("pictures of their uploader", () => {
  it("only sets the suggested tags of a pending picture of the user", async () => {
    Picture.update.mockResolvedValue([1]);
    expect(
      await pictureService.updatePendingPictureOfUser(5, 12, {
        tags: ["Rope"],
      }),
    ).toBe(true);
    expect(Picture.update).toHaveBeenCalledWith(
      { tags: '["Rope"]' },
      { where: { id: 12, userId: 5, tags_missing: true, offline: false } },
    );
  });

  it("clears the suggested tags", async () => {
    Picture.update.mockResolvedValue([1]);
    await pictureService.updatePendingPictureOfUser(5, 12, { tags: [] });
    expect(Picture.update.mock.calls[0][0]).toEqual({ tags: null });
  });

  it("sets the 18+ flag suggested by the uploader", async () => {
    Picture.update.mockResolvedValue([1]);
    await pictureService.updatePendingPictureOfUser(5, 12, {
      tags: [],
      isAdult: true,
    });
    expect(Picture.update.mock.calls[0][0]).toEqual({
      tags: null,
      adult_content: true,
    });
  });

  it("answers false when the user has no such picture", async () => {
    Picture.update.mockResolvedValue([0]);
    expect(
      await pictureService.updatePendingPictureOfUser(5, 12, {
        tags: ["Rope"],
      }),
    ).toBe(false);
    expect(await pictureService.putPictureOfUserOffline(5, 12)).toBe(false);
  });

  it("only puts an online picture of the user offline", async () => {
    Picture.update.mockResolvedValue([1]);
    expect(await pictureService.putPictureOfUserOffline(5, 12)).toBe(true);
    expect(Picture.update).toHaveBeenCalledWith(
      { offline: true },
      { where: { id: 12, userId: 5, tags_missing: false, offline: false } },
    );
  });
});
