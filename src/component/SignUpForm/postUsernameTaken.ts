import { apiRequest } from "../../store/calls/apiClient";

export const postUsernameTaken = async (username: string): Promise<boolean> => {
  const data = await apiRequest("/user/taken/", {
    method: "POST",
    body: { username },
  });
  return data.taken;
};
