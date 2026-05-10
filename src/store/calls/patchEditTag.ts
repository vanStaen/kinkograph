export const patchEditTag = async (oldtag, newtag) => {
  const requestBody = {
    oldtag,
    newtag,
  };

  const response = await fetch(process.env.API_URL + `/tags/`, {
    method: "PATCH",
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
