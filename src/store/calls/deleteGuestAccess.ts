import { apiRequest } from "./apiClient";

export const deleteGuestAccess = async (): Promise<void> => {
  await apiRequest("/auth/resetGuestAccess/", { method: "DELETE" });
};
