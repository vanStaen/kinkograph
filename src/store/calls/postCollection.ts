import { apiRequest } from "../../helpers/api";

export const postCollection = (title: string) =>
  apiRequest("/collections/", { method: "POST", body: { title } });
