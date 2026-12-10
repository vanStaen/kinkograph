import { notification } from "antd";
import i18n from "i18next";

import { errorTranslationKeys, toApiError } from "./errors";

/** Where every error notification of the app is shown */
export const ERROR_PLACEMENT = "bottomLeft" as const;

type NotificationApi = Pick<typeof notification, "error">;

/**
 * Title and text telling the user why something failed. When the backend
 * refused the request with a message (a 4xx status, e.g. "This username
 * can't be used."), that message is the text: it says what is wrong.
 */
export const getErrorMessages = (
  error: unknown,
): { title: string; description: string } => {
  const apiError = toApiError(error);
  const keys = errorTranslationKeys(apiError.kind);
  const fromServer =
    apiError.serverMessage && apiError.status && apiError.status < 500
      ? apiError.serverMessage
      : undefined;
  return {
    title: i18n.t(keys.title),
    description: fromServer ?? i18n.t(keys.description),
  };
};

/**
 * Shows a notification telling the user why something failed (no internet,
 * not authorized, server error, ...). `context` is an optional sentence
 * saying what failed (e.g. "The tag could not be deleted"); it is then used
 * as title. `api` is the notification instance to use, the static one by
 * default.
 */
export const notifyError = (
  error: unknown,
  context?: string,
  api: NotificationApi = notification,
): void => {
  console.error(error);
  const apiError = toApiError(error);
  const { title, description } = getErrorMessages(apiError);
  const showsServerMessage = description === apiError.serverMessage;
  api.error({
    title: context ?? title,
    description:
      context && !showsServerMessage ? `${title}: ${description}` : description,
    placement: ERROR_PLACEMENT,
  });
};
