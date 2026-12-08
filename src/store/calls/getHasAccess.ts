import { apiRequest } from "./apiClient";

export const getHasAccess = () =>
  apiRequest<{ access: boolean }>("/auth/access/");
