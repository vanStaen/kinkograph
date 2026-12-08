import { apiRequest } from "./apiClient";

export const deleteTag = (tag: string) =>
  apiRequest("/tags/", { method: "DELETE", body: { tagToDelete: tag } });
