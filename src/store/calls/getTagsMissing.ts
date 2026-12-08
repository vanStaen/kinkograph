import { apiRequest } from "../../helpers/api";

export const getTagsMissing = (limit: number) =>
  apiRequest(`/pictures/tagsmissing/${limit}`);

export const getTagsMissingCountAll = () =>
  apiRequest<number>("/pictures/tagsmissingcount/");
