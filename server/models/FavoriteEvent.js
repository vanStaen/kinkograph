import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// When a user added a picture to their favorites (`createdAt`), for the
// activity of their profile. The favorites themselves stay in
// users.favorites; a row is removed when the picture leaves them. Removed
// with the account or the picture (ON DELETE CASCADE).
export const FavoriteEvent = sequelize.sequelize.define(
  "favoriteevent",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    pictureId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "pictures", key: "id" },
      onDelete: "CASCADE",
    },
  },
  {
    indexes: [{ unique: true, fields: ["userId", "pictureId"] }],
  },
);
