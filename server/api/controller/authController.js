import { Router } from "express";
import { authService } from "../service/authService.js";
const router = Router();

// Login
router.post("/login", async (req, res) => {
  try {
    if (!req.body.email && !req.body.username) {
      throw new Error("Please provide at least an 'Email' or a 'Username'");
    }
    // email and username are both optional (one of them is enough): the
    // one not used may be missing or null
    for (const field of ["email", "username", "pwd"]) {
      if (req.body[field] != null && typeof req.body[field] !== "string") {
        throw new Error(`'${field}' must be a string`);
      }
    }
    if (req.body.remind === undefined) {
      throw new Error("The 'remind me'-flag shoud not be missing!");
    }
    const result = await authService.login(
      req,
      req.body.email,
      req.body.username,
      req.body.pwd,
      req.body.remind,
    );
    res.status(200).json({
      result,
    });
  } catch (err) {
    res.status(403).json({
      result: {
        access: false,
        error: `${err}`,
      },
    });
  }
});

// Logout
router.delete("/logout", async (req, res) => {
  try {
    const logoutSuccess = await authService.logout(req);
    if (logoutSuccess) {
      res.status(204).json({
        success: logoutSuccess,
      });
    } else {
      throw new Error("Error during Logout!");
    }
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// ResetGuestAccess
router.delete("/resetGuestAccess", async (req, res) => {
  try {
    const resetGuestAccess = await authService.resetGuestAccess(req);
    res.status(204).json({
      success: resetGuestAccess,
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Has access?
router.get("/access", async (req, res) => {
  try {
    const hasAccess = await authService.access(req);
    if (hasAccess) {
      res.status(200).json({
        access: hasAccess,
      });
    } else {
      res.status(200).json({
        access: false,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Has validCode?
router.post("/code", async (req, res) => {
  try {
    if (!req.body.code || typeof req.body.code !== "string") {
      throw new Error("Please provide a code to login!");
    }
    const result = await authService.code(req, req.body.code);
    if (result.access) {
      res.status(200).json(result);
    } else {
      res.status(200).json({
        access: false,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Is anonym guest?
router.get("/guest", async (req, res) => {
  try {
    const result = await authService.guest(req);
    if (result.access) {
      res.status(200).json(result);
    } else {
      res.status(200).json({
        access: false,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

export { router };
