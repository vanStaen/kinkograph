import { forbiddenUsername } from "./data/forbiddenUsername.js";

export const checkUsernameforbidden = (username) => {
  if (Object.hasOwn(forbiddenUsername, username)) {
    return true;
  }
  return false;
};
