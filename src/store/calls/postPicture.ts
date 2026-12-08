import { apiRequest } from "../../helpers/api";

export const postPicture = async (file: File): Promise<"success" | "error"> => {
  const formData = new FormData();
  formData.append("file", file);
  try {
    await apiRequest("/pictures", { method: "POST", body: formData });
    return "success";
  } catch (err) {
    console.error(err);
    return "error";
  }
};
