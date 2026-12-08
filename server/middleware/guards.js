// Route guards. `req.isAuth` / `req.isAdmin` are set by the isAuth middleware.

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
