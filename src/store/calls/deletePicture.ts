import { apiRequest } from "./apiClient";

export const deletePicture = (key: string) =>
  apiRequest(`/pictures/${key}`, { method: "DELETE" });
