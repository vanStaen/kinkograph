import { apiRequest } from "../../helpers/api";

export const getHasAccess = () =>
  apiRequest<{ access: boolean }>("/auth/access/");
