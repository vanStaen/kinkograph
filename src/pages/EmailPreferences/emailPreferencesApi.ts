import { apiRequest } from "../../helpers/api";
import { SettingValue } from "../Settings/settingsDefinitions";

/** The email settings of the account of an unsubscribe link */
export interface EmailPreferences {
  email: string;
  username: string;
  settings: Record<string, SettingValue>;
}

const path = (token: string) => `/emailsettings/${encodeURIComponent(token)}`;

export const getEmailPreferences = (token: string) =>
  apiRequest<EmailPreferences>(path(token));

export const saveEmailPreferences = (
  token: string,
  settings: Record<string, SettingValue>,
) =>
  apiRequest<EmailPreferences>(path(token), {
    method: "PUT",
    body: { settings },
  });

/** Turns every email the account can turn off, off */
export const unsubscribeFromAll = (token: string) =>
  apiRequest<EmailPreferences>(
    `/emailsettings/unsubscribe/${encodeURIComponent(token)}`,
    { method: "POST" },
  );
