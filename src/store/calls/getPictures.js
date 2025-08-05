import axios from "axios";

export const getPictures = async (limit, showMissing) => {
  const response = await axios({
    url: process.env.API_URL + `/pictures/all/${limit}/${showMissing}`,
    method: "GET",
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.data;
};

export const getPicturesPerPage = async (pageNumber, pageSize, filter = "") => {
  const requestBody = {
    pageNumber,
    pageSize,
    filter,
  };

  const response = await axios({
    url: process.env.API_URL + `/pictures/page`,
    method: "POST",
    data: requestBody,
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.data;
};


export const getPicturesCollection  = async (collectionId) => {
  const requestBody = {
    collectionId,
  };

  const response = await axios({
    url: process.env.API_URL + `/pictures/collection`,
    method: "POST",
    data: requestBody,
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.data;
};

export const getTotalPictures = async (filter = "") => {
  const requestBody = {
    filter,
  };

  const response = await axios({
    url: process.env.API_URL + `/pictures/total/`,
    method: "POST",
    data: requestBody,
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }
  return response.data;
};

export const getNewPicSinceDays = async (days) => {
  const response = await axios({
    url: process.env.API_URL + `/pictures/total/${days}`,
    method: "GET",
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.data;
};
