import { apiRequest } from "./apiClient";

export const getCollections = () => apiRequest("/collections/");
