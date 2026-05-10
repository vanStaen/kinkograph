export const postDuplicateFingerprint = async (id, fingerprint) => {
  const requestBody = {
    id,
    fingerprint,
  };

  try {
    const response = await fetch(process.env.API_URL + `/pictures/duplicate/fingerprint/`, {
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
    if (err instanceof Error && err.message.includes("401")) {
      throw new Error(`Error! Unauthorized(401)`);
    }
    throw err;
  }
};
