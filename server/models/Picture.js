import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

export const Picture = sequelize.sequelize.define("picture", {
  id: {
    type: DataTypes.INTEGER,
    field: "id",
    autoIncrement: true,
    primaryKey: true,
  },
  tags: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  original_name: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  original_type: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  maxWidth: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  maxHeight: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  tags_missing: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
  adult_content: {
    type: DataTypes.BOOLEAN,
    allowNull: true,
  },
  key: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  fingerprint: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  similar: {
    type: DataTypes.ARRAY(DataTypes.INTEGER),
    defaultValue: [],
  },
});
