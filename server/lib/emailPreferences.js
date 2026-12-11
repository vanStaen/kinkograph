// The "Unsubscribe" link at the bottom of every email: it opens the email
// preferences page of the account using the address the email was sent to,
// without logging in.
//
// The link carries a token made for that address only: the address and an
// HMAC-SHA256 of it, signed with the server secret AUTH_SECRET_KEY. Nobody
// can make the token of another address without the secret, so only who
// received an email at an address can change the email settings of its
// account. The token does not expire (an unsubscribe link must keep working), and stops working
// once the account changes its email address.
import crypto from "crypto";

import { EMAIL_SETTINGS } from "./userSettings.js";
import { MAIN_DOMAIN } from "./emailTemplates.js";

// Signed with AUTH_SECRET_KEY, with a purpose of its own: the signature
// can't be mistaken for (or reused as) any other token of the app
const PURPOSE = "kinkograph-email-preferences";

const secret = () => process.env.AUTH_SECRET_KEY || "";

const signatureOf = (email) =>
  crypto
    .createHmac("sha256", secret())
    .update(`${PURPOSE}:${email}`)
    .digest("base64url");

/** The token of an address, null when the server has no secret to sign it */
export const makePreferencesToken = (email) => {
  if (!email || !secret()) return null;
  const address = String(email);
  return `${Buffer.from(address).toString("base64url")}.${signatureOf(address)}`;
};

/** The address of a valid token, null for any other token */
export const readPreferencesToken = (token) => {
  if (typeof token !== "string" || !secret()) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const email = Buffer.from(parts[0], "base64url").toString("utf8");
  if (!email) return null;
  const expected = Buffer.from(signatureOf(email));
  const given = Buffer.from(parts[1]);
  if (
    expected.length !== given.length ||
    !crypto.timingSafeEqual(expected, given)
  ) {
    return null;
  }
  return email;
};

/** The page where the settings of an address are changed (null: no secret) */
export const preferencesLink = (email) => {
  const token = makePreferencesToken(email);
  return token ? `https://${MAIN_DOMAIN}/email-preferences/${token}` : null;
};

/** Where mail clients unsubscribe in one click (RFC 8058) */
export const oneClickUnsubscribeLink = (email) => {
  const token = makePreferencesToken(email);
  return token
    ? `https://${MAIN_DOMAIN}/emailsettings/unsubscribe/${token}`
    : null;
};

/**
 * The headers that make mail clients show their own "Unsubscribe" button
 * (RFC 2369 and RFC 8058): a POST to the link turns every email off.
 */
export const unsubscribeHeaders = (email) => {
  const link = oneClickUnsubscribeLink(email);
  return link
    ? {
        "List-Unsubscribe": `<${link}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      }
    : {};
};

/** The email settings with every email turned off */
export const ALL_EMAILS_OFF = Object.fromEntries(
  Object.entries(EMAIL_SETTINGS).map(([key, definition]) => [
    key,
    definition.type === "boolean" ? false : "never",
  ]),
);
