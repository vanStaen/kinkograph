import { apiRequest } from "./apiClient";

export const patchPictureAdult = (isAdult: boolean, id: number) =>
  apiRequest(`/pictures/isAdult/${id}`, { method: "PATCH", body: { isAdult } });
