import { Jimp, JimpMime } from "jimp";

import { getUrlFromS3 } from "./S3/getUrlFromS3.js";
import { ownAvatarKey } from "./avatarKey.js";

export { ownAvatarKey };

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
