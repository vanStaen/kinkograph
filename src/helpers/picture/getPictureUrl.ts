import { apiRequest } from "../../store/calls/apiClient";

/** Returns a short-lived signed URL for a file stored on S3. */
export const getPictureUrl = async (
  path: string,
  bucket: string,
): Promise<string | undefined> => {
  try {
    const data = await apiRequest<{ url: string }>("/pictures/url", {
      method: "POST",
      body: { path, bucket },
    });
    return data.url;
  } catch (error) {
    console.error(error);
    return undefined;
  }
};
