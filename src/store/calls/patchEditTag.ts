import { apiRequest } from "../../helpers/api";

export const patchEditTag = (oldtag: string, newtag: string) =>
  apiRequest("/tags/", { method: "PATCH", body: { oldtag, newtag } });
