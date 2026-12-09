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

  // Pictures whose fingerprint matches more than `threshold` % of this one,
  // the most similar first, each with its `similarity` (0-100).
  async getSimilarPicturesByFingerPrint(id, fingerprint, threshold) {
    if (!fingerprint) {
      return [];
    }
    const allPictures = await Picture.findAll({
      where: {
        id: {
          [Op.not]: id,
        },
      },
    });
    return allPictures
      .filter((picture) => picture.fingerprint)
      .map((picture) => ({
        ...picture.get({ plain: true }),
        similarity: fingerprintSimilarity(picture.fingerprint, fingerprint),
      }))
      .filter((picture) => picture.similarity > threshold)
      .sort((a, b) => b.similarity - a.similarity);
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
