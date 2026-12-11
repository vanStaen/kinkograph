jest.mock("i18next", () => ({ t: (key: string) => key }));

import { notifyError, getErrorMessages } from "../../helpers/notifyError";
import { ApiError, apiErrorFromStatus } from "../../helpers/errors";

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

  it("shows the notification at the bottom right", () => {
    const api = { error: jest.fn() };
    notifyError(new ApiError("server"), undefined, api);
    expect(api.error).toHaveBeenCalledWith(
      expect.objectContaining({ placement: "bottomRight" }),
    );
  });

  it("finds the texts of any error", () => {
    expect(getErrorMessages(new Error("Unauthorized"))).toEqual({
      title: "errors.unauthorized.title",
      description: "errors.unauthorized.description",
    });
  });

  it("shows the message the backend sent with a refusal", () => {
    const api = { error: jest.fn() };
    const error = apiErrorFromStatus(400, "This username can't be used.");
    notifyError(error, "Your profile could not be saved", api);
    expect(api.error).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Your profile could not be saved",
        description: "This username can't be used.",
      }),
    );
  });

  it("keeps the generic text when the backend sent no message", () => {
    expect(getErrorMessages(apiErrorFromStatus(400))).toEqual({
      title: "errors.unknown.title",
      description: "errors.unknown.description",
    });
  });

  it("does not show the message of a server error", () => {
    expect(getErrorMessages(apiErrorFromStatus(500, "db crashed"))).toEqual({
      title: "errors.server.title",
      description: "errors.server.description",
    });
  });
});
