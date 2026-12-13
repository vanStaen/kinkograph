import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

export const User = sequelize.sequelize.define("user", {
  id: {
    type: DataTypes.INTEGER,
    field: "id",
    autoIncrement: true,
    primaryKey: true,
  },
  lastname: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  firstname: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true,
    validate: {
      isEmail: true,
    },
  },
  pwd: {
    type: DataTypes.STRING,
    required: true,
  },
  access_code: {
    type: DataTypes.STRING,
    required: false,
  },
  avatar: {
    type: DataTypes.STRING,
    required: false,
  },
  // The S3 key of the cover picture of the profile (users bucket)
  cover: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  emailSettings: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: "{}",
  },
  profilSettings: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: "{}",
  },
  language: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: "en",
  },
  gender: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 3,
  },
  verifiedEmail: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  archived: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  // When the account was archived (null while it is not). Set by the admin
  // page when archiving, cleared when restoring. Accounts archived before
  // this column existed get their last change (see lib/schemaUpdates.js).
  archivedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  // The user archived their account themselves (from the settings page):
  // logging in again reactivates it. An account archived by an admin is not
  // reactivated by a login.
  selfArchived: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  // How many times the user changed their username (see
  // USERNAME_MAX_CHANGES in helpers/usernameRules.js)
  username_changes: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  last_login: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  is_admin: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  // When the last summary of new pictures was sent (see lib/digest.js)
  last_digest_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  // When the last daily email about favorited pictures was sent (see
  // lib/favoritedMail.js)
  last_favorited_mail_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  nb_picture_at_last_login: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  favorites: {
    type: DataTypes.ARRAY(DataTypes.INTEGER),
    defaultValue: [],
  },
});
