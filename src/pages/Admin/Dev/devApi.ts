import { apiRequest } from "../../../helpers/api";

// The /dev routes of the backend: they only exist in development (the dev
// login shortcut of `npm run dev:backend`), for requests from this machine.

export interface DevUser {
  id: number;
  username: string;
  firstname: string | null;
  lastname: string | null;
  is_admin: boolean;
  archived: boolean;
}

export interface DevUsers {
  /** The user local requests are authenticated as */
  userId: number;
  users: DevUser[];
}

export interface DevStatus {
  devMode: boolean;
  userId: number;
}

export const fetchDevStatus = (): Promise<DevStatus> =>
  apiRequest<DevStatus>("/dev/status");

export const fetchDevUsers = (): Promise<DevUsers> =>
  apiRequest<DevUsers>("/dev/users");

export const setDevUser = (userId: number): Promise<{ userId: number }> =>
  apiRequest("/dev/user", { method: "PUT", body: { userId } });
