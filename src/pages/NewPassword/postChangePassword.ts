import { apiRequest } from "../../helpers/api";

export const postChangePassword = async (
  token: string,
  password: string,
): Promise<boolean> => {
  const data = await apiRequest("/user/changepassword", {
    method: "POST",
    body: { token, pwd: password },
  });
  return data.changed;
};
