export const getGiveGuestAccess = async (code) => {
  try {
    const response = await fetch(process.env.API_URL + `/auth/guest`, {
      method: "GET",
    });

    return response;
  } catch (err) {
    if (err instanceof Error) {
      throw new Error(`${err.message}`);
    }
    throw err;
  }
};
