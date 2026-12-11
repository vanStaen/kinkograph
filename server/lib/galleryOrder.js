import { literal } from "sequelize";

// The seed of a random order: a whole number, so that it can be put in SQL
export const MAX_RANDOM_SEED = 2 ** 31 - 1;
export const toRandomSeed = (value) => {
  const seed = Number(value);
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_RANDOM_SEED
    ? seed
    : 0;
};

/**
 * The order of the gallery: the newest pictures first, the oldest first,
 * or shuffled. A shuffle is the same for the same seed, so that the pages
 * of one visit follow each other without repeating a picture.
 */
export const galleryOrder = (sort, seed) => {
  switch (sort) {
    case "oldest":
      return [["id", "ASC"]];
    case "random":
      return [
        [literal(`md5(CAST("id" AS TEXT) || '-${toRandomSeed(seed)}')`), "ASC"],
        ["id", "DESC"],
      ];
    default:
      return [["id", "DESC"]];
  }
};
