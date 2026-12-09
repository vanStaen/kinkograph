import { apiRequest } from "../../helpers/api";

export interface MaintenanceState {
  enabled: boolean;
  // Shown to the users on the maintenance page (may be empty)
  message: string;
  // When the app went offline (ISO date), while it is
  since: string | null;
}

export interface MaintenanceStatus extends MaintenanceState {
  // An admin can use the app while it is offline
  canBypass: boolean;
}

export const getMaintenance = (): Promise<MaintenanceStatus> =>
  apiRequest<MaintenanceStatus>("/maintenance");

/** Puts the app offline for maintenance, or back online. Admins only. */
export const postMaintenance = (
  enabled: boolean,
  message?: string,
): Promise<MaintenanceState> =>
  apiRequest<MaintenanceState>("/admin/maintenance", {
    method: "POST",
    body: { enabled, message },
  });
