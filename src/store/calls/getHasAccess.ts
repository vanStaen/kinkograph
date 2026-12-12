import { apiRequest } from "../../helpers/api";
import { ApiError } from "../../helpers/errors";

const RETRY_DELAYS_IN_MS = [1000, 3000];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A network error, or a server error (e.g. while the Heroku dyno wakes up),
// is not an answer: the question is asked again before concluding.
const isRetryable = (err: unknown) =>
  !(err instanceof ApiError) ||
  ["offline", "network", "server"].includes(err.kind);

/**
 * Asks the server whether the session cookie is valid. Retries on network
 * and server errors, so that a hiccup does not show the login screen to a
 * user who is logged in. Throws when the server still cannot answer.
 */
export const getHasAccess = async (
  retryDelays: number[] = RETRY_DELAYS_IN_MS,
): Promise<{ access: boolean; guest: boolean }> => {
  for (let attempt = 0; ; attempt++) {
    try {
      const data = await apiRequest<{ access: boolean; guest?: boolean }>(
        "/auth/access/",
      );
      const access = data?.access === true;
      return { access, guest: access && data?.guest === true };
    } catch (err) {
      if (attempt >= retryDelays.length || !isRetryable(err)) {
        throw err;
      }
      await wait(retryDelays[attempt]);
    }
  }
};
