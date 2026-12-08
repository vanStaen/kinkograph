import { apiRequest } from "../../../store/calls/apiClient";

export const getUsers = async () => {
  const data = await apiRequest("/user/all");
  return data.getAllUser;
};
