import { fetchJson } from "../api";

/**
 * Returns a short-lived signed URL for a file stored on S3, or undefined
 * when it could not be signed (the picture then shows as not loaded).
 */
export const getPictureUrl = async (
  path: string,
  bucket: string,
): Promise<string | undefined> => {
  const data = await fetchJson<{ url: string }>("/pictures/url", {
    method: "POST",
    body: { path, bucket },
  });
  return data?.url;
};
