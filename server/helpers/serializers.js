/**
 * The shapes of the users and collections sent by the API. Only the fields
 * listed here ever leave the server: a database row also holds secrets (the
 * password hash, the access code) and private data (email, settings) that
 * must not reach other users.
 */

const plain = (row) => (row?.get ? row.get({ plain: true }) : row);

const pick = (data, fields) =>
  Object.fromEntries(
    fields
      .filter((field) => field in data)
      .map((field) => [field, data[field]]),
  );

/** What a user may know of their own account (GET /user). */
export const OWN_USER_FIELDS = [
  "id",
  "username",
  "firstname",
  "lastname",
  "email",
  "avatar",
  "emailSettings",
  "profilSettings",
  "language",
  "gender",
  "verifiedEmail",
  "archived",
  "last_login",
  "is_admin",
  "username_changes",
  "nb_picture_at_last_login",
  "favorites",
];

/**
 * What an admin sees of each user (GET /user/all). Whether a user logs in
 * with an access code is shown, never the code itself: it is a credential.
 */
export const ADMIN_USER_FIELDS = [
  "id",
  "username",
  "firstname",
  "lastname",
  "email",
  "avatar",
  "language",
  "verifiedEmail",
  "archived",
  "last_login",
  "is_admin",
  "favorites",
  "createdAt",
];

export const serializeOwnUser = (row) => {
  const user = plain(row);
  return user ? pick(user, OWN_USER_FIELDS) : user;
};

export const serializeUserForAdmin = (row) => {
  const user = plain(row);
  if (!user) return user;
  return {
    ...pick(user, ADMIN_USER_FIELDS),
    has_access_code: Boolean(user.access_code),
  };
};

/** What someone outside a collection sees of it (an invited user). */
export const SHARED_COLLECTION_FIELDS = [
  "id",
  "uuid",
  "title",
  "desc",
  "pictures",
];

const sameId = (a, b) =>
  a !== null && a !== undefined && String(a) === String(b);

export const isCollectionOwner = (collection, userId) =>
  sameId(collection?.userId, userId);

export const isSharedWith = (collection, userId) =>
  (collection?.sharedWith ?? []).some((id) => sameId(id, userId));

/** Whether the user is invited to the collection, and has not accepted */
export const isPendingWith = (collection, userId) =>
  (collection?.pendingWith ?? []).some((id) => sameId(id, userId));

/**
 * What the friends a collection is shared with see: also who owns it, who
 * else it is shared with, and whether it is private.
 */
export const COLLABORATOR_COLLECTION_FIELDS = [
  ...SHARED_COLLECTION_FIELDS,
  "userId",
  "sharedWith",
  "private",
  "createdAt",
  "updatedAt",
];

/**
 * A collection as the viewer may see it: in full for its owner (and admins),
 * as a collaborator for the friends it is shared with, otherwise without
 * who owns it, who it is shared with, and its settings.
 */
export const serializeCollection = (row, viewer = {}) => {
  const collection = plain(row);
  if (!collection) return collection;
  if (viewer.isAdmin || isCollectionOwner(collection, viewer.userId)) {
    return collection;
  }
  if (isSharedWith(collection, viewer.userId)) {
    return pick(collection, COLLABORATOR_COLLECTION_FIELDS);
  }
  return pick(collection, SHARED_COLLECTION_FIELDS);
};
