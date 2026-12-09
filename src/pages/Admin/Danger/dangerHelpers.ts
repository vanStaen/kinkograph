import { getErrorMessages } from "../../../helpers/notifyError";
import { ApiError } from "../../../helpers/errors";

/**
 * What to tell the admin about a failure: the message of the server when it
 * sent one (it says what is wrong), else why the request failed.
 */
export const describeError = (error: unknown): string => {
  if (error instanceof ApiError && error.status && error.status < 500) {
    return error.message;
  }
  const { title, description } = getErrorMessages(error);
  return error instanceof Error && error.message
    ? `${title}: ${error.message}`
    : `${title}: ${description}`;
};

export const plural = (n: number, word: string): string =>
  `${n} ${word}${n === 1 ? "" : "s"}`;
