import { Collection } from "../../models/Collection.js";

export const collectionService = {
  async getCollection(userId, collectionId) {
    return await Collection.findOne({
      // TODO check if userId is the owner, or if present in sharedWith array
      where: {
        id: collectionId,
      },
    });
  },

  async getCollections(userId) {
    return await Collection.findAll({
      where: {
        userId: userId,
      },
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
        userId: userId,
        title: title,
      });
      return await newCollecion.save();
    } catch (err) {
      console.log(err);
      throw new Error(`Error when creating the collection!`);
    }
  },

  async updateCollection(userId, collectionId, data) {
    const updateFields = [];
    const updatableFields = [
      "title",
      "desc",
      "here",
      "here",
      "here",
      "here",
      "here",
      "here",
      "here",
      "here",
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
      console.log(err);
    }
  },

  async deleteCollection(collectionId) {
    try {
      await Collection.destroy({
        where: {
          id: collectionId,
        },
      });
      return true;
    } catch (err) {
      console.log(err);
      throw new Error(`Error when deleting the collection in the database!`);
    }
  },
};
