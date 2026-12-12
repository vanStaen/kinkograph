import { createBlurred } from "./createThumbnail.js";
import {
  BLURRED_SUFFIX,
  LEGACY_PICTURE_FOLDER,
  THUMBNAIL_SUFFIX,
  picturePath,
} from "./picturePath.js";
import { fileExistsOnS3, getFileFromS3 } from "./S3/getFileFromS3.js";
import { uploadFileToS3 } from "./S3/uploadFileToS3.js";

// The pictures whose blurred version is known to exist (no need to ask S3)
const knownBlurred = new Set();

/** Forgets which blurred versions exist (for the tests) */
export const forgetKnownBlurred = () => knownBlurred.clear();

/**
 * Makes sure the blurred version (`_b`) of a picture exists on S3: the
 * pictures uploaded before it was created get it the first time it is
 * asked for, made from their thumbnail (or the picture itself when it has
 * none).
 */
export const ensureBlurred = async (picture) => {
  const path = picturePath(picture, BLURRED_SUFFIX);
  if (knownBlurred.has(path)) return;
  if (!(await fileExistsOnS3(path, "photos"))) {
    let source;
    try {
      source = await getFileFromS3(
        picturePath(picture, THUMBNAIL_SUFFIX),
        "photos",
      );
    } catch {
      source = await getFileFromS3(picturePath(picture), "photos");
    }
    const blurred = await createBlurred(source);
    await uploadFileToS3(
      `${picture.key}${BLURRED_SUFFIX}`,
      blurred,
      "photos",
      picture.userId ?? LEGACY_PICTURE_FOLDER,
    );
  }
  knownBlurred.add(path);
};
