/**
 * @jest-environment node
 */
jest.mock("./S3/getFileFromS3.js", () => ({
  fileExistsOnS3: jest.fn(),
  getFileFromS3: jest.fn(),
}));
jest.mock("./S3/uploadFileToS3.js", () => ({ uploadFileToS3: jest.fn() }));
jest.mock("./createThumbnail.js", () => ({
  createBlurred: jest.fn(async () => ({
    buffer: Buffer.from("b"),
    mimetype: "image/jpeg",
  })),
}));

const { fileExistsOnS3, getFileFromS3 } = require("./S3/getFileFromS3.js");
const { uploadFileToS3 } = require("./S3/uploadFileToS3.js");
const { createBlurred } = require("./createThumbnail.js");
const { ensureBlurred, forgetKnownBlurred } = require("./blurredPicture.js");

beforeEach(() => {
  jest.clearAllMocks();
  forgetKnownBlurred();
});

describe("ensureBlurred", () => {
  it("creates the blurred version from the thumbnail when it is missing", async () => {
    fileExistsOnS3.mockResolvedValue(false);
    getFileFromS3.mockResolvedValue(Buffer.from("t"));
    await ensureBlurred({ key: "abc", userId: 7 });
    expect(fileExistsOnS3).toHaveBeenCalledWith("7/abc_b", "photos");
    expect(getFileFromS3).toHaveBeenCalledWith("7/abc_t", "photos");
    expect(createBlurred).toHaveBeenCalledWith(Buffer.from("t"));
    expect(uploadFileToS3).toHaveBeenCalledWith(
      "abc_b",
      expect.objectContaining({ mimetype: "image/jpeg" }),
      "photos",
      7,
    );
  });

  it("uses the picture itself when it has no thumbnail", async () => {
    fileExistsOnS3.mockResolvedValue(false);
    getFileFromS3
      .mockRejectedValueOnce(new Error("NoSuchKey"))
      .mockResolvedValueOnce(Buffer.from("o"));
    await ensureBlurred({ key: "abc", userId: null });
    expect(getFileFromS3).toHaveBeenLastCalledWith("1/abc", "photos");
    expect(uploadFileToS3).toHaveBeenCalledWith(
      "abc_b",
      expect.anything(),
      "photos",
      1,
    );
  });

  it("does nothing when it exists, and asks S3 only once", async () => {
    fileExistsOnS3.mockResolvedValue(true);
    await ensureBlurred({ key: "abc", userId: 7 });
    await ensureBlurred({ key: "abc", userId: 7 });
    expect(fileExistsOnS3).toHaveBeenCalledTimes(1);
    expect(uploadFileToS3).not.toHaveBeenCalled();
  });
});
