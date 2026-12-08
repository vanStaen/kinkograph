import { apiRequest } from "../../store/calls/apiClient";

export const postTokenVerify = async (token: string): Promise<boolean> => {
  const data = await apiRequest("/user/validtoken", {
    method: "POST",
    body: { token },
  });
  return data.valid;
};
