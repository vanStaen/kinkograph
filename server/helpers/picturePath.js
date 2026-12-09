// The S3 folder of the pictures uploaded before the uploader was recorded
// (pictures."userId" is null): they are all in the folder of the user 1.
export const LEGACY_PICTURE_FOLDER = 1;

/**
 * The S3 path of a picture's file in the photos bucket: in the folder of
 * its uploader. With the suffix `_t`: its thumbnail.
 */
export const picturePath = (picture, suffix = "") =>
  `${picture?.userId ?? LEGACY_PICTURE_FOLDER}/${picture?.key}${suffix}`;
