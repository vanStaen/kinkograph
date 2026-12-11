import { Router } from "express";

import { requireAdmin } from "../../middleware/guards.js";
import { adminService, AdminError } from "../service/adminService.js";
import { maintenanceService } from "../service/maintenanceService.js";
import { backupService } from "../service/backupService.js";
import { contactService, ContactError } from "../service/contactService.js";
import { router as emailsRouter } from "./adminEmailsController.js";

const router = Router();

// The errors of the services that tell the admin what is wrong (400, 403,
// 404, 409, a refusal of S3...), with their own status
const isClientError = (err) =>
  err instanceof AdminError ||
  err instanceof ContactError ||
  (Number.isInteger(err?.status) &&
    err.status >= 400 &&
    (err.status < 500 || err.expose === true));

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

// Danger zone: the backups of the database, on S3 (newest first)
router.get("/backups", requireAdmin, async (req, res) => {
  try {
    res.status(200).json({ backups: await backupService.list() });
  } catch (err) {
    sendError(res, err);
  }
});

// Saves every table of the database in a new backup file
router.post("/backups", requireAdmin, async (req, res) => {
  try {
    res.status(201).json(await backupService.create());
  } catch (err) {
    sendError(res, err);
  }
});

// Replaces all the content of the database with a backup: { key }
router.post("/backups/restore", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await backupService.restore(req.body?.key));
  } catch (err) {
    sendError(res, err);
  }
});

// Deletes a backup file, for good: { key }
router.delete("/backups", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await backupService.remove(req.body?.key));
  } catch (err) {
    sendError(res, err);
  }
});

// Contact tab: the messages written to the team, by thread
router.get("/contact", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await contactService.getAdminThreads());
  } catch (err) {
    sendError(res, err);
  }
});

// Marks the messages of a thread as read by the team: { key }
router.post("/contact/read", requireAdmin, async (req, res) => {
  try {
    await contactService.markThreadAsRead(req.body?.key);
    res.status(200).json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

// Marks a thread as resolved, or reopens it: { key, resolved }
router.post("/contact/resolve", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(
        await contactService.setThreadResolved(
          req.body?.key,
          req.body?.resolved,
        ),
      );
  } catch (err) {
    sendError(res, err);
  }
});

// Answers a member, as "kinkograph": { userId, text }
router.post("/contact/reply", requireAdmin, async (req, res) => {
  try {
    res
      .status(201)
      .json(await contactService.reply(req.body?.userId, req.body?.text));
  } catch (err) {
    sendError(res, err);
  }
});

// Edits the text of an answer of the team: { text }
router.patch("/contact/messages/:id", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(await contactService.editMessage(req.params.id, req.body?.text));
  } catch (err) {
    sendError(res, err);
  }
});

// Deletes an answer of the team
router.delete("/contact/messages/:id", requireAdmin, async (req, res) => {
  try {
    await contactService.deleteMessage(req.params.id);
    res.status(200).json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

// The emails Kinkograph sends (Emails tab), see adminEmailsController.js
router.use("/emails", emailsRouter);

export { router };
