import { apiRequest } from "../../../helpers/api";
import { AdminStats } from "./adminTypes";

export const fetchAdminStats = (): Promise<AdminStats> =>
  apiRequest<AdminStats>("/admin/stats");

export const archiveUser = (userId: number, archived: boolean) =>
  apiRequest(`/admin/users/${userId}/archive`, {
    method: "POST",
    body: { archived },
  });

export const deleteUser = (userId: number) =>
  apiRequest(`/admin/users/${userId}`, { method: "DELETE" });
