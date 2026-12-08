import { apiRequest } from "../../helpers/api";

export const getUserInfo = async () => {
  const data = await apiRequest("/user");
  return data.getUser[0];
};
