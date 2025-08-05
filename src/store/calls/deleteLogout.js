import axios from "axios";

export const deleteLogout = async () => {
  const response = await axios({
    url: process.env.API_URL + `/auth/logout/`,
    method: "DELETE",
  });
  if (response.status !== 204) {
    throw new Error(`Error during Logout! Status ${response.status}`);
  }
};
