import { notification } from "antd";

import {
  NOTIFICATION_PLACEMENT,
  configureNotifications,
  toast,
} from "../../helpers/toast";

describe("toast", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows every notification at the bottom right by default", () => {
    const config = jest.spyOn(notification, "config");
    configureNotifications();
    expect(NOTIFICATION_PLACEMENT).toBe("bottomRight");
    expect(config).toHaveBeenCalledWith(
      expect.objectContaining({ placement: "bottomRight" }),
    );
  });

  it("opens a one-line notification at the bottom right", () => {
    const open = jest.spyOn(notification, "open").mockImplementation(() => {});
    toast.success("Saved");
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Saved",
        placement: "bottomRight",
        className: "app__toast app__toast--success",
        closable: false,
        role: "status",
      }),
    );
  });

  it("marks the toasts of a failure as such", () => {
    const open = jest.spyOn(notification, "open").mockImplementation(() => {});
    toast.error("Not saved");
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        className: "app__toast app__toast--error",
        role: "alert",
      }),
    );
  });
});
