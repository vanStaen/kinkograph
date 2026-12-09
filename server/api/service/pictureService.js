import { Op } from "sequelize";
import { DateTime } from "luxon";

import { Picture } from "../../models/Picture.js";
import { createFingerPrintImage } from "../../helpers/createFingerPrintImage.js";
import { fingerprintSimilarity } from "../../helpers/fingerprintSimilarity.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";

// Tags are stored as a JSON array in a string column: '["tag1","tag2"]'.
const tagFilter = (tags) => ({
  [Op.and]: tags.map((tag) => ({ [Op.like]: `%"${tag}"%` })),
});

// Tags as a list (the column holds a JSON array), [] when unreadable
const parseTags = (tags) => {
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
const MANAGED_ATTRIBUTES = [
  "id",
  "key",
  "original_name",
  "tags",
  "adult_content",
];

/**
 * Where clause of the admin "Pictures" tab: tagged pictures only, optionally
 * with (or without) a tag, by 18+ flag, and by id or name.
 */
export const buildManagedWhere = ({ tag, withoutTag, adult, search }) => {
  const conditions = [{ tags_missing: false }];
  if (tag) {
    const like = `%"${tag}"%`;
    conditions.push({
      tags: withoutTag
        ? { [Op.or]: [{ [Op.notLike]: like }, { [Op.is]: null }] }
        : { [Op.like]: like },
    });
  }
  if (adult === "yes") {
    conditions.push({ adult_content: true });
  } else if (adult === "no") {
    conditions.push({
      adult_content: { [Op.or]: [{ [Op.eq]: false }, { [Op.is]: null }] },
    });
  }
  const text = `${search ?? ""}`.trim();
  if (text) {
    conditions.push(
      /^#?\d+$/.test(text)
        ? { id: parseInt(text.replace("#", ""), 10) }
        : { original_name: { [Op.iLike]: `%${text}%` } },
    );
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
      });
      return await picture.save();
    } catch (err) {
      console.log(err);
      throw new Error(`Error when adding the picture to the database!`);
    }
  },

  async deletePicture(key, userId) {
    try {
      await deleteFileFromS3(`${userId}/${key}`, "photos");
      await deleteFileFromS3(`${userId}/${key}_t`, "photos");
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

  async getAllPictures() {
    return await Picture.findAll({
      order: [["id", "ASC"]],
    });
  },
};
