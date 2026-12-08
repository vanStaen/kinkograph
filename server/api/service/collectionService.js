import { Collection } from "../../models/Collection.js";
import { v4 as uuid } from "uuid";
import {
  isCollectionOwner,
  isSharedWith,
  serializeCollection,
} from "../../helpers/serializers.js";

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
