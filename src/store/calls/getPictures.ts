import { apiRequest } from "../../helpers/api";

/** How the gallery asks for its pictures (see the gallery settings) */
export interface GalleryQuery {
  /** newest, oldest or random */
  sort?: string;
  /** The shuffle of a random order */
  seed?: number;
  /** A picture has all the tags of the filter, or any of them */
  tagMatch?: string;
}

export const getPicturesPerPage = (
  pageNumber: number,
  pageSize: number,
  filter: string[] = [],
  query: GalleryQuery = {},
) =>
  apiRequest("/pictures/page", {
    method: "POST",
    body: { pageNumber, pageSize, filter, ...query },
  });

export const getTotalPictures = (filter: string[] = [], tagMatch?: string) =>
  apiRequest<number>("/pictures/total/", {
    method: "POST",
    body: tagMatch ? { filter, tagMatch } : { filter },
  });

export const getNewPicSinceDays = (days: number) =>
  apiRequest<number>(`/pictures/total/${days}`);
