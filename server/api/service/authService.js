import { User } from "../../models/User.js";
import { Picture } from "../../models/Picture.js";
import bcrypt from "bcryptjs";
import { createHash, timingSafeEqual } from "node:crypto";
import { fn, where, col } from "sequelize";
import { GUEST_USER_ID, setAuthSession } from "../../helpers/authSession.js";

// Constant-time comparison of two strings (hashed first, so the lengths
// match and the length of the secret does not leak either)
const sameSecret = (a, b) =>
  timingSafeEqual(
    createHash("sha256").update(String(a)).digest(),
    createHash("sha256").update(String(b)).digest(),
  );

/** The access code of guests (env ACCESS_CODE_GUEST), when one is set */
const isGuestAccessCode = (code) => {
  const guestCode = process.env.ACCESS_CODE_GUEST;
  return Boolean(guestCode) && sameSecret(code, guestCode);
};

// Update last_login and nb_picture_at_last_login in the user table. The
// session is already open: a failure here must not fail the login.
const recordLogin = async (userId) => {
  try {
    const count = await Picture.count({
      where: {
        tags_missing: false,
        offline: false,
      },
    });
    await User.update(
      { last_login: Date.now(), nb_picture_at_last_login: count },
      { where: { id: userId } },
    );
  } catch (err) {
    console.error("Could not update last_login:", err?.message ?? err);
  }
};

// A user who archived their account themselves reactivates it by logging
// in again (not an account archived by an admin). Whether it was.
const reactivateSelfArchived = async (user) => {
  if (!user.archived || !user.selfArchived) {
    return false;
  }
  await User.update(
    { archived: false, archivedAt: null, selfArchived: false },
    { where: { id: user.id } },
  );
  return true;
};

export const authService = {
  async login(req, email, username, password, remindMe) {
    let foundUser;
    if (username) {
      foundUser = await User.findOne({
        where: where(fn("lower", col("username")), fn("lower", username)),
      });
    } else {
      foundUser = await User.findOne({
        where: { email },
      });
    }

    if (!foundUser) {
      throw new Error("User does not exist!");
    } else {
      const isValid = await bcrypt.compare(password, foundUser.pwd);
      if (!isValid) {
        throw new Error("Password is incorrect!");
      }

      // Users must validate their email before being able to log in
      if (foundUser.verifiedEmail === false) {
        throw new Error("Email is not verified!");
      }

      // Start each login from a clean session. Tokens and cookie lifetime
      // depend on "Remember me" (persistent cookie, or browser-session cookie)
      req.session = {};
      setAuthSession(
        req,
        { userId: foundUser.id, isAdmin: foundUser.is_admin },
        remindMe === true,
      );

      await recordLogin(foundUser.id);
      const reactivated = await reactivateSelfArchived(foundUser);

      // Return some data if success
      return {
        access: true,
        id: foundUser.id,
        nb_picture_at_last_login: foundUser.nb_picture_at_last_login,
        ...(reactivated ? { reactivated: true } : {}),
      };
    }
  },

  async logout(req) {
    // delete all session cookie
    req.session = null;
    // Return true if success
    return true;
  },

  async resetGuestAccess(req) {
    if (req.userId === GUEST_USER_ID) {
      // delete all session cookie
      req.session = null;
      // Return true if success
      return true;
    }
  },

  /**
   * Whether the session gives access, and whether it is a guest's: the
   * client must never take a guest session for a member's.
   */
  async access(req) {
    if (req.isAuth !== true) {
      return { access: false, guest: false };
    }
    return { access: true, guest: req.userId === GUEST_USER_ID };
  },

  async code(req, code) {
    // The code shared with guests: a guest session, as the guest access
    if (isGuestAccessCode(code)) {
      return authService.guest(req);
    }

    const foundUser = await User.findOne({
      where: { access_code: code },
    });

    if (!foundUser) {
      throw new Error("Wrong access code!");
    } else {
      // A fresh browser-session: there is no "Remember me" with an access code
      req.session = {};
      setAuthSession(
        req,
        { userId: foundUser.id, isAdmin: foundUser.is_admin },
        false,
      );

      await recordLogin(foundUser.id);

      // Return true if success
      return {
        access: true,
        id: foundUser.id,
        nb_picture_at_last_login: foundUser.nb_picture_at_last_login,
      };
    }
  },

  async guest(req) {
    // A fresh browser-session for an anonymous guest
    req.session = {};
    setAuthSession(req, { userId: GUEST_USER_ID, isAdmin: false }, false);
    return { access: true, id: GUEST_USER_ID };
  },
};
