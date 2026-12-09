import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// The emails edited by an admin (see server/lib/emailTemplates.js for the
// defaults). A template without a row here is sent with its default text.
export const Emailtemplate = sequelize.sequelize.define("emailtemplate", {
  key: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  subject: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  html: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
});
