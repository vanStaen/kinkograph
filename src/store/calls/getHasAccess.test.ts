import { getHasAccess } from "./getHasAccess";
import { ApiError, apiRequest } from "./apiClient";

jest.mock("./apiClient", () => {
  const actual = jest.requireActual("./apiClient");
  return { ...actual, apiRequest: jest.fn() };
});

const mockedApiRequest = apiRequest as jest.Mock;

describe("getHasAccess", () => {
  beforeEach(() => mockedApiRequest.mockReset());

  it("returns the server's answer", async () => {
    mockedApiRequest.mockResolvedValue({ access: true });
    await expect(getHasAccess([])).resolves.toEqual({ access: true });
  });

  it("retries after a network error", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ access: true });
    await expect(getHasAccess([0, 0])).resolves.toEqual({ access: true });
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
  });

  it("retries after a server error", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiError("Error! Status 503", 503))
      .mockResolvedValue({ access: false });
    await expect(getHasAccess([0, 0])).resolves.toEqual({ access: false });
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
  });

  it("does not retry a client error", async () => {
    mockedApiRequest.mockRejectedValue(new ApiError("Bad request", 400));
    await expect(getHasAccess([0, 0])).rejects.toThrow("Bad request");
    expect(mockedApiRequest).toHaveBeenCalledTimes(1);
  });

  it("gives up once the retries are used", async () => {
    mockedApiRequest.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(getHasAccess([0, 0])).rejects.toThrow("Failed to fetch");
    expect(mockedApiRequest).toHaveBeenCalledTimes(3);
  });
});
