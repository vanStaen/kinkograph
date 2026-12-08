import { apiRequest } from "../../../helpers/api";

export const getUsers = async () => {
  const data = await apiRequest("/user/all");
  return data.getAllUser;
};
