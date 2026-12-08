import { apiRequest } from "../../helpers/api";

export const getCollections = () => apiRequest("/collections/");
