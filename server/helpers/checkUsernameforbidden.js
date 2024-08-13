import { forbiddenUsername } from "./data/forbiddenUsername.js";

export const checkUsernameforbidden = (username) => {
  if (username in forbiddenUsername) {
    return true;
  }
  return false;
};
