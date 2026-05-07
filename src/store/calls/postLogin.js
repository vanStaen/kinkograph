export const postLogin = async (email, username, password, remind) => {
  const requestBody = {
    email,
    username,
    pwd: password,
    remind,
  };

  try {
    const response = await fetch(process.env.API_URL + `/auth/login/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });
    const data = await response.json();
    if (response.status === 401) {
      throw new Error(`Error! Unauthorized(401)`);
    }
    return data;
  } catch (err) {
    if (err.message.includes("401")) {
      throw new Error(`Error! Unauthorized(401)`);
    }
    throw err;
  }
};
