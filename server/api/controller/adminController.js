import { Router } from "express";

import { requireAdmin } from "../../middleware/guards.js";
import { adminService, AdminError } from "../service/adminService.js";
import { maintenanceService } from "../service/maintenanceService.js";

const router = Router();

// The errors of the services that tell the admin what is wrong (400, 403,
// 404, 409...), with their own status
const isClientError = (err) =>
  err instanceof AdminError ||
  (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500);

const sendError = (res, err) => {
  if (isClientError(err)) {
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

// How many archived accounts were archived for at least 30/60/120/365 days
router.get("/archived-users", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await adminService.countArchived());
  } catch (err) {
    sendError(res, err);
  }
});

// Danger zone: delete for good the accounts archived for at least ?days=
router.delete("/archived-users", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(
        await adminService.deleteArchivedOlderThan(
          req.userId,
          Number(req.query.days),
        ),
      );
  } catch (err) {
    sendError(res, err);
  }
});

// Danger zone: put the app offline for maintenance, or back online.
// { enabled: true | false, message?: string }
router.post("/maintenance", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await maintenanceService.set(req.body));
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
