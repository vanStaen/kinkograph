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

/**
 * Creates the blurred version of an 18+ picture (`_b`), served to the
 * users who can't see it: shrunk to a few pixels, then enlarged again and
 * blurred, so nothing of the picture can be made out, even without the
 * blur the page adds.
 * @param {Buffer} buffer the picture (or its thumbnail)
 * @returns {Promise<{ buffer: Buffer, mimetype: string }>}
 */
export const createBlurred = async (buffer, width = 240, quality = 60) => {
  const image = await Jimp.read(buffer);
  // The same proportions as the picture
  const height = Math.round((image.bitmap.height * width) / image.bitmap.width);
  image.resize({ w: 16 });
  image.resize({ w: width, h: height });
  image.blur(8);
  return {
    buffer: await image.getBuffer(JimpMime.jpeg, { quality }),
    mimetype: JimpMime.jpeg,
  };
};
