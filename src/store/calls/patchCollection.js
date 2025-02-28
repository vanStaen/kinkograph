import axios from "axios";

export const patchCollection = async (collectionId, data) => {
  const requestBody = {
    input: data,
  };

  const response = await axios({
    url: process.env.API_URL + `/collections/single/${collectionId}`,
    method: "PATCH",
    data: requestBody,
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response;
};
