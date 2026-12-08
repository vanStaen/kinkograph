import { User } from "../models/User.js";
import "../helpers/loadEnv.js";
import {
  GUEST_USER_ID,
  isRememberedSession,
  renewSession,
  signAccessToken,
  verifyToken,
} from "../helpers/authSession.js";
import { isLoopbackRequest } from "../helpers/isLoopbackRequest.js";

// Local development shortcut: requests from this machine are authenticated
// as an admin user, so that the app can be used without logging in. It must
// be explicitly enabled (`npm run dev:backend` sets DEV_AUTH_BYPASS=true) and
// is never available in production.
export const isDevBypassEnabled = () =>
  process.env.DEV_AUTH_BYPASS === "true" &&
  process.env.NODE_ENV !== "production";

if (isDevBypassEnabled()) {
  console.warn(
    ">>>> DEV_AUTH_BYPASS: local requests are authenticated as an admin user <<<<",
  );
} else if (process.env.NODE_ENV === "development") {
  // e.g. `npm run dev` was started before DEV_AUTH_BYPASS was added to the
  // dev:backend script: nodemon reloads the code, not the environment.
  console.warn(
    ">>>> Dev login shortcut is OFF (DEV_AUTH_BYPASS is not 'true'): restart `npm run dev` to enable it <<<<",
  );
}

// Updating last_login is bookkeeping: it must never fail, nor slow down, the
// request.
const recordActivity = (userId) => {
  Promise.resolve()
    .then(() =>
      User.update({ last_login: Date.now() }, { where: { id: userId } }),
    )
    .catch((err) => {
      console.error("Could not update last_login:", err?.message ?? err);
    });
};

/**
 * Reads the rights of the user of an expired access token from the database.
 * Returns null when the user does not exist any more.
 */
const loadRights = async (userId) => {
  if (userId === GUEST_USER_ID) {
    return { userId, isAdmin: false };
  }
  const user = await User.findByPk(userId, { attributes: ["id", "is_admin"] });
  return user ? { userId: user.id, isAdmin: Boolean(user.is_admin) } : null;
};

let reportedRemoteAddress = false;

export default async (req, _, next) => {
  if (isDevBypassEnabled()) {
    if (isLoopbackRequest(req)) {
      req.isAuth = true;
      req.isAdmin = true;
      req.userId = Number(process.env.DEV_USER_ID) || 1;
      return next();
    }
    if (!reportedRemoteAddress) {
      reportedRemoteAddress = true;
      console.warn(
        `>>>> DEV_AUTH_BYPASS: request from ${req.socket?.remoteAddress} is not local (loopback), so it is not logged in automatically <<<<`,
      );
    }
  }

  req.isAuth = false;
  req.isAdmin = false;

  const session = req.session;
  let auth = verifyToken(session?.token, process.env.AUTH_SECRET_KEY);

  if (!auth) {
    // The access token has expired: renew it from the refresh token, with the
    // user's current rights.
    const refresh = verifyToken(
      session?.refreshToken,
      process.env.AUTH_SECRET_KEY_REFRESH,
    );
    if (!refresh) {
      return next();
    }
    try {
      auth = await loadRights(refresh.userId);
    } catch (err) {
      // Database unavailable: answer as not logged in, but keep the session
      // cookie untouched so the next request can try again.
      console.error("Could not load the user's rights:", err?.message ?? err);
      return next();
    }
    if (!auth) {
      req.session = null;
      return next();
    }
    session.token = signAccessToken(auth.userId, auth.isAdmin);
  }

  req.isAuth = true;
  req.isAdmin = Boolean(auth.isAdmin);
  req.userId = auth.userId;

  // Slide the session forward while the user is active.
  renewSession(req, auth.userId, isRememberedSession(session));

  if (auth.userId !== GUEST_USER_ID) {
    recordActivity(auth.userId);
  }

  next();
};
