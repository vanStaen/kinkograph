import { apiRequest } from "../../helpers/api";

export const deletePicture = (key: string) =>
  apiRequest(`/pictures/${key}`, { method: "DELETE" });
