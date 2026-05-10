export const deleteLogout = async () => {
  const response = await fetch(process.env.API_URL + `/auth/logout/`, {
    method: "DELETE",
  });
  if (response.status !== 204) {
    throw new Error(`Error during Logout! Status ${response.status}`);
  }
};
