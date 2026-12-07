import jsonwebtoken from "jsonwebtoken";
import { User } from "../models/User.js";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: __dirname + "/./../../.env" });

const devMode = true;

export default async (req, _, next) => {
  // if in development mode
  if (devMode) {
    const host = req.get("host");
    if (host && host.startsWith("localhost")) {
      console.log(">>>> Developement Mode <<<<<");
      req.isAuth = true;
      req.isAdmin = true;
      req.userId = 1;
      req.email = "clement.vanstaen@gmail.com";
      return next();
    }
  }

  // Authorization: Bearer <token>
  const token = req.session.token;
  const refreshToken = req.session.refreshToken;
  // console.log("token", token)
  // console.log("refreshToken", refreshToken)

  // Check tokens are valid:
  if (!token || token === "undefined" || token === "") {
    req.isAuth = false;
    return next();
  }
  let decodedToken;
  try {
    decodedToken = jsonwebtoken.verify(token, process.env.AUTH_SECRET_KEY);
  } catch (err) {
    try {
      // if refreshToken exist = user checked remind me
      decodedToken = jsonwebtoken.verify(
        refreshToken,
        process.env.AUTH_SECRET_KEY_REFRESH,
      );
    } catch (err) {
      console.log(err);
      req.isAuth = false;
      return next();
    }
  }

  // Set Auth variable
  req.isAuth = true;
  req.isAdmin = decodedToken.isAdmin;
  req.userId = decodedToken.userId;

  // Update token in session cookie
  const accessToken = await jsonwebtoken.sign(
    { userId: decodedToken.userId, isAdmin: decodedToken.isAdmin },
    process.env.AUTH_SECRET_KEY,
    { expiresIn: "15m" },
  );

  // console.log("accessToken updated!");
  req.session.token = accessToken;

  // Update refrehstoken in session cookie
  if (refreshToken) {
    const refreshToken = await jsonwebtoken.sign(
      { userId: decodedToken.userId, isAdmin: decodedToken.isAdmin },
      process.env.AUTH_SECRET_KEY_REFRESH,
      { expiresIn: "7d" },
    );
    // console.log("refreshToken updated!");
    req.session.refreshToken = refreshToken;
  }

  if (decodedToken.userId !== "guest" && decodedToken.userId) {
    // Update lastLogin in user table
    await User.update(
      { last_login: Date.now() },
      { where: { id: decodedToken.userId } },
    );
  }

  next();
};
