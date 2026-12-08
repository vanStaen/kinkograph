type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
}

/** Error thrown for any non-2xx answer from the API. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const buildErrorMessage = async (response: Response): Promise<string> => {
  if (response.status === 401) {
    return "Error! Unauthorized(401)";
  }
  try {
    const data = await response.json();
    // The backend answers errors as `{ error: "Error: <message>" }`.
    const serverError = data?.error ?? data?.result?.error;
    if (typeof serverError === "string" && serverError.length > 0) {
      return serverError.replace(/^Error:\s*/, "");
    }
  } catch {
    // Body was not JSON: fall back to the generic message below.
  }
  return `Error! Status ${response.status}`;
};

/** Low-level call to the backend: returns the raw `Response`. */
export const apiFetch = (
  path: string,
  { method = "GET", body }: RequestOptions = {},
): Promise<Response> => {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  return fetch(process.env.API_URL + path, init);
};

/**
 * Call the backend and return the parsed JSON body.
 * Throws an `ApiError` when the response status is not 2xx.
 */
export const apiRequest = async <T = any>(
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    throw new ApiError(await buildErrorMessage(response), response.status);
  }
  if (response.status === 204) {
    return null as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
};
