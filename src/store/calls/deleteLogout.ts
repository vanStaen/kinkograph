import { apiRequest } from "./apiClient";

export const deleteLogout = async (): Promise<void> => {
  await apiRequest("/auth/logout/", { method: "DELETE" });
};
