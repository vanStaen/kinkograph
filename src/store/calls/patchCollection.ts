import { apiRequest } from "./apiClient";

export const patchCollection = (collectionId: number, data: object) =>
  apiRequest(`/collections/single/${collectionId}`, {
    method: "PATCH",
    body: { input: data },
  });
