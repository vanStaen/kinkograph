import { apiFetch, apiErrorFromResponse, apiRequest } from "../../helpers/api";
import { patchUser } from "../../store/calls/patchUser";

export type NamesInput = {
  firstname: string;
  lastname: string;
  username: string;
};

/** Saves the names and username of the logged in user */
export const saveNames = (input: NamesInput) => patchUser(input);

/** Changes the password; the current one is asked */
export const changePassword = (currentPassword: string, newPassword: string) =>
  apiRequest<{ changed: boolean }>("/user/password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });

/** Sends a link to the new email address, which confirms it */
export const requestEmailChange = (email: string, password: string) =>
  apiRequest<{ sent: boolean }>("/user/email/change", {
    method: "POST",
    body: { email, password },
  });

/**
 * Archives the account of the logged in user, who is logged out: logging
 * in again reactivates it
 */
export const archiveAccount = () =>
  apiRequest<{ archived: boolean }>("/user/archive", { method: "POST" });

/** Downloads everything kept about the logged in user, as a JSON file */
export const downloadMyData = async () => {
  const response = await apiFetch("/user/export");
  if (!response.ok) {
    throw await apiErrorFromResponse(response);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "kinkograph-data.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
