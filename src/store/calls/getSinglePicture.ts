import { ApiError, apiRequest } from "./apiClient";

export const getSinglePicture = async (key: string) => {
  try {
    return await apiRequest(`/pictures/${key}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) {
      throw new Error(`Picture key ${key} not found`);
    }
    throw err;
  }
};
