/**
 * The S3 key of an avatar that belongs to this user only: a key of the users
 * bucket under the user's own folder (`<userId>/...`, as uploadFileToS3
 * writes them). Links (http, data:) and any other key are left alone: the
 * avatar was a free text the user could set, it must never point the deletion at
 * someone else's file.
 */
export const ownAvatarKey = (user) => {
  const avatar = typeof user?.avatar === "string" ? user.avatar.trim() : "";
  if (!avatar || /^[a-z][a-z0-9+.-]*:/i.test(avatar)) return null;
  const parts = avatar.split("/");
  if (
    parts.length < 2 ||
    parts[0] !== String(user.id) ||
    parts.some((part) => part === "" || part === "." || part === "..")
  ) {
    return null;
  }
  return avatar;
};
