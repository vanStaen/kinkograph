import { Router } from "express";

import { isDevBypassRequest } from "../../middleware/isAuth.js";
import { getDevUserId, setDevUserId } from "../../lib/devUser.js";
import { User } from "../../models/User.js";

// Development only: choose the user the dev login shortcut authenticates as
// (the "Dev" tab of the admin page). These routes only exist with the
// shortcut on (DEV_AUTH_BYPASS=true, outside production) and for requests
// from this machine: anywhere else they answer 404, as an unknown route.

const router = Router();

export const devOnly = (req, res, next) => {
  if (!isDevBypassRequest(req)) {
    return res.status(404).json({ error: "Not found" });
  }
  next();
};

const DEV_USER_ATTRIBUTES = [
  "id",
  "username",
  "firstname",
  "lastname",
  "is_admin",
  "archived",
];

const sendError = (res, err) => {
  console.error(err);
  res.status(500).json({ error: "Internal error" });
};

// The guard is set per route (not with router.use), so that a GET on /dev
// itself still falls through to the React app.

// Tells the client that it runs in development: 404 everywhere else
router.get("/status", devOnly, (req, res) => {
  res.status(200).json({ devMode: true, userId: getDevUserId() });
});

// The users to choose from
router.get("/users", devOnly, async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: DEV_USER_ATTRIBUTES,
      order: [["id", "ASC"]],
    });
    res.status(200).json({
      userId: getDevUserId(),
      users: users.map((user) => user.get?.({ plain: true }) ?? user),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// The user local requests are authenticated as
router.get("/user", devOnly, (req, res) => {
  res.status(200).json({ userId: getDevUserId() });
});

// Be another user: { userId }
router.put("/user", devOnly, async (req, res) => {
  try {
    const userId = Number(req.body?.userId);
    if (!Number.isInteger(userId) || userId < 1) {
      return res.status(400).json({ error: "Invalid user id" });
    }
    const user = await User.findByPk(userId, { attributes: ["id"] });
    if (!user) {
      return res.status(404).json({ error: `No user with the id ${userId}` });
    }
    res.status(200).json({ userId: setDevUserId(userId) });
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
