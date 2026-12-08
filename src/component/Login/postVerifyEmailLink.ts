import { apiRequest } from "../../helpers/api";

export const postVerifyEmailLink = async (email: string, language = "en") => {
  await apiRequest("/mail/emailverify", {
    method: "POST",
    body: { sendto: email, language },
  });
  return true;
};
