import { Router } from "express";

import { isMember, requireMember } from "../../middleware/guards.js";
import { contactService, ContactError } from "../service/contactService.js";

const router = Router();

const sendError = (res, err) => {
  if (err instanceof ContactError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal error" });
};

// Visitors: a few messages an hour from one address
const VISITOR_MAX_MESSAGES = 5;
const VISITOR_WINDOW_IN_MS = 60 * 60 * 1000;
const visitorMessages = new Map();

/** Whether this address may send one more message now (and counts it) */
export const allowVisitorMessage = (ip, now = Date.now()) => {
  for (const [key, times] of visitorMessages) {
    const recent = times.filter((t) => now - t < VISITOR_WINDOW_IN_MS);
    if (recent.length) visitorMessages.set(key, recent);
    else visitorMessages.delete(key);
  }
  const times = visitorMessages.get(ip) ?? [];
  if (times.length >= VISITOR_MAX_MESSAGES) return false;
  visitorMessages.set(ip, [...times, now]);
  return true;
};

export const resetVisitorLimit = () => visitorMessages.clear();

// The contact thread of the logged-in member
router.get("/", requireMember, async (req, res) => {
  try {
    res.status(200).json(await contactService.getThread(req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

// Number of answers of the team the member has not read yet
router.get("/unread", requireMember, async (req, res) => {
  try {
    res
      .status(200)
      .json({ count: await contactService.getUnreadCount(req.userId) });
  } catch (err) {
    sendError(res, err);
  }
});

// Write to the team: { text } as a member, else { name, email, text }
router.post("/", async (req, res) => {
  try {
    if (isMember(req)) {
      return res
        .status(201)
        .json(await contactService.sendFromUser(req.userId, req.body?.text));
    }
    if (!allowVisitorMessage(req.ip ?? "unknown")) {
      throw new ContactError(429, "Too many messages, please try again later");
    }
    res.status(201).json(await contactService.sendFromVisitor(req.body));
  } catch (err) {
    sendError(res, err);
  }
});

// Mark the answers of the team as read
router.post("/read", requireMember, async (req, res) => {
  try {
    await contactService.markAsRead(req.userId);
    res.status(200).json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
