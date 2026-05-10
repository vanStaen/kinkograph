export const getPictures = async (limit, showMissing) => {
  const response = await fetch(process.env.API_URL + `/pictures/all/${limit}/${showMissing}`, {
    method: "GET",
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.json();
};

export const getPicturesPerPage = async (pageNumber, pageSize, filter = "") => {
  const requestBody = {
    pageNumber,
    pageSize,
    filter,
  };

  const response = await fetch(process.env.API_URL + `/pictures/page`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.json();
};

export const getPicturesCollection = async (collectionId) => {
  const requestBody = {
    collectionId,
  };

  const response = await fetch(process.env.API_URL + `/pictures/collection`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.json();
};

export const getTotalPictures = async (filter = "") => {
  const requestBody = {
    filter,
  };

  const response = await fetch(process.env.API_URL + `/pictures/total/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }
  return response.json();
};

export const getNewPicSinceDays = async (days) => {
  const response = await fetch(process.env.API_URL + `/pictures/total/${days}`, {
    method: "GET",
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.data;
};
