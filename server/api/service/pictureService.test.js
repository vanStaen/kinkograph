/**
 * @jest-environment node
 */
// uuid v14 is ESM only (used by the models)
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/Picture.js", () => ({
  Picture: { findAll: jest.fn() },
}));
// Image and S3 helpers are not used by the similarity search
jest.mock("../../helpers/createFingerPrintImage.js", () => ({}));
jest.mock("../../helpers/S3/deleteFileFromS3.js", () => ({}));

const { Picture } = require("../../models/Picture.js");
const { pictureService } = require("./pictureService.js");

const row = (id, fingerprint) => ({
  fingerprint,
  get: () => ({ id, key: `key-${id}`, fingerprint }),
});

describe("getSimilarPicturesByFingerPrint", () => {
  it("returns the pictures above the threshold, most similar first, with their similarity", async () => {
    const reference = "0".repeat(100);
    Picture.findAll.mockResolvedValue([
      row(1, "1".repeat(10) + "0".repeat(90)), // 90 %
      row(2, reference), // 100 %
      row(3, "1".repeat(50) + "0".repeat(50)), // 50 %
      row(4, null),
    ]);

    const result = await pictureService.getSimilarPicturesByFingerPrint(
      9,
      reference,
      83,
    );

    expect(result.map((p) => [p.id, p.similarity])).toEqual([
      [2, 100],
      [1, 90],
    ]);
  });

  it("finds nothing for a picture without fingerprint", async () => {
    Picture.findAll.mockClear();
    expect(
      await pictureService.getSimilarPicturesByFingerPrint(9, null, 83),
    ).toEqual([]);
    expect(Picture.findAll).not.toHaveBeenCalled();
  });
});
