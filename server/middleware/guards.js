// Route guards. `req.isAuth` / `req.isAdmin` are set by the isAuth middleware.
import { GUEST_USER_ID } from "../helpers/authSession.js";

export const requireAuth = (req, res, next) => {
  if (!req.isAuth) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
};

// 401 when not logged in, 403 when logged in without administrator rights
export const requireAdmin = (req, res, next) => {
  if (!req.isAuth) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!req.isAdmin) {
    return res
      .status(403)
      .json({ error: "You do not have administrator rights." });
  }
  next();
};

/** Whether the request comes from a user with an account (not a guest) */
export const isMember = (req) =>
  req.isAuth === true &&
  req.userId !== undefined &&
  req.userId !== null &&
  req.userId !== GUEST_USER_ID;

// 401 when not logged in, 403 to a guest: for what needs an account
export const requireMember = (req, res, next) => {
  if (!req.isAuth) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!isMember(req)) {
    return res.status(403).json({ error: "You need an account for this." });
  }
  next();
};
