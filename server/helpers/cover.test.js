/**
 * @jest-environment node
 */
jest.mock("./S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(async (key) => `https://s3/${key}`),
}));

const { getUrlFromS3 } = require("./S3/getUrlFromS3.js");
const { Jimp } = require("jimp");
const {
  COVER_PRESETS,
  coverOf,
  storedCoverStyle,
  toneOfImage,
} = require("./cover.js");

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
    await expect(
      coverOf({ id: 3, cover: "3/cover_a_light.jpg" }),
    ).resolves.toEqual({
      type: "image",
      url: "https://s3/3/cover_a_light.jpg",
      tone: "light",
    });
    // No tone in the name: dark
    await expect(coverOf({ id: 3, cover: "3/cover_a.jpg" })).resolves.toEqual({
      type: "image",
      url: "https://s3/3/cover_a.jpg",
      tone: "dark",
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

describe("toneOfImage", () => {
  const image = (left, right) => {
    const picture = new Jimp({ width: 200, height: 50, color: right });
    picture.scan(0, 0, 100, 50, (x, y, i) => {
      picture.bitmap.data.writeUInt32BE(left, i);
    });
    return picture;
  };

  it("measures the side of the names (the left half)", () => {
    expect(toneOfImage(image(0xffffffff, 0x000000ff))).toBe("light");
    expect(toneOfImage(image(0x111111ff, 0xffffffff))).toBe("dark");
    expect(toneOfImage(image(0xe6c3c8ff, 0xe6c3c8ff))).toBe("light");
    expect(toneOfImage(image(0x5a3620ff, 0x5a3620ff))).toBe("dark");
  });
});
