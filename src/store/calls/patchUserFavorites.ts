import { apiRequest } from "./apiClient";

export const patchUserFavorites = (favorites: number[]) =>
  apiRequest("/user", { method: "PATCH", body: { input: { favorites } } });
