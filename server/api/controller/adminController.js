import { Router } from "express";

import { requireAdmin } from "../../middleware/guards.js";
import { adminService, AdminError } from "../service/adminService.js";
import { router as emailsRouter } from "./adminEmailsController.js";

const router = Router();

const sendError = (res, err) => {
  if (err instanceof AdminError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal error" });
};

// The guard is set per route (not with router.use), so that a GET on the
// /admin page itself still falls through to the React app.

// Statistics about the users, the pictures and the usage of the app
router.get("/stats", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await adminService.getStats());
  } catch (err) {
    sendError(res, err);
  }
});

// Archive or restore an account: { archived: true | false }
router.post("/users/:id/archive", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(
        await adminService.setArchived(
          req.userId,
          Number(req.params.id),
          req.body?.archived,
        ),
      );
  } catch (err) {
    sendError(res, err);
  }
});

// Delete an archived account and everything that belongs to it, for good
router.delete("/users/:id", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(await adminService.deleteUser(req.userId, Number(req.params.id)));
  } catch (err) {
    sendError(res, err);
  }
});

// The emails Kinkograph sends (Emails tab), see adminEmailsController.js
router.use("/emails", emailsRouter);

export { router };
