jest.mock("../../helpers/api", () => ({ apiRequest: jest.fn() }));

import { apiRequest } from "../../helpers/api";
import { ApiError } from "../../helpers/errors";
import { getCollectionByUuid } from "../../store/calls/getCollectionByUuid";

describe("getCollectionByUuid", () => {
  it("returns the collection", async () => {
    (apiRequest as jest.Mock).mockResolvedValue({ id: 1, title: "Summer" });
    await expect(getCollectionByUuid("abc")).resolves.toEqual({
      id: 1,
      title: "Summer",
    });
  });

  it.each([
    ["no collection has the uuid", () => Promise.resolve(null)],
    [
      "the uuid is malformed",
      () => Promise.reject(new ApiError("unknown", "bad uuid", 400)),
    ],
  ])("throws a notFound ApiError when %s", async (_, answer) => {
    (apiRequest as jest.Mock).mockImplementation(answer);
    await expect(getCollectionByUuid("abc")).rejects.toMatchObject({
      kind: "notFound",
    });
  });

  it("lets other errors through", async () => {
    (apiRequest as jest.Mock).mockRejectedValue(new ApiError("server"));
    await expect(getCollectionByUuid("abc")).rejects.toMatchObject({
      kind: "server",
    });
  });
});
