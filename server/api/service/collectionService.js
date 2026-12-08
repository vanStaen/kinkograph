import { Collection } from "../../models/Collection.js";
import { v4 as uuid } from "uuid";

export const collectionService = {
  async getCollectionById(userId, collectionId) {
    return await Collection.findOne({
      // TODO check if userId is the owner,
      // or if set as private and userId to be found in sharedWith array
      where: {
        id: collectionId,
      },
    });
  },

  async getCollectionByUuid(userId, collectionUuid) {
    return await Collection.findOne({
      // TODO check if userId is the owner,
      // or if set as private and userId to be found in sharedWith array
      where: {
        uuid: collectionUuid,
      },
    });
  },

  async getCollections(userId) {
    return await Collection.findAll({
      where: {
        userId,
      },
      order: [["id", "DESC"]],
    });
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

  async updateCollection(userId, collectionId, data) {
    const updateFields = {};
    const updatableFields = [
      "title",
      "desc",
      "pictures",
      "sharedWith",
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
};
