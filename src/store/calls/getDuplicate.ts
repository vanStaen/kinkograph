import { apiRequest } from "./apiClient";

export const getDuplicate = (name: string) =>
  apiRequest("/pictures/duplicate", { method: "POST", body: { name } });
