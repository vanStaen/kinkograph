import { apiRequest } from "../../helpers/api";
import { ApiError } from "../../helpers/errors";

export const getSinglePicture = async (key: string) => {
  try {
    return await apiRequest(`/pictures/${key}`);
  } catch (err) {
    // The server answers an unknown key with a 400
    if (err instanceof ApiError && err.status === 400) {
      throw new ApiError("notFound", `Picture key ${key} not found`, 404);
    }
    throw err;
  }
};
