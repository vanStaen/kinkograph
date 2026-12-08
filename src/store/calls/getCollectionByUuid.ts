import { apiRequest } from "../../helpers/api";
import { ApiError } from "../../helpers/errors";

export const getCollectionByUuid = async (collectionUuid: string) => {
  let collection;
  try {
    collection = await apiRequest(
      `/collections/single/uuid/${collectionUuid}/`,
    );
  } catch (err) {
    // The server answers a malformed uuid with a 400
    if (err instanceof ApiError && err.status === 400) {
      collection = null;
    } else {
      throw err;
    }
  }
  if (!collection) {
    throw new ApiError(
      "notFound",
      `Collection ${collectionUuid} not found`,
      404,
    );
  }
  return collection;
};
