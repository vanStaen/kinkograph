import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// A setting of the whole app, set by an admin (e.g. the maintenance mode).
// The value is stored as JSON.
export const Appsetting = sequelize.sequelize.define("appsetting", {
  key: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
});
