import { apiRequest } from "./apiClient";

export const patchEditTag = (oldtag: string, newtag: string) =>
  apiRequest("/tags/", { method: "PATCH", body: { oldtag, newtag } });
