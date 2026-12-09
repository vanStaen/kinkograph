import fs from "fs";
import os from "os";
import path from "path";

// The user that local requests are authenticated as when the dev login
// shortcut is on (see server/middleware/isAuth.js). It is chosen in the "Dev"
// tab of the admin page and kept in a temp file, so that it survives the
// restarts of nodemon. Without a choice: DEV_USER_ID, else the user 1.

const isValidId = (id) => /^[1-9]\d*$/.test(String(id));

// DEV_USER_FILE lets the tests use a file of their own
export const devUserFile = () =>
  process.env.DEV_USER_FILE ||
  path.join(os.tmpdir(), "kinkograph-dev-user.json");

export const defaultDevUserId = () =>
  isValidId(process.env.DEV_USER_ID) ? Number(process.env.DEV_USER_ID) : 1;

const readStoredId = () => {
  try {
    const { userId } = JSON.parse(fs.readFileSync(devUserFile(), "utf8"));
    return isValidId(userId) ? Number(userId) : null;
  } catch {
    // No choice made yet, or an unreadable file
    return null;
  }
};

/** The id of the user the dev login shortcut authenticates as. */
export const getDevUserId = () => readStoredId() ?? defaultDevUserId();

/** Chooses the user the dev login shortcut authenticates as. */
export const setDevUserId = (userId) => {
  if (!isValidId(userId)) {
    throw new Error(`Invalid user id: ${userId}`);
  }
  fs.writeFileSync(
    devUserFile(),
    JSON.stringify({ userId: Number(userId) }),
    "utf8",
  );
  return Number(userId);
};
