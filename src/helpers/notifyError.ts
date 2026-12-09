import { notification } from "antd";
import i18n from "i18next";

import { errorTranslationKeys, toApiError } from "./errors";

/** Where every notification of the app is shown: at the top, like the
 * message toasts */
export const NOTIFICATION_PLACEMENT = "top" as const;

type NotificationApi = Pick<typeof notification, "error">;

/** Title and text telling the user why something failed. */
export const getErrorMessages = (
  error: unknown,
): { title: string; description: string } => {
  const keys = errorTranslationKeys(toApiError(error).kind);
  return { title: i18n.t(keys.title), description: i18n.t(keys.description) };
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
  const { title, description } = getErrorMessages(error);
  api.error({
    title: context ?? title,
    description: context ? `${title}: ${description}` : description,
    placement: NOTIFICATION_PLACEMENT,
  });
};
