import { Router } from "express";
import { userService } from "../service/userService.js";
import { requireMember } from "../../middleware/guards.js";
const router = Router();

// Answers the error of a user's own change with its status (400 otherwise)
const sendAccountError = (res, err) => {
  const status = err.status ?? 400;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: `${err.message ?? err}` });
};

// Change the password of the logged in user, who gives the current one
router.post("/password", requireMember, async (req, res) => {
  try {
    await userService.changeOwnPassword(
      req.userId,
      req.body?.currentPassword,
      req.body?.newPassword,
    );
    res.status(200).json({ changed: true });
  } catch (err) {
    sendAccountError(res, err);
  }
});

// Change the email of the logged in user: a link to confirm it is sent to
// the new address
router.post("/email/change", requireMember, async (req, res) => {
  try {
    await userService.requestEmailChange(
      req.userId,
      req.body?.password,
      req.body?.email,
    );
    res.status(200).json({ sent: true });
  } catch (err) {
    sendAccountError(res, err);
  }
});

// Archive the account of the logged in user, then log them out: logging in
// again reactivates it
router.post("/archive", requireMember, async (req, res) => {
  try {
    const result = await userService.archiveOwnAccount(req.userId);
    req.session = null;
    res.status(200).json(result);
  } catch (err) {
    sendAccountError(res, err);
  }
});

// Everything kept about the logged in user, as a file to download
router.get("/export", requireMember, async (req, res) => {
  try {
    const data = await userService.exportData(req.userId);
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="kinkograph-data.json"',
    );
    res.status(200).json(data);
  } catch (err) {
    sendAccountError(res, err);
  }
});

// Get all user
router.get("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const getUser = await userService.getUser(req.userId);
    res.status(200).json({
      getUser,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Get all user
router.get("/all", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const getAllUser = await userService.getUsers();
    res.status(200).json({
      getAllUser,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// POST new user
router.post("/", async (req, res) => {
  try {
    if (!req.body.userInput.username) {
      throw new Error(`No username was provided`);
    }
    const canUseAccessCode = req.isAdmin === true;
    if (
      !req.body.userInput.pwd &&
      !(canUseAccessCode && req.body.userInput.access_code)
    ) {
      throw new Error(
        `No means of identification (Password or Access Code) were provided!`,
      );
    }
    const emailTaken = await userService.email(req.body.userInput.email);
    if (emailTaken) {
      throw new Error(`Email already associated with an account!`);
    }
    await userService.addUser(req.body.userInput, {
      isAdmin: canUseAccessCode,
    });
    res.status(201).json({ message: "Success! User has been created." });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Username Taken?
router.post("/taken", async (req, res) => {
  try {
    if (!req.body.username) {
      throw new Error("Please provide a 'Username'");
    }
    const username = req.body.username.toLowerCase();
    const usernameTaken = await userService.taken(username);
    res.status(200).json({
      taken: usernameTaken,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Email exist?
router.post("/email", async (req, res) => {
  try {
    if (!req.body.email) {
      throw new Error("Please provide an email");
    }
    const email = req.body.email.toLowerCase();
    const emailExist = await userService.email(email);
    res.status(200).json({
      exist: emailExist,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Change password
router.post("/changepassword", async (req, res) => {
  try {
    if (!req.body.token) {
      throw new Error("Please provide a token");
    }
    if (!req.body.pwd) {
      throw new Error("Please provide a new password");
    }
    const token = req.body.token;
    const password = req.body.pwd;
    const passwordChanged = await userService.changepassword(token, password);
    res.status(200).json({
      changed: passwordChanged,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Email is verified?
router.post("/emailverified", async (req, res) => {
  try {
    const token = req.body.token;
    const emailIsVerified = await userService.emailverified(token);
    if (emailIsVerified) {
      res.status(200).json({
        emailVerified: emailIsVerified,
      });
    } else {
      res.status(200).json({
        emailVerified: false,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// PATCH the logged in user: names, username, language, settings, favorites
router.patch("/", requireMember, async (req, res) => {
  try {
    await userService.updateUser(req.userId, { input: req.body.input });
    res.status(201).json({ message: "Success! The updates have been saved." });
  } catch (err) {
    if (err.status) return sendAccountError(res, err);
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// token is valid?
router.post("/validtoken", async (req, res) => {
  try {
    if (!req.body.token) {
      throw new Error("Please provide a token");
    }
    const token = req.body.token;
    const tokenValid = await userService.validtoken(token);
    res.status(200).json({
      valid: tokenValid,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

export { router };
