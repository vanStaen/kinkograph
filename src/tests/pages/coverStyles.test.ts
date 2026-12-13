import { COVER_PRESETS as SERVER_PRESETS } from "../../../server/helpers/cover.js";
import {
  COVER_PRESET_IDS,
  coverBackground,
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
});
