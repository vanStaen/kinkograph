// The S3 folder of the pictures uploaded before the uploader was recorded
export const LEGACY_PICTURE_FOLDER = 1;

/**
 * The path of a picture's file in the photos bucket: in the folder of its
 * uploader (`userId`). With the suffix `_t`: its thumbnail.
 */
export const picturePath = (
  picture: { key: string; userId?: number | null },
  suffix = "",
): string =>
  `${picture.userId ?? LEGACY_PICTURE_FOLDER}/${picture.key}${suffix}`;
