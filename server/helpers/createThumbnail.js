import { Jimp, JimpMime } from "jimp";

/**
 * Creates a JPEG thumbnail of an image.
 * @param {Buffer} buffer the original image
 * @returns {Promise<{ buffer: Buffer, mimetype: string }>}
 */
export const createThumbnail = async (buffer, width = 240, quality = 60) => {
  const image = await Jimp.read(buffer);
  image.resize({ w: width });
  return {
    buffer: await image.getBuffer(JimpMime.jpeg, { quality }),
    mimetype: JimpMime.jpeg,
  };
};
