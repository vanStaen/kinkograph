import { apiRequest } from "../../helpers/api";

export const getTags = () => apiRequest("/tags/");

export const getFilteredTags = (filter: string[]) =>
  apiRequest("/tags/filter", { method: "POST", body: { filter } });

export const getTagsCount = () => apiRequest<number>("/tags/count/");
