import { apiRequest } from "./apiClient";

export const getGiveGuestAccess = () => apiRequest("/auth/guest");
