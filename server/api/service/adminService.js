import { Op } from "sequelize";

import { User } from "../../models/User.js";
import { Picture } from "../../models/Picture.js";
import { Tag } from "../../models/Tag.js";
import { Collection } from "../../models/Collection.js";
import { sequelize } from "../../helpers/sequelizedb.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";
import {
  ADMIN_USER_FIELDS,
  serializeUserForAdmin,
} from "../../helpers/serializers.js";
import { computeAdminStats } from "../../lib/adminStats.js";
import { ownAvatarKey, ownCoverKey } from "../../helpers/avatarKey.js";

export class AdminError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AdminError";
    this.status = status;
  }
}

const checkUserId = (userId) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AdminError("Invalid user id", 400);
  }
};

const isSameUser = (a, b) => String(a) === String(b);

// The ages (in days since archived) the archived accounts can be deleted at
export const ARCHIVED_AGES = [30, 60, 120, 365];
const DAY_MS = 24 * 60 * 60 * 1000;

const checkAge = (days) => {
  if (!ARCHIVED_AGES.includes(days)) {
    throw new AdminError(
      `'days' must be one of ${ARCHIVED_AGES.join(", ")}`,
      400,
    );
  }
};

// Removes a value from an integer[] column, in every row that holds it
const arrayRemove = (model, column, value, transaction) =>
  model.update(
    {
      [column]: sequelize.sequelize.fn(
        "array_remove",
        sequelize.sequelize.col(column),
        value,
      ),
    },
    { where: { [column]: { [Op.contains]: [value] } }, transaction },
  );

// Also used by the profiles: kept here for the existing imports
export { ownAvatarKey };

// Never a password, nor an access code: only whether there is one
const USER_ATTRIBUTES = [...ADMIN_USER_FIELDS, "access_code"];
const PICTURE_ATTRIBUTES = [
  "id",
  "key",
  "tags",
  "tags_missing",
  "adult_content",
  "original_type",
  "fingerprint",
  "similar",
  "createdAt",
];
const COLLECTION_ATTRIBUTES = [
  "id",
  "userId",
  "pictures",
  "sharedWith",
  "private",
  "archived",
  "createdAt",
];

export const adminService = {
  /**
   * Archives (or restores) an account. An admin can't archive their own
   * account, nor the account of another admin.
   */
  async setArchived(actorId, userId, archived) {
    checkUserId(userId);
    if (typeof archived !== "boolean") {
      throw new AdminError("'archived' must be a boolean", 400);
    }
    if (archived && isSameUser(actorId, userId)) {
      throw new AdminError("You can't archive your own account", 403);
    }
    const user = await User.findByPk(userId, {
      attributes: ["id", "is_admin", "archived"],
    });
    if (!user) {
      throw new AdminError("User not found", 404);
    }
    if (archived && user.is_admin) {
      throw new AdminError("An admin account can't be archived", 403);
    }
    // The date is the day it was archived: archiving it again keeps it.
    // Archived by an admin, it is not reactivated by a login of the user.
    const changes = { archived, selfArchived: false };
    if (archived !== Boolean(user.archived)) {
      changes.archivedAt = archived ? new Date() : null;
    }
    await User.update(changes, { where: { id: userId } });
    return { id: userId, archived };
  },

  /**
   * Deletes an archived account for good, never an admin's: the user and
   * their collections, and their id from the collections shared with them,
   * in one transaction. Their favorites are stored on their own row. Then
   * the avatar and cover files that belonged to them only, if any. Who they follow and
   * their friendships go with the account (ON DELETE CASCADE); the pictures
   * they uploaded stay in the gallery, and in their folder on S3.
   */
  async deleteUser(actorId, userId) {
    checkUserId(userId);
    if (isSameUser(actorId, userId)) {
      throw new AdminError("You can't delete your own account", 403);
    }
    const user = await User.findByPk(userId, {
      attributes: ["id", "username", "avatar", "cover", "archived", "is_admin"],
    });
    if (!user) {
      throw new AdminError("User not found", 404);
    }
    if (user.is_admin) {
      throw new AdminError("An admin account can't be deleted", 403);
    }
    if (!user.archived) {
      throw new AdminError("Only an archived account can be deleted", 400);
    }

    let collections = 0;
    await sequelize.sequelize.transaction(async (transaction) => {
      collections = await Collection.destroy({
        where: { userId },
        transaction,
      });
      await arrayRemove(Collection, "sharedWith", userId, transaction);
      await User.destroy({ where: { id: userId }, transaction });
    });

    // The file goes once the data is gone: a failure leaves an orphan file
    // behind, never a broken account.
    let files = 0;
    for (const [what, key] of [
      ["avatar", ownAvatarKey(user)],
      ["cover picture", ownCoverKey(user)],
    ]) {
      if (!key) continue;
      try {
        await deleteFileFromS3(key, "users");
        files += 1;
      } catch (err) {
        console.error(
          `Could not delete the ${what} of the user #${userId}:`,
          err?.message ?? err,
        );
      }
    }

    return { id: userId, deleted: true, collections, files };
  },

  /**
   * The archived accounts (never an admin's) archived for at least `days`.
   * The ones without an archive date are never in it.
   */
  async findArchivedOlderThan(days, now = Date.now()) {
    checkAge(days);
    return User.findAll({
      where: {
        archived: true,
        is_admin: false,
        archivedAt: { [Op.lte]: new Date(now - days * DAY_MS) },
      },
      attributes: ["id", "username", "archivedAt"],
      order: [["id", "ASC"]],
      raw: true,
    });
  },

  /**
   * How many archived accounts each age would delete:
   * { total, counts: { 30: n, 60: n, 120: n, 365: n } }
   */
  async countArchived(now = Date.now()) {
    const users = await User.findAll({
      where: { archived: true, is_admin: false },
      attributes: ["id", "archivedAt"],
      raw: true,
    });
    const counts = {};
    for (const days of ARCHIVED_AGES) {
      const cutoff = now - days * DAY_MS;
      counts[days] = users.filter(
        (u) => u.archivedAt && new Date(u.archivedAt).getTime() <= cutoff,
      ).length;
    }
    return { total: users.length, counts };
  },

  /**
   * Deletes for good every account archived for at least `days`, one by one
   * with deleteUser (each in its own transaction): a failure leaves the
   * others deleted, and is reported.
   */
  async deleteArchivedOlderThan(actorId, days, now = Date.now()) {
    const users = await adminService.findArchivedOlderThan(days, now);
    let deleted = 0;
    const failed = [];
    for (const user of users) {
      try {
        await adminService.deleteUser(actorId, user.id);
        deleted += 1;
      } catch (err) {
        failed.push({
          id: user.id,
          username: user.username,
          error: err?.message ?? String(err),
        });
      }
    }
    return { days, deleted, failed };
  },

  async getStats(now = new Date()) {
    const raw = { raw: true };
    const [users, pictures, tags, collections] = await Promise.all([
      User.findAll({ attributes: USER_ATTRIBUTES, ...raw }),
      Picture.findAll({ attributes: PICTURE_ATTRIBUTES, ...raw }),
      Tag.findAll({ attributes: ["id", "tag"], ...raw }),
      Collection.findAll({ attributes: COLLECTION_ATTRIBUTES, ...raw }),
    ]);
    return computeAdminStats(
      {
        // The access code is only read to tell whether there is one
        users: users.map(serializeUserForAdmin),
        pictures: pictures.map((p) => ({
          ...p,
          fingerprint: Boolean(p.fingerprint),
        })),
        tags,
        collections,
      },
      now,
    );
  },
};
