import { apiRequest } from "../../helpers/api";

export const getCollectionByUuid = (collectionUuid: string) =>
  apiRequest(`/collections/single/uuid/${collectionUuid}/`);
