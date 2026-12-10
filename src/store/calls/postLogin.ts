import { apiFetch, apiErrorFromResponse } from "../../helpers/api";

export interface LoginResult {
  result: {
    access: boolean;
    id?: number;
    nb_picture_at_last_login?: number;
    // The account the user had archived was reactivated by this login
    reactivated?: boolean;
    error?: string;
  };
}

/**
 * Log in with email or username. A failed login is answered by the backend
 * with `{ result: { access: false, error } }`, which is returned as is.
 */
export const postLogin = async (
  email: string | null,
  username: string | null,
  password: string,
  remind: boolean,
): Promise<LoginResult> => {
  const response = await apiFetch("/auth/login/", {
    method: "POST",
    // Only send the identifier used: email or username
    body: {
      ...(email ? { email } : {}),
      ...(username ? { username } : {}),
      pwd: password,
      remind,
    },
  });
  if (response.status === 401 || response.status >= 500) {
    throw await apiErrorFromResponse(response);
  }
  return response.json();
};
