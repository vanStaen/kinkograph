import { Tag } from "../../models/Tag.js";

export const tagService = {
  async getTags() {
    return await Tag.findAll({
      order: [["id", "ASC"]],
    });
  },

  async getTagsCount() {
    const { count } = await Tag.findAndCountAll();
    return count;
  },

  async addTag(tag) {
    try {
      const newTag = new Tag({
        tag,
      });
      return await newTag.save();
    } catch (err) {
      console.log(err);
      throw new Error(`Error when adding the tag to the database!`);
    }
  },

  async checkTagExist(tag) {
    const found = await Tag.findOne({
      where: {
        tag,
      },
    });
    if (!found) {
      return false;
    }
    return true;
  },

  async deleteTag(tag) {
    try {
      await Tag.destroy({
        where: {
          tag,
        },
      });
    } catch (err) {
      console.log(err);
      throw new Error(`Error when deleting the tag in the database!`);
    }
  },
};
