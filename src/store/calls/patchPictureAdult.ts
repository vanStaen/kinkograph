import { apiRequest } from "../../helpers/api";

export const patchPictureAdult = (isAdult: boolean, id: number) =>
  apiRequest(`/pictures/isAdult/${id}`, { method: "PATCH", body: { isAdult } });
