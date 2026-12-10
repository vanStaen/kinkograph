import { User } from "../../models/User.js";
import {
  readEmailSettings,
  sanitizeEmailSettings,
  parseSettings,
} from "../../lib/userSettings.js";
import {
  ALL_EMAILS_OFF,
  readPreferencesToken,
} from "../../lib/emailPreferences.js";

// The email preferences page of the unsubscribe link (no login): the email
// settings of the account using the address of the token (see
// lib/emailPreferences.js).

export class EmailPreferencesError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** The account of a token. Throws when the token or the account is wrong. */
const accountOf = async (token) => {
  const email = readPreferencesToken(token);
  if (!email) {
    throw new EmailPreferencesError("This link is not valid.", 403);
  }
  const user = await User.findOne({
    attributes: ["id", "username", "email", "emailSettings"],
    where: { email },
  });
  if (!user) {
    throw new EmailPreferencesError(
      "No account uses this email address anymore.",
      404,
    );
  }
  return user;
};

const describe = (user) => ({
  email: user.email,
  username: user.username,
  settings: readEmailSettings(user.emailSettings),
});

/** The saved settings with `changes` (only the valid ones) on top */
const save = async (user, changes) => {
  const settings = {
    ...sanitizeEmailSettings(parseSettings(user.emailSettings)),
    ...sanitizeEmailSettings(changes),
  };
  await User.update(
    { emailSettings: JSON.stringify(settings) },
    { where: { id: user.id } },
  );
  return describe({
    email: user.email,
    username: user.username,
    emailSettings: settings,
  });
};

export const emailPreferencesService = {
  async get(token) {
    return describe(await accountOf(token));
  },

  async update(token, changes) {
    return save(await accountOf(token), changes);
  },

  /** Every email the account can turn off, off */
  async unsubscribeAll(token) {
    return save(await accountOf(token), ALL_EMAILS_OFF);
  },
};
