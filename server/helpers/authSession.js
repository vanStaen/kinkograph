import jsonwebtoken from "jsonwebtoken";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export const GUEST_USER_ID = "guest";

// The access token carries the user's admin flag. It is never re-signed
// from itself: once it has expired, a new one is issued from the refresh
// token with the admin flag read again from the database, so a change of
// rights takes effect within ACCESS_TOKEN_EXPIRES_IN.
export const ACCESS_TOKEN_EXPIRES_IN = "15m";

// "Remember me": the session survives browser restarts and stays alive as
// long as the user comes back at least once every 30 days.
export const REMEMBER_ME_MAX_AGE_MS = 30 * DAY_IN_MS;
export const REMEMBER_ME_REFRESH_EXPIRES_IN = "30d";

// Without "Remember me" (and for access-code and guest sessions): the cookie
// is a browser-session cookie (gone when the browser is closed), and the
// refresh token keeps the user logged in while the browser stays open, up to
// a day without activity.
export const SESSION_REFRESH_EXPIRES_IN = "1d";

export const signAccessToken = (userId, isAdmin) =>
  jsonwebtoken.sign(
    { userId, isAdmin: Boolean(isAdmin) },
    process.env.AUTH_SECRET_KEY,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );

// The refresh token only identifies the user: rights are never taken from it.
export const signRefreshToken = (userId, remember) =>
  jsonwebtoken.sign({ userId }, process.env.AUTH_SECRET_KEY_REFRESH, {
    expiresIn: remember
      ? REMEMBER_ME_REFRESH_EXPIRES_IN
      : SESSION_REFRESH_EXPIRES_IN,
  });

// cookie-session reads its cookie options from req.sessionOptions on each
// response: a maxAge makes the cookie persistent, none makes it a
// browser-session cookie.
export const applyCookieLifetime = (req, remember) => {
  if (!req.sessionOptions) {
    return;
  }
  req.sessionOptions.maxAge = remember ? REMEMBER_ME_MAX_AGE_MS : undefined;
};

/**
 * Keeps the session alive while the user is active: a new refresh token (and
 * cookie expiry) on each request, and the "Remember me" choice.
 */
export const renewSession = (req, userId, remember) => {
  const rememberMe = Boolean(remember);
  req.session.refreshToken = signRefreshToken(userId, rememberMe);
  req.session.remember = rememberMe;
  applyCookieLifetime(req, rememberMe);
};

/**
 * Opens a session (at login, with an access code or as a guest): stores
 * fresh access and refresh tokens in the session cookie and sets how long
 * the cookie lives.
 */
export const setAuthSession = (req, { userId, isAdmin }, remember) => {
  req.session.token = signAccessToken(userId, isAdmin);
  renewSession(req, userId, remember);
};

export const verifyToken = (token, secret) => {
  if (!token || typeof token !== "string" || !secret) {
    return null;
  }
  try {
    const decoded = jsonwebtoken.verify(token, secret);
    return decoded?.userId ? decoded : null;
  } catch {
    return null;
  }
};

/**
 * Whether the session was opened with "Remember me". Sessions created before
 * the flag was stored only had a refresh token when "Remember me" was ticked.
 */
export const isRememberedSession = (session) =>
  typeof session?.remember === "boolean"
    ? session.remember
    : Boolean(session?.refreshToken);
