import { apiRequest } from "./apiClient";

export const getTags = () => apiRequest("/tags/");

export const getFilteredTags = (filter: string[]) =>
  apiRequest("/tags/filter", { method: "POST", body: { filter } });

export const getTagsCount = () => apiRequest<number>("/tags/count/");
