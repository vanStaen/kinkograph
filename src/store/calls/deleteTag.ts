import { apiRequest } from "../../helpers/api";

export const deleteTag = (tag: string) =>
  apiRequest("/tags/", { method: "DELETE", body: { tagToDelete: tag } });
