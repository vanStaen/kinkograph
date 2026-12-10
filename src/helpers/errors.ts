/**
 * Error model shared by the whole frontend: every failure of a call to the
 * backend is turned into an ApiError with a `kind`, so the UI can always tell
 * the user what went wrong (no internet, not authorized, server error, ...).
 */
export type ErrorKind =
  | "offline"
  | "network"
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "server"
  | "unknown";

export const ERROR_KINDS: ErrorKind[] = [
  "offline",
  "network",
  "unauthorized",
  "forbidden",
  "notFound",
  "server",
  "unknown",
];

const DEFAULT_MESSAGES: Record<ErrorKind, string> = {
  offline: "No internet connection",
  network: "The server could not be reached",
  unauthorized: "Unauthorized",
  forbidden: "Forbidden",
  notFound: "Not found",
  server: "Server error",
  unknown: "Something went wrong",
};

export class ApiError extends Error {
  kind: ErrorKind;
  status?: number;
  /** The message the backend sent with the error, if any */
  serverMessage?: string;

  constructor(
    kind: ErrorKind,
    message?: string,
    status?: number,
    serverMessage?: string,
  ) {
    super(message ?? DEFAULT_MESSAGES[kind]);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

const isOffline = (): boolean =>
  typeof navigator !== "undefined" && navigator.onLine === false;

/** The kind of error matching an HTTP status. */
export const errorKindFromStatus = (status: number): ErrorKind => {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  if (status >= 500) return "server";
  return "unknown";
};

/** Builds the ApiError of an HTTP response that is not OK. */
export const apiErrorFromStatus = (
  status: number,
  message?: string,
): ApiError => {
  const kind = errorKindFromStatus(status);
  return new ApiError(
    kind,
    message || `${DEFAULT_MESSAGES[kind]} (${status})`,
    status,
    message || undefined,
  );
};

/** Guesses the kind of error from a message. */
export const errorKindFromMessage = (message: string): ErrorKind => {
  if (/unauthori[sz]ed|unauthenticated|not logged/i.test(message)) {
    return "unauthorized";
  }
  if (/forbidden|not allowed|administrator rights/i.test(message)) {
    return "forbidden";
  }
  if (/not found|does not exist|no \w+ found/i.test(message)) {
    return "notFound";
  }
  if (
    /failed to fetch|networkerror|network request failed|load failed/i.test(
      message,
    )
  ) {
    return isOffline() ? "offline" : "network";
  }
  return "unknown";
};

/** Turns anything that was thrown into an ApiError. */
export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;
  if (isOffline()) return new ApiError("offline");
  // fetch() rejects with a TypeError when the server cannot be reached
  if (
    error instanceof TypeError &&
    /fetch|network|load failed/i.test(error.message)
  ) {
    return new ApiError("network");
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const kind = message ? errorKindFromMessage(message) : "unknown";
  return new ApiError(kind, message || undefined);
};

export const getErrorKind = (error: unknown): ErrorKind =>
  toApiError(error).kind;

/** Translation keys (see lib/languages) of the title and text of an error. */
export const errorTranslationKeys = (kind: ErrorKind) => ({
  title: `errors.${kind}.title`,
  description: `errors.${kind}.description`,
});
