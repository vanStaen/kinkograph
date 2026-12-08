import { apiRequest } from "../../helpers/api";

export const postTag = (tag: string) =>
  apiRequest("/tags/", { method: "POST", body: { tag } });
