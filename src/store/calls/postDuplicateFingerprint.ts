import { apiRequest } from "./apiClient";

export const postDuplicateFingerprint = (id: number, fingerprint: string) =>
  apiRequest("/pictures/duplicate/fingerprint/", {
    method: "POST",
    body: { id, fingerprint },
  });
