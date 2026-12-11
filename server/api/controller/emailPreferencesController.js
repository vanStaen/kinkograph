import { Router } from "express";
import {
  emailPreferencesService,
  EmailPreferencesError,
} from "../service/emailPreferencesService.js";

// The email preferences of the unsubscribe link of the emails, without
// logging in: the token of the link (see lib/emailPreferences.js) says which
// account. Mounted on /emailsettings.
export const router = Router();

const answerError = (res, err) => {
  if (err instanceof EmailPreferencesError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal error" });
};

// The email settings of the account of the token
router.get("/:token", async (req, res) => {
  try {
    res.status(200).json(await emailPreferencesService.get(req.params.token));
  } catch (err) {
    answerError(res, err);
  }
});

// Changes some of them: { settings: { digest: "never", ... } }
router.put("/:token", async (req, res) => {
  try {
    res
      .status(200)
      .json(
        await emailPreferencesService.update(
          req.params.token,
          req.body?.settings,
        ),
      );
  } catch (err) {
    answerError(res, err);
  }
});

// Turns every email off: the button of the page, and the one-click
// unsubscribe of mail clients (RFC 8058, the List-Unsubscribe header)
router.post("/unsubscribe/:token", async (req, res) => {
  try {
    res
      .status(200)
      .json(await emailPreferencesService.unsubscribeAll(req.params.token));
  } catch (err) {
    answerError(res, err);
  }
});
