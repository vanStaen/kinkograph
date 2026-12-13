import { Jimp, JimpMime } from "jimp";

import { getUrlFromS3 } from "./S3/getUrlFromS3.js";
import { ownAvatarKey, ownCoverKey } from "./avatarKey.js";

export { ownAvatarKey, ownCoverKey };

/**
 * The URL an avatar can be shown at: a signed URL to the file of the users
 * bucket for an avatar uploaded by the user, the link itself for an older
 * avatar that is a link (http/https), null otherwise (the initials show).
 */
export const avatarUrlOf = async (user) => {
  const key = ownAvatarKey(user);
  if (key) {
    try {
      return await getUrlFromS3(key, "users");
    } catch (err) {
      console.error(
        `Could not sign the avatar of the user #${user.id}:`,
        err?.message ?? err,
      );
      return null;
    }
  }
  const avatar = typeof user?.avatar === "string" ? user.avatar.trim() : "";
  return /^https?:\/\//i.test(avatar) ? avatar : null;
};

export const AVATAR_SIZE = 320;

/**
 * The picture of an avatar: cropped to a square in its middle, resized to
 * AVATAR_SIZE, as a JPEG. Rejects when the file is not an image.
 * @param {Buffer} buffer
 * @returns {Promise<{ buffer: Buffer, mimetype: string }>}
 */
export const createAvatarImage = async (buffer) => {
  const image = await Jimp.read(buffer);
  image.cover({ w: AVATAR_SIZE, h: AVATAR_SIZE });
  return {
    buffer: await image.getBuffer(JimpMime.jpeg, { quality: 85 }),
    mimetype: JimpMime.jpeg,
  };
};

/**
 * The URL the cover picture of a profile can be shown at: a signed URL to
 * the file of the users bucket, null when there is none.
 */
export const coverUrlOf = async (user) => {
  const key = ownCoverKey(user);
  if (!key) return null;
  try {
    return await getUrlFromS3(key, "users");
  } catch (err) {
    console.error(
      `Could not sign the cover picture of the user #${user.id}:`,
      err?.message ?? err,
    );
    return null;
  }
};

// The widest cover picture kept: wider than the header of a profile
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
