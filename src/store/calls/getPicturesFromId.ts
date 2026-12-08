import { apiRequest } from "../../helpers/api";

export const getPicturesFromId = (favorites: number[]) =>
  apiRequest("/pictures/favorites/", { method: "POST", body: { favorites } });
