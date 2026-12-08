import { apiRequest } from "../../helpers/api";

export const postTokenVerify = async (token: string): Promise<boolean> => {
  const data = await apiRequest("/user/validtoken", {
    method: "POST",
    body: { token },
  });
  return data.valid;
};
