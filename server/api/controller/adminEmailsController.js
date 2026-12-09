import { Router } from "express";

import { requireAdmin } from "../../middleware/guards.js";
import {
  emailTemplateService,
  EmailTemplateError,
} from "../service/emailTemplateService.js";
import { mailService } from "../service/mailService.js";
import { User } from "../../models/User.js";

// The Emails tab of the admin page: edit the emails Kinkograph sends.
// Mounted on /admin/emails by adminController.js. Admin only.
const router = Router();

const sendError = (res, err) => {
  if (err instanceof EmailTemplateError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal error" });
};

// Every template, with its variables
router.get("/", requireAdmin, async (req, res) => {
  try {
    res.status(200).json(await emailTemplateService.listTemplates());
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/:key", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(await emailTemplateService.getTemplate(req.params.key));
  } catch (err) {
    sendError(res, err);
  }
});

// Save an edited version: { subject, html }
router.put("/:key", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(await emailTemplateService.saveTemplate(req.params.key, req.body));
  } catch (err) {
    sendError(res, err);
  }
});

// Back to the default text
router.delete("/:key", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(await emailTemplateService.resetTemplate(req.params.key));
  } catch (err) {
    sendError(res, err);
  }
});

// A draft { subject, html } rendered with the sample values
router.post("/:key/preview", requireAdmin, async (req, res) => {
  try {
    res
      .status(200)
      .json(emailTemplateService.renderSample(req.params.key, req.body));
  } catch (err) {
    sendError(res, err);
  }
});

// Send a draft { subject, html }, with the sample values, to the logged-in
// admin's own email address
router.post("/:key/test", requireAdmin, async (req, res) => {
  try {
    // Checks the key and the draft before anything is looked up or sent
    emailTemplateService.renderSample(req.params.key, req.body);
    const admin = await User.findByPk(req.userId, { attributes: ["email"] });
    if (!admin?.email) {
      throw new EmailTemplateError("Your account has no email address.");
    }
    const sent = await mailService.sendTest(
      admin.email,
      req.params.key,
      req.body,
    );
    if (!sent) {
      throw new EmailTemplateError("The test email could not be sent.", 502);
    }
    res.status(200).json({ sent: true, to: admin.email });
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
