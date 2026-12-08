import { apiRequest } from "../../store/calls/apiClient";

export const postEmailVerified = async (token: string): Promise<boolean> => {
  const data = await apiRequest("/user/emailverified", {
    method: "POST",
    body: { token },
  });
  return data.emailVerified;
};
