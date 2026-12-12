// The S3 folder of the pictures uploaded before the uploader was recorded
// (pictures."userId" is null): they are all in the folder of the user 1.
export const LEGACY_PICTURE_FOLDER = 1;

/**
 * The S3 path of a picture's file in the photos bucket: in the folder of
 * its uploader. With the suffix `_t`: its thumbnail.
 */
export const picturePath = (picture, suffix = "") =>
  `${picture?.userId ?? LEGACY_PICTURE_FOLDER}/${picture?.key}${suffix}`;

// The suffixes of a picture's files: its thumbnail and its blurred version
export const THUMBNAIL_SUFFIX = "_t";
export const BLURRED_SUFFIX = "_b";

/**
 * The keys a path of the photos bucket (`<folder>/<key><suffix>`) can be
 * the file of: the name after the folder, and without a `_t` / `_b`
 * suffix. Undefined when it is not in a folder.
 */
export const keysOfPath = (path) => {
  const slash = path.indexOf("/");
  if (slash <= 0) return undefined;
  const name = path.slice(slash + 1);
  const keys = [name];
  if (name.endsWith(THUMBNAIL_SUFFIX) || name.endsWith(BLURRED_SUFFIX)) {
    keys.push(name.slice(0, -2));
  }
  return keys.filter((key) => key.length > 0);
};

/** The suffix of a path (`_t`, `_b` or "") as the file of a picture */
export const suffixOfPath = (path, picture) =>
  path.slice(path.indexOf("/") + 1).slice(picture.key.length);
