export const postAddUser = async (
  firstname,
  lastname,
  username,
  email,
  password,
  access_code,
  language,
) => {
  const requestBody = {
    userInput: {
      firstname,
      lastname,
      username,
      email,
      pwd: password,
      access_code,
      language,
    },
  };

  const response = await fetch(process.env.API_URL + `/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody),
  });

  if ((response.status !== 200) & (response.status !== 201)) {
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    } else {
      throw new Error(`Error! Status ${response.status}`);
    }
  }

  return response.json();
};
