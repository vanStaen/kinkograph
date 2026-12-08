import { apiRequest } from "../../helpers/api";

export const postLoginCode = (code: string) =>
  apiRequest<{ access: boolean; id?: number | "guest" }>("/auth/code", {
    method: "POST",
    body: { code },
  });
