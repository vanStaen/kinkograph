import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// A user following another one: `followerId` follows `followingId`. One way
// only, no approval needed. Removed with either account (ON DELETE CASCADE).
export const Follow = sequelize.sequelize.define(
  "follow",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    followerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    followingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
  },
  {
    indexes: [{ unique: true, fields: ["followerId", "followingId"] }],
  },
);
