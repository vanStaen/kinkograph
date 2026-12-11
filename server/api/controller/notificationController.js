import { Router } from "express";

import { inAppNotificationService } from "../service/inAppNotificationService.js";
import { requireMember } from "../../middleware/guards.js";

// The notifications of the app (the bell), for users with an account
const router = Router();

const sendError = (res, err) => {
  console.error(err);
  res.status(500).json({ error: "The notifications could not be loaded" });
};

router.get("/", requireMember, async (req, res) => {
  try {
    res.status(200).json(await inAppNotificationService.list(req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

router.post("/read", requireMember, async (req, res) => {
  try {
    res
      .status(200)
      .json(await inAppNotificationService.markAllRead(req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

router.delete("/:id", requireMember, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Unknown notification" });
    return;
  }
  try {
    res.status(200).json(await inAppNotificationService.remove(req.userId, id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "The notification could not be removed" });
  }
});

export { router };
