export const getTags = async () => {
  const response = await fetch(process.env.API_URL + `/tags/`, {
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

export const getFilteredTags = async (filter) => {
  const requestBody = {
    filter,
  };

  const response = await fetch(process.env.API_URL + `/tags/filter`, {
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

export const getTagsCount = async () => {
  const response = await fetch(process.env.API_URL + `/tags/count/`, {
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
