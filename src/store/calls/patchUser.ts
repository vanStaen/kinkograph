import { apiRequest } from "../../helpers/api";

/** Updates fields of the logged in user (favorites, profilSettings, ...) */
export const patchUser = (input: Record<string, unknown>) =>
  apiRequest("/user", { method: "PATCH", body: { input } });
