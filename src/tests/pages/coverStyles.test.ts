import { COVER_PRESETS as SERVER_PRESETS } from "../../../server/helpers/cover.js";
import {
  COVER_PRESET_IDS,
  coverBackground,
  coverClassName,
  coverTone,
  luminanceOf,
} from "../../pages/Profile/coverStyles";
import en from "../../lib/languages/en/translation.json";

// Only the list of presets is read: not the S3 client nor the image library
jest.mock("../../../server/helpers/S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(),
}));
jest.mock("jimp", () => ({}));

describe("cover styles", () => {
  it("draws every background the server accepts, and only those", () => {
    expect([...COVER_PRESET_IDS].sort()).toEqual([...SERVER_PRESETS].sort());
  });

  it("names every background", () => {
    const names = en.profile.coverPresets as Record<string, string>;
    COVER_PRESET_IDS.forEach((id) => expect(names[id]).toBeTruthy());
  });

  it("draws a picture, a colour and a gradient", () => {
    expect(coverBackground({ type: "image", url: "https://s3/a" })).toEqual({
      backgroundImage: 'url("https://s3/a")',
    });
    expect(coverBackground({ type: "color", color: "#112233" })).toEqual({
      background: "#112233",
    });
    expect(
      coverBackground({ type: "gradient", colors: ["#000000", "#ffffff"] }),
    ).toEqual({ background: "linear-gradient(135deg, #000000, #ffffff)" });
    expect(coverBackground(null)).toEqual({});
  });

  it("measures the luminance of a colour", () => {
    expect(luminanceOf("#000000")).toBe(0);
    expect(luminanceOf("#ffffff")).toBeCloseTo(1);
  });

  it("gives every background a tone, for the colours of the header", () => {
    expect(coverTone({ type: "preset", preset: "velvet" })).toBe("dark");
    expect(coverTone({ type: "preset", preset: "pearl" })).toBe("light");
    expect(coverTone({ type: "color", color: "#14030a" })).toBe("dark");
    expect(coverTone({ type: "color", color: "#f8e1e4" })).toBe("light");
    // The names are on the side of the first colour
    expect(
      coverTone({ type: "gradient", colors: ["#fdfbf7", "#3a0510"] }),
    ).toBe("light");
    expect(
      coverTone({ type: "gradient", colors: ["#0c0616", "#ffffff"] }),
    ).toBe("dark");
    expect(coverTone({ type: "image", url: "u", tone: "light" })).toBe("light");
    expect(coverTone({ type: "image", url: "u" })).toBe("dark");
  });

  it("darkens a picture and the flag behind the names as much", () => {
    expect(coverClassName({ type: "image", url: "u" })).toBe(
      "profile__cover profile__cover--image profile__cover--veiled",
    );
    expect(coverClassName({ type: "preset", preset: "pride" })).toBe(
      "profile__cover profile__cover--preset profile__cover--veiled",
    );
    expect(coverClassName({ type: "preset", preset: "velvet" })).toBe(
      "profile__cover profile__cover--preset",
    );
  });
});
