export const postPicture = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  try {
    await fetch(process.env.API_URL_UPLOAD, {
      method: "POST",
      body: formData,
    });
    return "success";
  } catch (err) {
    console.log(err);
    return "error";
  }
};
