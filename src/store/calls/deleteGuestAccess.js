import axios from "axios";

export const deleteGuestAccess = async () => {
  const response = await axios({
    url: process.env.API_URL + `/auth/resetGuestAccess/`,
    method: "DELETE",
  });
  if (response.status !== 204) {
    throw new Error(`Error during Logout! Status ${response.status}`);
  }
};
