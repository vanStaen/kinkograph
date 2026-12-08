import { apiRequest } from "./apiClient";

export const getPicturesFromId = (favorites: number[]) =>
  apiRequest("/pictures/favorites/", { method: "POST", body: { favorites } });
