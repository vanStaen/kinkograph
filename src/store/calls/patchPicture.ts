import { apiRequest } from "../../helpers/api";

export const patchPicture = (tags: string[], id: number) =>
  apiRequest(`/pictures/${id}`, {
    method: "PATCH",
    body: { tags: JSON.stringify(tags) },
  });
