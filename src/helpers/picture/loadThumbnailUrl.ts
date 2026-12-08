import { getPictureUrl } from "./getPictureUrl";
import { preloadImage } from "./preloadImage";

/**
 * Returns a loaded, signed URL of the thumbnail (`<key>_t`) of a picture.
 * Some pictures have no thumbnail on S3 (thumbnail uploads used to fail
 * silently): for those, falls back to the full size picture.
 * Throws if neither can be loaded.
 */
export const loadThumbnailUrl = async (key: string): Promise<string> => {
  // TODO: use createdBy as folder
  const thumbnailUrl = await getPictureUrl(`1/${key}_t`, "photos");
  try {
    return await preloadImage(thumbnailUrl);
  } catch {
    const originalUrl = await getPictureUrl(`1/${key}`, "photos");
    return await preloadImage(originalUrl);
  }
};
