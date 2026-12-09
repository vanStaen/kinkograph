import Sequelize from "sequelize";
import { sequelize } from "../helpers/sequelizedb.js";
import { User } from "./User.js";
import { Picture } from "./Picture.js";
import { Tag } from "./Tag.js";
// Collection also declares the User <-> Collection association.
import { Collection } from "./Collection.js";
import { Appsetting } from "./Appsetting.js";

const db = {
  User,
  Picture,
  Tag,
  Collection,
  Appsetting,
  sequelize: sequelize.sequelize,
  Sequelize,
};

export default db;
