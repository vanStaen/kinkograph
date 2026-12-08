export const postPicture = async (file: File): Promise<"success" | "error"> => {
  const formData = new FormData();
  formData.append("file", file);
  try {
    const response = await fetch(process.env.API_URL_UPLOAD, {
      method: "POST",
      body: formData,
    });
    return response.ok ? "success" : "error";
  } catch (err) {
    console.error(err);
    return "error";
  }
};
