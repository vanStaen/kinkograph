export const getUserInfo = async () => {
  const response = await fetch(process.env.API_URL + `/user`, {
    method: "GET",
  });

  if (response.status !== 200 && response.status !== 201) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  // console.log("userData", response.json().getUser[0]);
  const data = await response.json();
  return data.getUser[0];
};
