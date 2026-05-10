export const deleteGuestAccess = async () => {
  const response = await fetch(process.env.API_URL + `/auth/resetGuestAccess/`, {
    method: "DELETE",
  });
  if (response.status !== 204) {
    throw new Error(`Error during Logout! Status ${response.status}`);
  }
};
