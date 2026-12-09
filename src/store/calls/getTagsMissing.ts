import { apiRequest } from "../../helpers/api";

/** Pictures waiting for moderation (no tags yet), newest first. */
export const getTagsMissing = (limit: number, offset = 0) =>
  apiRequest(`/pictures/tagsmissing/${limit}?offset=${offset}`);

export const getTagsMissingCountAll = () =>
  apiRequest<number>("/pictures/tagsmissingcount/");
