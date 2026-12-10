import { Op } from "sequelize";
import { DateTime } from "luxon";

import { Picture } from "../../models/Picture.js";
import { picturePath } from "../../helpers/picturePath.js";
import { createFingerPrintImage } from "../../helpers/createFingerPrintImage.js";
import { fingerprintSimilarity } from "../../helpers/fingerprintSimilarity.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";
import { findAdultSuspects } from "../../lib/adultSuspects.js";

// Tags are stored as a JSON array in a string column: '["tag1","tag2"]'.
const tagFilter = (tags) => ({
  [Op.and]: tags.map((tag) => ({ [Op.like]: `%"${tag}"%` })),
});

// Tags as a list (the column holds a JSON array), [] when unreadable
export const parseTags = (tags) => {
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed)
      ? parsed.filter((tag) => typeof tag === "string")
      : [];
  } catch {
    return [];
  }
};

// Light columns sent to the admin "Pictures" tab (no fingerprint, sizes...)
const MANAGED_ATTRIBUTES = ["id", "key", "tags", "adult_content", "userId"];

/**
 * Where clause of the admin "Pictures" tab: tagged pictures only, optionally
 * with a tag, by 18+ flag, or a single one by id.
 */
export const buildManagedWhere = ({ tag, adult, id }) => {
  const conditions = [{ tags_missing: false }];
  if (tag) {
    conditions.push({ tags: { [Op.like]: `%"${tag}"%` } });
  }
  if (adult === "yes") {
    conditions.push({ adult_content: true });
  } else if (adult === "no") {
    conditions.push({
      adult_content: { [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }] },
    });
  }
  if (Number.isInteger(id)) {
    conditions.push({ id });
  }
  return { [Op.and]: conditions };
};

/** Tags after adding `addTags` and removing `removeTags` (case ignored). */
export const applyTagChanges = (tags, addTags = [], removeTags = []) => {
  const removed = new Set(removeTags.map((tag) => tag.toLowerCase()));
  const result = [];
  const seen = new Set();
  [...tags, ...addTags].forEach((tag) => {
    const lower = tag.toLowerCase();
    if (!removed.has(lower) && !seen.has(lower)) {
      seen.add(lower);
      result.push(tag);
    }
  });
  return result;
};

// The pictures of an uploader: online (tagged) or waiting for moderation,
// with or without the 18+ ones
const userPicturesWhere = (userId, online, includeAdult) => {
  const where = { userId, tags_missing: !online };
  if (!includeAdult) {
    where.adult_content = { [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }] };
  }
  return where;
};

const buildWhere = (showMissing, filter) => {
  const where = { tags_missing: showMissing };
  if (Array.isArray(filter) && filter.length > 0) {
    where.tags = tagFilter(filter);
  }
  return where;
};

export const pictureService = {
  async addPicture(
    original_name,
    original_type,
    key,
    maxWidth,
    maxHeight,
    imgBuffer,
    userId = null,
  ) {
    try {
      const fingerprint = await createFingerPrintImage(imgBuffer);
      const picture = new Picture({
        original_name,
        original_type,
        key,
        fingerprint,
        maxWidth,
        maxHeight,
        userId,
      });
      return await picture.save();
    } catch (err) {
      console.log(err);
      throw new Error(`Error when adding the picture to the database!`);
    }
  },

  // The files are in the folder of the uploader (see picturePath)
  async deletePicture(key) {
    try {
      const picture = await Picture.findOne({
        attributes: ["id", "key", "userId"],
        where: { key },
      });
      if (!picture) {
        throw new Error(`No picture with key ${key}`);
      }
      await deleteFileFromS3(picturePath(picture), "photos");
      await deleteFileFromS3(picturePath(picture, "_t"), "photos");
      await Picture.destroy({
        where: {
          key,
        },
      });
    } catch (err) {
      console.error(err);
      throw new Error(`Error when deleting the picture!`);
    }
  },

  async getPictures(showMissing, limit, offset, filter, order) {
    return await Picture.findAll({
      where: buildWhere(showMissing, filter),
      limit: parseInt(limit) === 0 ? null : limit,
      offset,
      order: [["id", order]],
    });
  },

  /** A page of the admin "Pictures" tab, with the total of matches. */
  async getManagedPictures(filters, limit, offset) {
    const { rows, count } = await Picture.findAndCountAll({
      attributes: MANAGED_ATTRIBUTES,
      where: buildManagedWhere(filters),
      limit,
      offset,
      order: [["id", "DESC"]],
    });
    return { pictures: rows, total: count };
  },

  /**
   * Adds/removes tags and/or sets the 18+ flag of several pictures at once.
   * A picture left without any tag goes back to the moderation queue.
   * Returns the updated pictures (id, tags, adult_content, tags_missing).
   */
  async bulkUpdatePictures(ids, { addTags = [], removeTags = [], isAdult }) {
    const pictures = await Picture.findAll({
      attributes: ["id", "tags", "adult_content"],
      where: { id: { [Op.in]: ids } },
    });
    const changeTags = addTags.length > 0 || removeTags.length > 0;
    return await Promise.all(
      pictures.map(async (picture) => {
        const changes = {};
        if (changeTags) {
          const tags = applyTagChanges(
            parseTags(picture.tags),
            addTags,
            removeTags,
          );
          changes.tags = JSON.stringify(tags);
          changes.tags_missing = tags.length === 0;
        }
        if (typeof isAdult === "boolean") {
          changes.adult_content = isAdult;
        }
        await Picture.update(changes, { where: { id: picture.id } });
        return {
          id: picture.id,
          tags: changes.tags ?? picture.tags,
          adult_content: changes.adult_content ?? picture.adult_content,
          tags_missing: changes.tags_missing ?? false,
        };
      }),
    );
  },

  /**
   * The tagged pictures not flagged 18+ that probably should be, the most
   * likely first (see findAdultSuspects), for the admin "+18" tab.
   */
  async getAdultSuspects() {
    const pictures = await Picture.findAll({
      attributes: [
        "id",
        "key",
        "userId",
        "tags",
        "adult_content",
        "adult_checked",
        "fingerprint",
      ],
      where: { tags_missing: false },
      raw: true,
    });
    return findAdultSuspects(pictures);
  },

  /**
   * An admin confirmed these pictures are not 18+: no longer suggested in
   * the "+18" tab. Returns how many were updated.
   */
  async markAdultChecked(ids) {
    const [count] = await Picture.update(
      { adult_checked: true, adult_content: false },
      { where: { id: { [Op.in]: ids } } },
    );
    return count;
  },

  async countPictures(showMissing, filter) {
    return await Picture.count({
      where: buildWhere(showMissing, filter),
    });
  },

  async countPicturesSinceDays(days) {
    const dateTimeMinusDays = DateTime.local().minus({ days });
    const formatedDateTimeMinusDays = dateTimeMinusDays
      .toString()
      .split("T")[0];
    return await Picture.count({
      where: {
        createdAt: {
          [Op.gte]: `${formatedDateTimeMinusDays} 00:00:00.000+00`,
        },
      },
    });
  },

  async getPictureByName(name) {
    return await Picture.findOne({
      where: {
        original_name: name,
      },
    });
  },

  async getPictureByKey(key) {
    return await Picture.findOne({
      where: {
        key,
      },
    });
  },

  async getPictureById(id) {
    return await Picture.findOne({
      where: {
        id,
      },
    });
  },

  async getPicturesByFingerPrint(id, fingerprint) {
    return await Picture.findAll({
      where: {
        fingerprint,
        id: {
          [Op.not]: id,
        },
      },
    });
  },

  async getSimilarPicturesByFingerPrint(id, fingerprint, threshold) {
    const allPictures = await Picture.findAll({
      where: {
        id: {
          [Op.not]: id,
        },
      },
    });
    const similarPictures = allPictures.filter((picture) => {
      if (!picture.fingerprint) {
        return false;
      }
      const similarity = fingerprintSimilarity(
        picture.fingerprint,
        fingerprint,
      );
      if (similarity <= threshold) {
        return false;
      }
      return true;
    });
    return similarPictures;
  },

  async getFavoritePictureById(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      return [];
    }
    return await Picture.findAll({
      where: {
        id: { [Op.in]: ids },
      },
    });
  },

  async patchPictureById(id, tags) {
    const updatedPicture = await Picture.update(
      { tags, tags_missing: false },
      {
        where: {
          id,
        },
        returning: true,
        plain: true,
      },
    );
    // updatedLook[0]: number or row udpated
    // updatedLook[1]: rows updated
    return updatedPicture[1];
  },

  async patchPictureAdultContentById(id, isAdult) {
    const updatedPicture = await Picture.update(
      { adult_content: isAdult },
      {
        where: {
          id,
        },
        returning: true,
        plain: true,
      },
    );
    // updatedLook[0]: number or row udpated
    // updatedLook[1]: rows updated
    return updatedPicture[1];
  },

  async patchPictureFingerprintById(id, fingerprint) {
    const updatedPicture = await Picture.update(
      { fingerprint },
      {
        where: {
          id,
        },
        returning: true,
        plain: true,
      },
    );
    // updatedLook[0]: number or row udpated
    // updatedLook[1]: rows updated
    return updatedPicture[1];
  },

  async getPicturesByTag(showMissing, tags, order) {
    return await Picture.findAll({
      attributes: ["id", "tags"],
      where: buildWhere(showMissing, tags),
      order: [["id", order]],
    });
  },

  /** How many pictures of this user wait for moderation (no tags yet) */
  async countPendingPicturesOf(userId) {
    return await Picture.count({ where: { userId, tags_missing: true } });
  },

  /**
   * The pictures uploaded by a user, newest first: online (tagged by an
   * admin, in the gallery) or waiting for moderation. Without the 18+ ones
   * unless `includeAdult`.
   */
  async getPicturesOfUser(
    userId,
    { online = true, includeAdult = true, limit = null } = {},
  ) {
    return await Picture.findAll({
      attributes: [
        "id",
        "key",
        "tags",
        "adult_content",
        "userId",
        "createdAt",
        "updatedAt",
      ],
      where: userPicturesWhere(userId, online, includeAdult),
      limit,
      order: [["id", "DESC"]],
    });
  },

  /**
   * The pictures of these ids that are online (tagged), without the 18+
   * ones unless `includeAdult`.
   */
  async getOnlinePicturesByIds(ids, { includeAdult = true } = {}) {
    if (!Array.isArray(ids) || ids.length === 0) {
      return [];
    }
    const where = { id: { [Op.in]: ids }, tags_missing: false };
    if (!includeAdult) {
      where.adult_content = {
        [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }],
      };
    }
    return await Picture.findAll({
      attributes: ["id", "key", "adult_content", "userId", "createdAt"],
      where,
    });
  },

  /** How many pictures a user uploaded (see getPicturesOfUser) */
  async countPicturesOfUser(
    userId,
    { online = true, includeAdult = true } = {},
  ) {
    return await Picture.count({
      where: userPicturesWhere(userId, online, includeAdult),
    });
  },

  /**
   * Deletes a picture of this user that still waits for moderation (its
   * files and its row). Once online, only an admin can delete it. Returns
   * false when there is no such picture.
   */
  async deletePendingPictureOf(userId, id) {
    const picture = await Picture.findOne({
      attributes: ["id", "key", "userId"],
      where: { id, userId, tags_missing: true },
    });
    if (!picture) {
      return false;
    }
    await deleteFileFromS3(picturePath(picture), "photos");
    await deleteFileFromS3(picturePath(picture, "_t"), "photos");
    await Picture.destroy({ where: { id: picture.id } });
    return true;
  },

  /**
   * The tags set by the uploader on one of their pictures. While it waits
   * for moderation the tags are a suggestion (the picture stays in the
   * queue, the moderator sees them filled in) and can be changed freely.
   * Once online, the tags of the moderator are kept: the new ones are only
   * added. Nothing is saved when that makes more than `maxTags` tags.
   * Returns null when the user has no such picture, otherwise
   * { picture: { id, tags, online }, added, tooMany } (`added`: the tags
   * put on an online picture).
   */
  async setTagsOfUserPicture(userId, id, tags, { maxTags = Infinity } = {}) {
    const picture = await Picture.findOne({
      attributes: ["id", "tags", "tags_missing"],
      where: { id, userId },
    });
    if (!picture) {
      return null;
    }
    const online = picture.tags_missing === false;
    const current = parseTags(picture.tags);
    const result = online ? applyTagChanges(current, tags) : tags;
    const known = new Set(current.map((tag) => tag.toLowerCase()));
    const added = online
      ? result.filter((tag) => !known.has(tag.toLowerCase()))
      : [];
    if (result.length > maxTags) {
      return {
        picture: { id: picture.id, tags: current, online },
        added: [],
        tooMany: true,
      };
    }
    await Picture.update(
      { tags: result.length > 0 ? JSON.stringify(result) : null },
      { where: { id: picture.id } },
    );
    return {
      picture: { id: picture.id, tags: result, online },
      added,
      tooMany: false,
    };
  },

  async getAllPictures() {
    return await Picture.findAll({
      order: [["id", "ASC"]],
    });
  },
};
