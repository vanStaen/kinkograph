import { Op } from "sequelize";

import { FavoriteEvent } from "../../models/FavoriteEvent.js";
import { notificationService } from "./notificationService.js";

const toIds = (list) =>
  Array.isArray(list)
    ? [...new Set(list.map(Number).filter((id) => Number.isInteger(id)))]
    : [];

/** The ids added to and removed from a list of favorites */
export const diffFavorites = (before, after) => {
  const previous = new Set(toIds(before));
  const next = new Set(toIds(after));
  return {
    added: [...next].filter((id) => !previous.has(id)),
    removed: [...previous].filter((id) => !next.has(id)),
  };
};

export const favoriteEventService = {
  /**
   * Records when pictures were added to a user's favorites (now), and
   * forgets the ones removed from them. Bookkeeping for the profile
   * activity: it never fails the saving of the favorites.
   */
  async recordChanges(userId, before, after) {
    const { added, removed } = diffFavorites(before, after);
    try {
      if (added.length > 0) {
        await FavoriteEvent.bulkCreate(
          added.map((pictureId) => ({ userId, pictureId })),
          { ignoreDuplicates: true },
        );
        // Their uploaders are told (not awaited: never delays the saving)
        notificationService.picturesFavorited(userId, added);
      }
      if (removed.length > 0) {
        await FavoriteEvent.destroy({
          where: { userId, pictureId: { [Op.in]: removed } },
        });
      }
    } catch (err) {
      console.error(
        `Could not record the favorites of the user #${userId}:`,
        err?.message ?? err,
      );
    }
  },

  /** The latest pictures a user added to their favorites, newest first */
  async getLatest(userId, limit) {
    return FavoriteEvent.findAll({
      where: { userId },
      order: [["createdAt", "DESC"]],
      limit,
    });
  },
};
