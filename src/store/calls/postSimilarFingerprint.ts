import { apiRequest } from "./apiClient";

export const postSimilarFingerprint = (
  id: number,
  threshold: number,
  fingerprint: string,
) =>
  apiRequest("/pictures/similar/fingerprint/", {
    method: "POST",
    body: { id, threshold, fingerprint },
  });
