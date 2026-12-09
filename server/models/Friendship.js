import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

export const FRIENDSHIP_PENDING = "pending";
export const FRIENDSHIP_ACCEPTED = "accepted";

// A friendship between two users: requested by `requesterId`, "pending"
// until `addresseeId` accepts it ("accepted", on `acceptedAt`). There is at
// most one row for a pair of users, whoever asked. Removed with either
// account (ON DELETE CASCADE).
export const Friendship = sequelize.sequelize.define(
  "friendship",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    requesterId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    addresseeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: FRIENDSHIP_PENDING,
    },
    acceptedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    indexes: [{ unique: true, fields: ["requesterId", "addresseeId"] }],
  },
);
