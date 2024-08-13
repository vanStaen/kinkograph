import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

export const Tag = sequelize.sequelize.define("tag", {
  id: {
    type: DataTypes.INTEGER,
    field: "id",
    autoIncrement: true,
    primaryKey: true,
  },
  tag: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});
