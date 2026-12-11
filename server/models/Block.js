import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// A user blocking another one: `blockerId` blocked `blockedId`. The blocked
// user can't see the profile of the blocker, follow them or ask them to be
// friends, and the blocker can hide their pictures (see the settings).
// Removed with either account (ON DELETE CASCADE).
export const Block = sequelize.sequelize.define(
  "block",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    blockerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    blockedId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
  },
  {
    indexes: [{ unique: true, fields: ["blockerId", "blockedId"] }],
  },
);
