/**
 * @jest-environment node
 */
jest.mock("./S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(async (key) => `https://s3/${key}`),
}));

const { getUrlFromS3 } = require("./S3/getUrlFromS3.js");
const { COVER_PRESETS, coverOf, storedCoverStyle } = require("./cover.js");

beforeEach(() => jest.clearAllMocks());

describe("storedCoverStyle", () => {
  it.each([
    [{ type: "preset", preset: "velvet" }, "preset:velvet"],
    [{ type: "color", color: "#AABBCC" }, "color:#aabbcc"],
    [
      { type: "gradient", colors: ["#000000", "#FF0080"] },
      "gradient:#000000,#ff0080",
    ],
  ])("%p -> %p", (input, stored) => {
    expect(storedCoverStyle(input)).toBe(stored);
  });

  it.each([
    undefined,
    {},
    { type: "image", url: "https://x" },
    { type: "preset", preset: "unknown" },
    { type: "color", color: "red" },
    { type: "color", color: "#abc" },
    { type: "color", color: "#000000;background:url(x)" },
    { type: "gradient", colors: ["#000000"] },
    { type: "gradient", colors: ["#000000", "#000000", "#000000"] },
    { type: "gradient", colors: "#000000,#ffffff" },
  ])("refuses %p", (input) => {
    expect(() => storedCoverStyle(input)).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });
});

describe("coverOf", () => {
  it("signs a picture of the user's own folder", async () => {
    await expect(coverOf({ id: 3, cover: "3/cover_a.jpg" })).resolves.toEqual({
      type: "image",
      url: "https://s3/3/cover_a.jpg",
    });
  });

  it("never signs the file of another user", async () => {
    await expect(coverOf({ id: 3, cover: "4/cover_a.jpg" })).resolves.toBe(
      null,
    );
    expect(getUrlFromS3).not.toHaveBeenCalled();
  });

  it("reads the styles", async () => {
    await expect(coverOf({ id: 3, cover: "preset:noir" })).resolves.toEqual({
      type: "preset",
      preset: "noir",
    });
    await expect(coverOf({ id: 3, cover: "color:#112233" })).resolves.toEqual({
      type: "color",
      color: "#112233",
    });
    await expect(
      coverOf({ id: 3, cover: "gradient:#112233,#445566" }),
    ).resolves.toEqual({ type: "gradient", colors: ["#112233", "#445566"] });
  });

  it.each([null, "", "preset:gone", "color:blue", "gradient:#112233"])(
    "%p -> no cover",
    async (cover) => {
      await expect(coverOf({ id: 3, cover })).resolves.toBe(null);
    },
  );

  it("offers presets", () => {
    expect(COVER_PRESETS.length).toBeGreaterThan(0);
  });
});
