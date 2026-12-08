import { apiRequest } from "./apiClient";

export const postTag = (tag: string) =>
  apiRequest("/tags/", { method: "POST", body: { tag } });
