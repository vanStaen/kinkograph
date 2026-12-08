import { ApiError, apiErrorFromStatus, toApiError } from "./errors";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method?: HttpMethod;
  /** Sent as JSON, or as is for a FormData (file upload) */
  body?: unknown;
}

/**
 * Calls the backend API: process.env.API_URL (set by webpack) + path, with
 * the session cookie, and the body as JSON (or a FormData as is). Returns the raw Response.
 * Rejects with an ApiError ("offline" or "network") when the server cannot
 * be reached.
 */
export const apiFetch = async (
  path: string,
  { method = "GET", body }: RequestOptions = {},
): Promise<Response> => {
  const init: RequestInit = { method, credentials: "include" };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  try {
    return await fetch(process.env.API_URL + path, init);
  } catch (error) {
    const apiError = toApiError(error);
    throw apiError.kind === "offline"
      ? apiError
      : new ApiError("network", apiError.message);
  }
};

/**
 * Builds the ApiError of a response that is not OK, with the message the
 * server sent when there is one. The backend answers errors as
 * `{ error: "Error: <message>" }` (or `{ result: { error } }`).
 */
export const apiErrorFromResponse = async (
  response: Response,
): Promise<ApiError> => {
  let message: string | undefined;
  try {
    const data = await response.json();
    const serverError = data?.error ?? data?.result?.error;
    if (typeof serverError === "string" && serverError.length > 0) {
      message = serverError.replace(/^Error:\s*/, "");
    }
  } catch {
    // No JSON body: keep the message matching the status
  }
  return apiErrorFromStatus(response.status, message);
};

/**
 * Calls the backend and returns the parsed JSON body (null when empty).
 * Throws an ApiError, with the message of the server, when the HTTP status
 * is not 2xx.
 */
export const apiRequest = async <T = any>(
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    throw await apiErrorFromResponse(response);
  }
  if (response.status === 204) {
    return null as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
};

/**
 * Like apiRequest, for data the page can do without: returns null instead of
 * throwing when the request fails.
 */
export const fetchJson = async <T = any>(
  path: string,
  options: RequestOptions = {},
): Promise<T | null> => {
  try {
    return await apiRequest<T>(path, options);
  } catch {
    return null;
  }
};
