import { forbiddenUsername } from "./data/forbiddenUsername.js";

// The rules a new username must follow. Shared by the server (which
// enforces them when a user is created) and the sign-up form of the
// frontend (which checks them while the username is typed, before asking
// the server whether it is taken). Plain JavaScript without Node imports,
// so both can load it.

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
// How many times a user may change their username after signing up. Admins
// may change it any number of times, to any username.
export const USERNAME_MAX_CHANGES = 3;

// Letters (any alphabet), digits, dots, dashes and underscores
const USERNAME_CHARACTERS = /^[\p{L}\p{N}._-]+$/u;
const LOOKS_LIKE_AN_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isUsernameForbidden = (username) =>
  Object.hasOwn(forbiddenUsername, String(username).toLowerCase());

/**
 * Why a username can't be used, or null when it follows the rules (it may
 * still be taken). One of "length", "spaces", "email", "characters",
 * "forbidden".
 */
export const usernameProblem = (username) => {
  const value = String(username ?? "");
  if (
    value.length < USERNAME_MIN_LENGTH ||
    value.length > USERNAME_MAX_LENGTH
  ) {
    return "length";
  }
  if (/\s/.test(value)) {
    return "spaces";
  }
  if (LOOKS_LIKE_AN_EMAIL.test(value)) {
    return "email";
  }
  if (!USERNAME_CHARACTERS.test(value)) {
    return "characters";
  }
  if (isUsernameForbidden(value)) {
    return "forbidden";
  }
  return null;
};
