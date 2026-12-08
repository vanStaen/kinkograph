import cookieSession from "cookie-session";
import "../helpers/loadEnv.js";

// cookie-session (v2) takes its cookie options at the top level: a nested
// `cookie: {...}` object is ignored (it was, until now: the cookie was a
// browser-session cookie, and not marked Secure).
//
// - maxAge is set per request from the "Remember me" choice, see
//   server/helpers/authSession.js.
// - secure is left unset: the cookie is then marked Secure automatically on
//   https requests ("trust proxy" is on, so behind Heroku's router this
//   follows X-Forwarded-Proto), while http on localhost keeps working.
// - domain is left unset: a host-only cookie. www.kinkograph.com redirects
//   to kinkograph.com, so the app only runs on kinkograph.com (and on
//   kinkograph.herokuapp.com, where a "kinkograph.com" domain would make the
//   browser reject the cookie). Existing sessions are host-only cookies too.
export default cookieSession({
  name: "session",
  keys: [
    process.env.COOKIE_KEY_1,
    process.env.COOKIE_KEY_2,
    process.env.COOKIE_KEY_3,
  ].filter(Boolean),
  httpOnly: true,
  sameSite: "lax",
});
