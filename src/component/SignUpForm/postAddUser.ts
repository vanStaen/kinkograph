import { apiRequest } from "../../store/calls/apiClient";

export const postAddUser = (
  firstname: string,
  lastname: string,
  username: string,
  email: string,
  password: string,
  access_code: string,
  language: string,
) =>
  apiRequest("/user", {
    method: "POST",
    body: {
      userInput: {
        firstname,
        lastname,
        username,
        email,
        pwd: password,
        access_code,
        language,
      },
    },
  });
