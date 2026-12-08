import { apiRequest } from "./apiClient";

export const getTagsMissing = (limit: number) =>
  apiRequest(`/pictures/tagsmissing/${limit}`);

export const getTagsMissingCountAll = () =>
  apiRequest<number>("/pictures/tagsmissingcount/");
