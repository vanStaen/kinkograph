import { apiRequest } from "./apiClient";

export const postLoginCode = (code: string) =>
  apiRequest<{ access: boolean; id?: number | "guest" }>("/auth/code", {
    method: "POST",
    body: { code },
  });
