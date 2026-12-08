import { apiRequest } from "../../helpers/api";

export const getDuplicate = (name: string) =>
  apiRequest("/pictures/duplicate", { method: "POST", body: { name } });
