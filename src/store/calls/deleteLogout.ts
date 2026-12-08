import { apiRequest } from "../../helpers/api";

export const deleteLogout = async (): Promise<void> => {
  await apiRequest("/auth/logout/", { method: "DELETE" });
};
