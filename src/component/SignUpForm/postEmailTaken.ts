import { apiRequest } from "../../store/calls/apiClient";

export const postEmailTaken = async (email: string): Promise<boolean> => {
  const data = await apiRequest("/user/email/", {
    method: "POST",
    body: { email },
  });
  return data.exist;
};
