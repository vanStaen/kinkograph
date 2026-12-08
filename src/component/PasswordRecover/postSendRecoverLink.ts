import { apiRequest } from "../../helpers/api";

export const postSendRecoverLink = async (email: string, language = "en") => {
  await apiRequest("/mail/recover", {
    method: "POST",
    body: { sendto: email, language },
  });
  return true;
};
