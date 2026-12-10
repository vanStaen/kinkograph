import { sequelize, DataTypes } from "../helpers/sequelizedb.js";

// A message of the contact conversation with "kinkograph": the team,
// answering from the admin page. A thread is either a member's (userId) or a
// visitor's (visitorEmail, answered by email). Removed with the account of
// its member (ON DELETE CASCADE).
export const Contactmessage = sequelize.sequelize.define("contactmessage", {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  // The member of the thread, or null for a visitor
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: { model: "users", key: "id" },
    onDelete: "CASCADE",
  },
  visitorName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  visitorEmail: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  text: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  // Written by the team (an answer), else by the member or visitor
  fromAdmin: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  // Read by whom it was written to: the team, or the member for an answer
  read: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  // An admin marked the conversation as resolved. A thread is resolved
  // when its last message is: a new message (false) reopens it.
  resolved: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
});
