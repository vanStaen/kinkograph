import { getHasAccess } from "./getHasAccess";
import { apiRequest } from "../../helpers/api";
import { ApiError } from "../../helpers/errors";

jest.mock("../../helpers/api", () => {
  const actual = jest.requireActual("../../helpers/api");
  return { ...actual, apiRequest: jest.fn() };
});

const mockedApiRequest = apiRequest as jest.Mock;

describe("getHasAccess", () => {
  beforeEach(() => mockedApiRequest.mockReset());

  it("returns the server's answer", async () => {
    mockedApiRequest.mockResolvedValue({ access: true });
    await expect(getHasAccess([])).resolves.toEqual({
      access: true,
      guest: false,
    });
  });

  it("says when the session is a guest's", async () => {
    mockedApiRequest.mockResolvedValue({ access: true, guest: true });
    await expect(getHasAccess([])).resolves.toEqual({
      access: true,
      guest: true,
    });
  });

  it("retries after a network error", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ access: true });
    await expect(getHasAccess([0, 0])).resolves.toEqual({
      access: true,
      guest: false,
    });
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
  });

  it("retries when the server cannot be reached (network ApiError)", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiError("network"))
      .mockResolvedValue({ access: true });
    await expect(getHasAccess([0, 0])).resolves.toEqual({
      access: true,
      guest: false,
    });
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
  });

  it("retries after a server error", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiError("server", "Server error (503)", 503))
      .mockResolvedValue({ access: false });
    await expect(getHasAccess([0, 0])).resolves.toEqual({
      access: false,
      guest: false,
    });
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
  });

  it("does not retry a client error", async () => {
    mockedApiRequest.mockRejectedValue(
      new ApiError("unknown", "Bad request", 400),
    );
    await expect(getHasAccess([0, 0])).rejects.toThrow("Bad request");
    expect(mockedApiRequest).toHaveBeenCalledTimes(1);
  });

  it("gives up once the retries are used", async () => {
    mockedApiRequest.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(getHasAccess([0, 0])).rejects.toThrow("Failed to fetch");
    expect(mockedApiRequest).toHaveBeenCalledTimes(3);
  });
});
