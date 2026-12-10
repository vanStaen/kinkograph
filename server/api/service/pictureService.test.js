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
  pictureService,
} = require("./pictureService.js");

beforeEach(() => jest.clearAllMocks());

describe("buildManagedWhere", () => {
  it("only keeps tagged pictures without filters", () => {
    expect(buildManagedWhere({})).toEqual({
      [Op.and]: [{ tags_missing: false }],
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

describe("setTagsOfUserPicture", () => {
  it("only finds a picture of this user", async () => {
    Picture.findOne.mockResolvedValue(null);
    expect(await pictureService.setTagsOfUserPicture(5, 12, ["Rope"])).toBe(
      null,
    );
    expect(Picture.findOne.mock.calls[0][0].where).toEqual({
      id: 12,
      userId: 5,
    });
    expect(Picture.update).not.toHaveBeenCalled();
  });

  it("replaces the suggested tags of a pending picture, keeping it pending", async () => {
    Picture.findOne.mockResolvedValue({
      id: 12,
      tags: '["Old"]',
      tags_missing: true,
    });
    const result = await pictureService.setTagsOfUserPicture(5, 12, ["Rope"]);
    expect(Picture.update).toHaveBeenCalledWith(
      { tags: '["Rope"]' },
      { where: { id: 12 } },
    );
    expect(result).toEqual({
      picture: { id: 12, tags: ["Rope"], online: false },
      added: [],
      tooMany: false,
    });
  });

  it("clears the suggested tags of a pending picture", async () => {
    Picture.findOne.mockResolvedValue({
      id: 12,
      tags: '["Old"]',
      tags_missing: true,
    });
    await pictureService.setTagsOfUserPicture(5, 12, []);
    expect(Picture.update).toHaveBeenCalledWith(
      { tags: null },
      { where: { id: 12 } },
    );
  });

  it("only adds tags to an online picture", async () => {
    Picture.findOne.mockResolvedValue({
      id: 12,
      tags: '["Rope","Red"]',
      tags_missing: false,
    });
    const result = await pictureService.setTagsOfUserPicture(5, 12, [
      "red",
      "Blue",
    ]);
    expect(Picture.update).toHaveBeenCalledWith(
      { tags: '["Rope","Red","Blue"]' },
      { where: { id: 12 } },
    );
    expect(result.added).toEqual(["Blue"]);
    expect(result.picture.online).toBe(true);
  });

  it("saves nothing past the maximum of tags", async () => {
    Picture.findOne.mockResolvedValue({
      id: 12,
      tags: '["Rope","Red"]',
      tags_missing: false,
    });
    const result = await pictureService.setTagsOfUserPicture(5, 12, ["Blue"], {
      maxTags: 2,
    });
    expect(result.tooMany).toBe(true);
    expect(Picture.update).not.toHaveBeenCalled();
  });
});
