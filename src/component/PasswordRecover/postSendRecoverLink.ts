import { apiRequest } from "../../store/calls/apiClient";

export const postSendRecoverLink = async (email: string, language = "en") => {
  await apiRequest("/mail/recover", {
    method: "POST",
    body: { sendto: email, language },
  });
  return true;
};
