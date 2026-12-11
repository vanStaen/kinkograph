import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// A notification shown in the app (the bell of the gallery): a friend
// request, a new follower, pictures reviewed... `kind` is one of
// IN_APP_NOTIFICATIONS (lib/userSettings.js), `data` its details as JSON
// (who, how many). Removed with the account (ON DELETE CASCADE).
export const Notification = sequelize.sequelize.define(
  "notification",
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
    kind: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    data: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "{}",
    },
    read: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    indexes: [{ fields: ["userId", "createdAt"] }],
  },
);
