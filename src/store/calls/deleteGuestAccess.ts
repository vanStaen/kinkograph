import { apiRequest } from "../../helpers/api";

export const deleteGuestAccess = async (): Promise<void> => {
  await apiRequest("/auth/resetGuestAccess/", { method: "DELETE" });
};
