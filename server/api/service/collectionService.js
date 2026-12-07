import { Collection } from "../../models/Collection.js";
import { User } from "../../models/User.js";
import { uuid } from "../../helpers/uuid.js";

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
    const collection = await Collection.findOne({
      // TODO check if userId is the owner,
      // or if set as private and userId to be found in sharedWith array
      where: {
        uuid: collectionUuid,
      },
      include: [{ model: User, attributes: ["username"] }],
    });
    if (!collection) {
      throw new Error("Collection not found");
    }
    // Expose who owns the moodboard, and whether the visitor is the owner,
    // without leaking any other information about the owner.
    const { user, ...data } = collection.get({ plain: true });
    return {
      ...data,
      ownerUsername: user ? user.username : null,
      isOwner: !!userId && String(data.userId) === String(userId),
    };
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
    const updateFields = [];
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
