import cookieSession from "cookie-session";
import "../helpers/loadEnv.js";

const SEVEN_DAYS_IN_MS = 7 * 24 * 60 * 60 * 1000;

export default cookieSession({
  name: "session",
  keys: [
    process.env.COOKIE_KEY_1,
    process.env.COOKIE_KEY_2,
    process.env.COOKIE_KEY_3,
  ],
  cookie: {
    secure: true, // https only
    domain: "kinkograph.com",
    maxAge: SEVEN_DAYS_IN_MS,
  },
});
