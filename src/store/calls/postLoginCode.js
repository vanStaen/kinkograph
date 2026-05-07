export const postLoginCode = async (code) => {
  const requestBody = {
    code,
  };

  try {
    const response = await fetch(process.env.API_URL + `/auth/code`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    return response;
  } catch (err) {
    if (err instanceof Error) {
      throw new Error(`${err.message}`);
    }
    throw err;
  }
};
