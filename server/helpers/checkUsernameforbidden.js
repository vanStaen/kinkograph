import { isUsernameForbidden } from "./usernameRules.js";

export const checkUsernameforbidden = (username) =>
  isUsernameForbidden(username);
