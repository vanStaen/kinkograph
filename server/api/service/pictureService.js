import { Op } from "sequelize";
import { DateTime } from "luxon";

import { Picture } from "../../models/Picture.js";
import { createFingerPrintImage } from "../../helpers/createFingerPrintImage.js";
import { fingerprintSimilarity } from "../../helpers/fingerprintSimilarity.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";

export const pictureService = {
  async addPicture(original_name, original_type, key, maxWidth, maxHeight) {
    try {
      // TODO: fix finger print
      // const fingerprint = await createFingerPrintImage();
      const fingerprint = null;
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
      await Picture.destroy({
        where: {
          key,
        },
      });
      await deleteFileFromS3(`${userId}/${key}`, 'photos');
      await deleteFileFromS3(`${userId}/${key}_t`, 'photos');
    } catch (err) {
      console.log(err);
      throw new Error(`Error when deleting the picture in the database!`);
    }
  },

  async getPictures(showMissing, limit, offset, filter, order) {
    let limitFormated = limit;
    if (parseInt(limit) === 0) {
      limitFormated = null;
    }
    if (filter) {
      const filterFormated = filter.map((element) => ({
        [Op.like]: `%"${element}"%`,
      }));
      return await Picture.findAll({
        where: {
          tags_missing: showMissing,
          tags: {
            [Op.and]: filterFormated,
          },
        },
        limit: limitFormated,
        offset,
        order: [["id", order]],
      });
    } else {
      return await Picture.findAll({
        where: {
          tags_missing: showMissing,
        },
        limit: limitFormated,
        offset,
        order: [["id", order]],
      });
    }
  },

  async countPictures(showMissing, filter) {
    if (filter) {
      const filterFormated = filter.map((element) => ({
        [Op.like]: `%"${element}"%`,
      }));
      const { count } = await Picture.findAndCountAll({
        where: {
          tags_missing: showMissing,
          tags: {
            [Op.and]: filterFormated,
          },
        },
      });
      return count;
    } else {
      const { count } = await Picture.findAndCountAll({
        where: {
          tags_missing: showMissing,
        },
      });
      return count;
    }
  },

  async countPicturesSinceDays(days) {
    const dateTimeMinusDays = DateTime.local().minus({ days });
    const formatedDateTimeMinusDays = dateTimeMinusDays
      .toString()
      .split("T")[0];
    const { count } = await Picture.findAndCountAll({
      where: {
        createdAt: {
          [Op.gte]: `${formatedDateTimeMinusDays} 00:00:00.000+00`,
        },
      },
    });
    return count;
  },

  async getPictureByName(name) {
    return await Picture.findOne({
      where: {
        original_name: name,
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
    const filterFormated = ids.map((id) => ({
      id,
    }));
    return await Picture.findAll({
      where: {
        [Op.or]: filterFormated,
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
    const filterFormated = tags.map((element) => ({
      [Op.like]: `%"${element}"%`,
    }));
    return await Picture.findAll({
      attributes: ["id", "tags"],
      where: {
        tags_missing: showMissing,
        tags: {
          [Op.and]: filterFormated,
        },
      },
      order: [["id", order]],
    });
  },

  async getAllPictures() {
    return await Picture.findAll({
      order: [["id", "ASC"]],
    });
  },
};
