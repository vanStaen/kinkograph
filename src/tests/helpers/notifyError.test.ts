jest.mock("i18next", () => ({ t: (key: string) => key }));

import { notifyError, getErrorMessages } from "../../helpers/notifyError";
import { ApiError } from "../../helpers/errors";

describe("notifyError", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("says why something failed", () => {
    const api = { error: jest.fn() };
    notifyError(new ApiError("offline"), undefined, api);
    expect(api.error).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "errors.offline.title",
        description: "errors.offline.description",
      }),
    );
  });

  it("uses the context as title", () => {
    const api = { error: jest.fn() };
    notifyError(new ApiError("server"), "The tag could not be deleted", api);
    expect(api.error).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "The tag could not be deleted",
        description: "errors.server.title: errors.server.description",
      }),
    );
  });

  it("shows the notification at the bottom left", () => {
    const api = { error: jest.fn() };
    notifyError(new ApiError("server"), undefined, api);
    expect(api.error).toHaveBeenCalledWith(
      expect.objectContaining({ placement: "bottomLeft" }),
    );
  });

  it("finds the texts of any error", () => {
    expect(getErrorMessages(new Error("Unauthorized"))).toEqual({
      title: "errors.unauthorized.title",
      description: "errors.unauthorized.description",
    });
  });
});
