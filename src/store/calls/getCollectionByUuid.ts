import { apiRequest } from "./apiClient";

export const getCollectionByUuid = (collectionUuid: string) =>
  apiRequest(`/collections/single/uuid/${collectionUuid}/`);
