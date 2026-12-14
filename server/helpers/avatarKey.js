/**
 * The S3 key of a file of the users bucket that belongs to this user only: a
 * key under the user's own folder (`<userId>/...`, as uploadFileToS3 writes
 * them). Links (http, data:) and any other key are left alone: the avatar
 * was a free text the user could set, it must never point the deletion at
 * someone else's file.
 */
const ownUserFileKey = (userId, value) => {
  const key = typeof value === "string" ? value.trim() : "";
  if (!key || /^[a-z][a-z0-9+.-]*:/i.test(key)) return null;
  const parts = key.split("/");
  if (
    parts.length < 2 ||
    parts[0] !== String(userId) ||
    parts.some((part) => part === "" || part === "." || part === "..")
  ) {
    return null;
  }
  return key;
};

/** The S3 key of the avatar of this user, if it is their own file */
export const ownAvatarKey = (user) => ownUserFileKey(user?.id, user?.avatar);

/** The S3 key of the cover picture of this user, if it is their own file */
export const ownCoverKey = (user) => ownUserFileKey(user?.id, user?.cover);
