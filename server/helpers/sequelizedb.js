import Sequelize from "sequelize";
import "./loadEnv.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined (see README: Environment)");
}

export const sequelize = {
  sequelize: new Sequelize(process.env.DATABASE_URL, {
    dialect: "postgres",
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
  }),
};

export const DataTypes = Sequelize.DataTypes;
