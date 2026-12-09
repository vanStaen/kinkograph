import { apiRequest } from "../../helpers/api";

export const getPicturesPerPage = (
  pageNumber: number,
  pageSize: number,
  filter: string[] = [],
) =>
  apiRequest("/pictures/page", {
    method: "POST",
    body: { pageNumber, pageSize, filter },
  });

export const getTotalPictures = (filter: string[] = []) =>
  apiRequest<number>("/pictures/total/", { method: "POST", body: { filter } });

export const getNewPicSinceDays = (days: number) =>
  apiRequest<number>(`/pictures/total/${days}`);
