import { apiRequest } from "../../helpers/api";

export const getTags = () => apiRequest("/tags/");

export const getFilteredTags = (filter: string[], tagMatch?: string) =>
  apiRequest("/tags/filter", {
    method: "POST",
    body: tagMatch ? { filter, tagMatch } : { filter },
  });

export const getTagsCount = () => apiRequest<number>("/tags/count/");
