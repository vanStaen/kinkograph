// Route guards. `req.isAuth` / `req.isAdmin` are set by the isAuth middleware.

export const requireAuth = (req, res, next) => {
  if (!req.isAuth) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.isAdmin) {
    return res
      .status(401)
      .json({ error: "You do not have administrator rights." });
  }
  next();
};
