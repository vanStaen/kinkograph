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
  // An admin confirmed in the "+18" tab that the picture is not 18+: it is
  // no longer suggested there
  adult_checked: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  // The uploader put the picture offline: it is no longer in the gallery
  // (nor in the moderation queue), only on the profile of its uploader
  offline: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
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
  // Who uploaded it: its files are in the folder of this user on S3
  // (`<userId>/<key>`). Null for the pictures uploaded before it was
  // recorded, all in the folder of the user 1. Not a foreign key: the
  // pictures stay in the gallery when the account is deleted.
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
});
