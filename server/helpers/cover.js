import { Jimp, JimpMime } from "jimp";

import { getUrlFromS3 } from "./S3/getUrlFromS3.js";
import { ownCoverKey } from "./avatarKey.js";

export { ownCoverKey };

/**
 * The background a user can give the header of their profile, stored in
 * users."cover" as one of:
 * - `<userId>/cover_<uuid>.jpg`: a picture they uploaded (users bucket)
 * - `preset:<name>`: one of COVER_PRESETS (drawn by the frontend, see
 *   src/pages/Profile/coverStyles.ts)
 * - `color:#rrggbb`: a plain colour
 * - `gradient:#rrggbb,#rrggbb`: a colour grading from one to the other
 */

// The backgrounds offered to pick from. The same ids as the frontend.
export const COVER_PRESETS = [
  "velvet",
  "noir",
  "leather",
  "rope",
  "latex",
  "neon",
  "ember",
  "gilded",
  "lace",
  "midnight",
];

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export class CoverError extends Error {
  constructor(message) {
    super(message);
    this.name = "CoverError";
    this.status = 400;
  }
}

const checkColor = (color) => {
  if (typeof color !== "string" || !HEX_COLOR.test(color)) {
    throw new CoverError("A colour is written #rrggbb");
  }
  return color.toLowerCase();
};

/**
 * The value stored for a background chosen without a picture:
 * `{ type: "preset", preset }`, `{ type: "color", color }` or
 * `{ type: "gradient", colors: [from, to] }`. Throws a CoverError (400)
 * for anything else.
 */
export const storedCoverStyle = (input) => {
  switch (input?.type) {
    case "preset":
      if (!COVER_PRESETS.includes(input.preset)) {
        throw new CoverError("Unknown background");
      }
      return `preset:${input.preset}`;
    case "color":
      return `color:${checkColor(input.color)}`;
    case "gradient":
      if (!Array.isArray(input.colors) || input.colors.length !== 2) {
        throw new CoverError(
          "A colour grading goes from one colour to another",
        );
      }
      return `gradient:${input.colors.map(checkColor).join(",")}`;
    default:
      throw new CoverError("Unknown type of background");
  }
};

/**
 * The background of a profile as the API answers it, null when there is
 * none: `{ type: "image", url }` (a signed URL), `{ type: "preset",
 * preset }`, `{ type: "color", color }` or `{ type: "gradient", colors }`.
 */
export const coverOf = async (user) => {
  const key = ownCoverKey(user);
  if (key) {
    try {
      return { type: "image", url: await getUrlFromS3(key, "users") };
    } catch (err) {
      console.error(
        `Could not sign the cover picture of the user #${user.id}:`,
        err?.message ?? err,
      );
      return null;
    }
  }
  const cover = typeof user?.cover === "string" ? user.cover : "";
  const [type, value = ""] = cover.split(/:(.*)/s);
  if (type === "preset" && COVER_PRESETS.includes(value)) {
    return { type, preset: value };
  }
  if (type === "color" && HEX_COLOR.test(value)) {
    return { type, color: value };
  }
  if (type === "gradient") {
    const colors = value.split(",");
    if (colors.length === 2 && colors.every((c) => HEX_COLOR.test(c))) {
      return { type, colors };
    }
  }
  return null;
};

// The largest cover picture kept: wider than the header of a profile
export const COVER_MAX_WIDTH = 1920;
export const COVER_MAX_HEIGHT = 1080;

/**
 * The picture of a cover: made smaller (never larger) to fit in
 * COVER_MAX_WIDTH x COVER_MAX_HEIGHT, as a JPEG. The header shows it
 * cropped to its own shape. Rejects when the file is not an image.
 * @param {Buffer} buffer
 * @returns {Promise<{ buffer: Buffer, mimetype: string }>}
 */
export const createCoverImage = async (buffer) => {
  const image = await Jimp.read(buffer);
  if (image.width > COVER_MAX_WIDTH || image.height > COVER_MAX_HEIGHT) {
    image.scaleToFit({ w: COVER_MAX_WIDTH, h: COVER_MAX_HEIGHT });
  }
  return {
    buffer: await image.getBuffer(JimpMime.jpeg, { quality: 85 }),
    mimetype: JimpMime.jpeg,
  };
};
