import { apiRequest } from "../../helpers/api";

export const deleteCollection = (collectionId: number) =>
  apiRequest(`/collections/single/${collectionId}`, { method: "DELETE" });
