import Sequelize, { Op } from "sequelize";
import { v4 as uuid } from "uuid";

import { Collection } from "../../models/Collection.js";
import { User } from "../../models/User.js";
import { Block } from "../../models/Block.js";
import { readProfilSettings } from "../../lib/userSettings.js";
import { notificationService } from "./notificationService.js";
import { avatarUrlOf } from "../../helpers/avatar.js";
import {
  isCollectionOwner,
  isPendingWith,
  isSharedWith,
  serializeCollection,
} from "../../helpers/serializers.js";

// How many people a collection can be shared with
export const MAX_COLLABORATORS = 20;
// How many users a search for someone to share with answers, and the
// shortest search
export const USER_SEARCH_LIMIT = 10;
export const USER_SEARCH_MIN_LENGTH = 2;

export class CollectionError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "CollectionError";
    this.status = status;
  }
}

const sameId = (a, b) => String(a) === String(b);

// SET "column" = array_remove("column", id)
const removing = (column, id) =>
  Sequelize.fn("array_remove", Sequelize.col(column), id);
const appending = (column, id) =>
  Sequelize.fn("array_append", Sequelize.col(column), id);

// Where the array `column` does not hold `id` yet (or is still null)
const notHolding = (column, id) => ({
  [Op.or]: [
    { [column]: null },
    { [Op.not]: { [column]: { [Op.contains]: [id] } } },
  ],
});

/** A positive integer id, or a 400 */
const idOf = (value, what) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new CollectionError(`Invalid ${what}`, 400);
  }
  return id;
};

/** The collection, or a 404 */
const findCollection = async (collectionId) => {
  const collection = await Collection.findOne({
    where: { id: idOf(collectionId, "collection") },
  });
  if (!collection) {
    throw new CollectionError("Collection not found", 404);
  }
  return collection;
};

/** The collection, if the user is its owner (403 otherwise) */
const findOwnCollection = async (userId, collectionId) => {
  const collection = await findCollection(collectionId);
  if (!isCollectionOwner(collection, userId)) {
    throw new CollectionError("Only the owner can do this", 403);
  }
  return collection;
};

/**
 * The collection, if the user may change its pictures: its owner, and the
 * people it is shared with (404 otherwise)
 */
const findEditableCollection = async (userId, collectionId) => {
  const collection = await findCollection(collectionId);
  if (
    !isCollectionOwner(collection, userId) &&
    !isSharedWith(collection, userId)
  ) {
    throw new CollectionError("Collection not found", 404);
  }
  return collection;
};

/** The ids of the users who blocked this user, or were blocked by them */
const blockedPairsOf = async (userId) => {
  const blocks =
    (await Block.findAll({
      where: { [Op.or]: [{ blockerId: userId }, { blockedId: userId }] },
    })) ?? [];
  return new Set(
    blocks.map((block) =>
      String(
        sameId(block.blockerId, userId) ? block.blockedId : block.blockerId,
      ),
    ),
  );
};

// LIKE wildcards in a search are taken as plain characters
const escapeLike = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

const summarize = async (user) => ({
  id: user.id,
  username: user.username,
  firstname: user.firstname ?? null,
  lastname: user.lastname ?? null,
  avatarUrl: await avatarUrlOf(user),
});

/**
 * The collections as the user sees them in their list, with their owner and
 * the people they are shared with (archived accounts left out), whether
 * the user owns them, and whether they are invited to them (`isPending`,
 * not accepted yet). Only the owner sees who is invited (`pending`).
 */
const withPeople = async (rows, userId) => {
  const collections = rows.map((row) => serializeCollection(row, { userId }));
  const ids = new Set();
  rows.forEach((row) => {
    ids.add(String(row.userId));
    (row.sharedWith ?? []).forEach((id) => ids.add(String(id)));
    if (isCollectionOwner(row, userId)) {
      (row.pendingWith ?? []).forEach((id) => ids.add(String(id)));
    }
  });
  const users =
    ids.size === 0
      ? []
      : await User.findAll({
          attributes: ["id", "username", "firstname", "lastname", "avatar"],
          where: {
            id: { [Op.in]: [...ids].map(Number) },
            archived: { [Op.not]: true },
          },
        });
  const byId = new Map(
    await Promise.all(
      (users ?? []).map(async (user) => [
        String(user.id),
        await summarize(user),
      ]),
    ),
  );
  return collections.map((collection, index) => {
    const row = rows[index];
    const isOwner = isCollectionOwner(row, userId);
    const people = (ids) =>
      (ids ?? []).map((id) => byId.get(String(id))).filter(Boolean);
    return {
      ...collection,
      isOwner,
      isPending: !isOwner && isPendingWith(row, userId),
      owner: byId.get(String(row.userId)) ?? null,
      collaborators: people(row.sharedWith),
      ...(isOwner ? { pending: people(row.pendingWith) } : {}),
    };
  });
};

const withPeopleOne = async (row, userId) =>
  (await withPeople([row], userId))[0];

export const collectionService = {
  // By id (ids are sequential, so they can be guessed): only for the owner,
  // the users it is shared with, and admins.
  async getCollectionById(viewer, collectionId) {
    const collection = await Collection.findOne({
      where: {
        id: collectionId,
      },
    });
    if (
      !collection ||
      !(
        viewer.isAdmin ||
        isCollectionOwner(collection, viewer.userId) ||
        isSharedWith(collection, viewer.userId)
      )
    ) {
      return null;
    }
    return serializeCollection(collection, viewer);
  },

  // By uuid: this is the share link of a collection, open to anyone who has
  // it, unless the collection is private.
  async getCollectionByUuid(viewer, collectionUuid) {
    const collection = await Collection.findOne({
      where: {
        uuid: collectionUuid,
      },
    });
    if (
      !collection ||
      (collection.private &&
        !(
          viewer.isAdmin ||
          isCollectionOwner(collection, viewer.userId) ||
          isSharedWith(collection, viewer.userId)
        ))
    ) {
      return null;
    }
    return serializeCollection(collection, viewer);
  },

  /**
   * The collections of a user, the ones others share with them, and the
   * ones they are invited to, the newest first
   */
  async getCollections(userId) {
    const id = idOf(userId, "user");
    const rows = await Collection.findAll({
      where: {
        [Op.or]: [
          { userId: id },
          { sharedWith: { [Op.contains]: [id] } },
          { pendingWith: { [Op.contains]: [id] } },
        ],
      },
      order: [["id", "DESC"]],
    });
    return withPeople(rows ?? [], id);
  },

  async getAllCollectionsAsAdmin() {
    return await Collection.findAll({
      order: [["id", "ASC"]],
    });
  },

  async createCollection(userId, title) {
    try {
      const newCollecion = new Collection({
        userId,
        title,
        uuid: uuid(),
      });
      return await newCollecion.save();
    } catch (err) {
      console.log(err);
      throw new Error(`Error when creating the collection!`);
    }
  },

  // Only its owner can change a collection this way. Who it is shared with
  // changes with shareWith / unshare.
  async updateCollection(userId, collectionId, data) {
    const updateFields = {};
    const updatableFields = [
      "title",
      "desc",
      "pictures",
      "private",
      "archived",
    ];
    updatableFields.forEach((field) => {
      if (field in data.input) {
        updateFields[field] = data.input[field];
      }
    });
    try {
      const updatedCollection = await Collection.update(updateFields, {
        where: {
          id: collectionId,
          userId,
        },
        returning: true,
        plain: true,
      });
      // updatedCollection[0]: number or row udpated
      // updatedCollection[1]: rows updated
      return updatedCollection[1];
    } catch (err) {
      console.error(err);
      throw new Error(`Error when updating the collection!`);
    }
  },

  async deleteCollection(userId, collectionId) {
    try {
      // Only the owner of a collection can delete it.
      await Collection.destroy({
        where: {
          id: collectionId,
          userId,
        },
      });
      return true;
    } catch (err) {
      console.log(err);
      throw new Error(`Error when deleting the collection in the database!`);
    }
  },

  /**
   * The users the owner of a collection may share it with, whose username
   * or name holds the search: not archived, not oneself, not blocked either
   * way. Users who chose not to be listed only answer their exact username.
   */
  async searchUsers(viewerId, search) {
    const text = typeof search === "string" ? search.trim() : "";
    if (text.length < USER_SEARCH_MIN_LENGTH) return [];
    const like = { [Op.iLike]: `%${escapeLike(text)}%` };
    const [users, blocked] = await Promise.all([
      User.findAll({
        attributes: [
          "id",
          "username",
          "firstname",
          "lastname",
          "avatar",
          "profilSettings",
        ],
        where: {
          id: { [Op.ne]: idOf(viewerId, "user") },
          archived: { [Op.not]: true },
          [Op.or]: [
            { username: like },
            { firstname: like },
            { lastname: like },
          ],
        },
        order: [["username", "ASC"]],
        // Some are left out below
        limit: USER_SEARCH_LIMIT * 3,
      }),
      blockedPairsOf(viewerId),
    ]);
    const exact = (user) =>
      String(user.username).toLowerCase() === text.toLowerCase();
    const found = (users ?? [])
      .filter((user) => !blocked.has(String(user.id)))
      .filter(
        (user) => exact(user) || readProfilSettings(user.profilSettings).listed,
      )
      // The exact username first
      .sort((a, b) => Number(exact(b)) - Number(exact(a)))
      .slice(0, USER_SEARCH_LIMIT);
    return Promise.all(found.map(summarize));
  },

  /**
   * Invites another user to a collection of the owner: they get a
   * notification and an email, and see the invitation in their
   * collections. Once they accept, they can add and remove pictures.
   */
  async shareWith(ownerId, collectionId, userId) {
    const collection = await findOwnCollection(ownerId, collectionId);
    const id = idOf(userId, "user");
    if (sameId(id, ownerId)) {
      throw new CollectionError("You already own this collection", 400);
    }
    if (isSharedWith(collection, id) || isPendingWith(collection, id)) {
      return withPeopleOne(collection, ownerId);
    }
    const people =
      (collection.sharedWith ?? []).length +
      (collection.pendingWith ?? []).length;
    if (people >= MAX_COLLABORATORS) {
      throw new CollectionError(
        `A collection can be shared with ${MAX_COLLABORATORS} people at most`,
        400,
      );
    }
    const user = await User.findOne({
      attributes: ["id", "archived"],
      where: { id },
    });
    // A user who blocked the owner, or was blocked, is not found either
    if (
      !user ||
      user.archived ||
      (await blockedPairsOf(ownerId)).has(String(id))
    ) {
      throw new CollectionError("User not found", 404);
    }
    await Collection.update(
      { pendingWith: appending("pendingWith", id) },
      {
        where: {
          id: collection.id,
          ...notHolding("pendingWith", id),
        },
      },
    );
    const updated = await findCollection(collection.id);
    await notificationService.collectionInvite(id, ownerId, updated.title);
    return withPeopleOne(updated, ownerId);
  },

  /**
   * Accepts the invitation to a collection: the user joins the people it is
   * shared with. Answers the collection as they now see it.
   */
  async acceptInvitation(userId, collectionId) {
    const collection = await findCollection(collectionId);
    const id = idOf(userId, "user");
    if (!isPendingWith(collection, id)) {
      throw new CollectionError("Invitation not found", 404);
    }
    // In one statement, and only while still invited (the owner may have
    // cancelled it meanwhile)
    const [updated] = await Collection.update(
      {
        pendingWith: removing("pendingWith", id),
        sharedWith: appending("sharedWith", id),
      },
      {
        where: {
          id: collection.id,
          pendingWith: { [Op.contains]: [id] },
          ...notHolding("sharedWith", id),
        },
      },
    );
    if (!updated) {
      throw new CollectionError("Invitation not found", 404);
    }
    return withPeopleOne(await findCollection(collection.id), id);
  },

  /** Declines the invitation to a collection */
  async declineInvitation(userId, collectionId) {
    const collection = await findCollection(collectionId);
    const id = idOf(userId, "user");
    if (!isPendingWith(collection, id)) {
      throw new CollectionError("Invitation not found", 404);
    }
    await Collection.update(
      { pendingWith: removing("pendingWith", id) },
      { where: { id: collection.id } },
    );
    return null;
  },

  /**
   * Stops sharing a collection with a user, or cancels their invitation:
   * its owner removes them, or they leave it themselves. Answers the
   * collection as the owner now sees it, or null when the user left.
   */
  async unshare(userId, collectionId, collaboratorId) {
    const collection = await findCollection(collectionId);
    const id = idOf(collaboratorId, "user");
    const leaving = sameId(id, userId) && isSharedWith(collection, userId);
    if (!leaving && !isCollectionOwner(collection, userId)) {
      throw new CollectionError("Only the owner can do this", 403);
    }
    await Collection.update(
      {
        sharedWith: removing("sharedWith", id),
        pendingWith: removing("pendingWith", id),
      },
      { where: { id: collection.id } },
    );
    if (leaving) return null;
    return withPeopleOne(await findCollection(collection.id), userId);
  },

  /**
   * Stops sharing the collections of each of these two users with the
   * other, and cancels their invitations (when one blocked the other)
   */
  async unshareBetween(a, b) {
    await Promise.all(
      [
        [a, b],
        [b, a],
      ].map(([ownerId, otherId]) => {
        const id = Number(otherId);
        return Collection.update(
          {
            sharedWith: removing("sharedWith", id),
            pendingWith: removing("pendingWith", id),
          },
          {
            where: {
              userId: ownerId,
              [Op.or]: [
                { sharedWith: { [Op.contains]: [id] } },
                { pendingWith: { [Op.contains]: [id] } },
              ],
            },
          },
        );
      }),
    );
  },

  /**
   * Adds a picture to a collection (its owner or someone it is shared
   * with), at the end, once. Done in one statement, so that two people
   * adding pictures at the same time lose none. Answers its pictures.
   */
  async addPicture(userId, collectionId, pictureId) {
    const collection = await findEditableCollection(userId, collectionId);
    const id = idOf(pictureId, "picture");
    await Collection.update(
      { pictures: appending("pictures", id) },
      {
        where: {
          id: collection.id,
          ...notHolding("pictures", id),
        },
      },
    );
    const updated = await findCollection(collection.id);
    return { pictures: updated.pictures ?? [] };
  },

  /** Removes a picture from a collection (as addPicture). Answers its pictures. */
  async removePicture(userId, collectionId, pictureId) {
    const collection = await findEditableCollection(userId, collectionId);
    const id = idOf(pictureId, "picture");
    await Collection.update(
      { pictures: removing("pictures", id) },
      { where: { id: collection.id } },
    );
    const updated = await findCollection(collection.id);
    return { pictures: updated.pictures ?? [] };
  },
};
