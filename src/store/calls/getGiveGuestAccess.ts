import { apiRequest } from "../../helpers/api";

export const getGiveGuestAccess = () => apiRequest("/auth/guest");
