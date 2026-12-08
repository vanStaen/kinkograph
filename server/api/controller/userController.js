import { Router } from "express";
import { userService } from "../service/userService.js";
const router = Router();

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

// POST store Favorites
router.patch("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    await userService.updateUser(req.userId, { input: req.body.input });
    res.status(201).json({ message: "Success! The updates have been saved." });
  } catch (err) {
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
