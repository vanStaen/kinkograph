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
import { getDevUserId } from "../lib/devUser.js";

// Local development shortcut: requests from this machine are authenticated
// as a user chosen in the "Dev" tab of the admin page (DEV_USER_ID, else the
// user 1, by default), so that the app can be used without logging in. It
// must be explicitly enabled (`npm run dev:backend` sets DEV_AUTH_BYPASS=true)
// and is never available in production.
export const isDevBypassEnabled = () =>
  process.env.DEV_AUTH_BYPASS === "true" &&
  process.env.NODE_ENV !== "production";

/**
 * Whether the dev login shortcut applies to this request: enabled, and the
 * request comes from this machine. The /dev routes only exist then.
 */
export const isDevBypassRequest = (req) =>
  isDevBypassEnabled() && isLoopbackRequest(req);

if (isDevBypassEnabled()) {
  console.warn(
    `>>>> DEV_AUTH_BYPASS: local requests are authenticated as the user ${getDevUserId()} (change it in the Dev tab of the admin page) <<<<`,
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

/**
 * The dev login shortcut: the chosen user, with the admin rights the database
 * gives them, so that the app is seen exactly as this user sees it.
 */
const loadDevRights = async () => {
  const userId = getDevUserId();
  try {
    const rights = await loadRights(userId);
    return { userId, isAdmin: Boolean(rights?.isAdmin) };
  } catch (err) {
    console.error(
      "Could not load the rights of the dev user:",
      err?.message ?? err,
    );
    return { userId, isAdmin: false };
  }
};

let reportedRemoteAddress = false;

export default async (req, _, next) => {
  if (isDevBypassEnabled()) {
    if (isLoopbackRequest(req)) {
      const { userId, isAdmin } = await loadDevRights();
      req.isAuth = true;
      req.isAdmin = isAdmin;
      req.userId = userId;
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
