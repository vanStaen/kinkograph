import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}));

jest.mock("../../helpers/api", () => ({ apiRequest: jest.fn() }));

import {
  NotificationDrawer,
  NotificationsMenuItem,
  describeNotification,
  useNotificationsPolling,
} from "../../component/Notifications/Notifications";
import { AppNotification } from "../../store/notificationStore";
import { apiRequest } from "../../helpers/api";

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key}:${JSON.stringify(options)}` : key) as never;

const notification = (
  kind: AppNotification["kind"],
  data: AppNotification["data"] = {},
  read = false,
): AppNotification => ({
  id: Math.floor(Math.random() * 1e6),
  kind,
  data,
  read,
  createdAt: "2026-12-10T10:00:00.000Z",
});

describe("describeNotification", () => {
  it.each([
    [
      notification("friendRequest", { username: "bob" }),
      'notificationsBell.friendRequest:{"username":"bob"}',
      "/profile/bob",
    ],
    [
      notification("newFollower", { username: "eve" }),
      'notificationsBell.newFollower:{"username":"eve"}',
      "/profile/eve",
    ],
    [
      notification("moderation", { online: 2, refused: 1 }),
      'notificationsBell.moderationOnline:{"count":2}. notificationsBell.moderationRefused:{"count":1}',
      "/profile?tab=pictures",
    ],
    [
      notification("favorited", { count: 3 }),
      'notificationsBell.favorited:{"count":3}',
      "/profile?tab=pictures",
    ],
    [notification("contactReply"), "notificationsBell.contactReply", "/inbox"],
  ])("%#: says what happened and leads there", (item, text, link) => {
    expect(describeNotification(item, t)).toEqual({ text, link });
  });
});

const PolledMenuItem = () => {
  useNotificationsPolling(true);
  return (
    <>
      <NotificationsMenuItem />
      <NotificationDrawer />
    </>
  );
};

describe("NotificationsMenuItem and NotificationDrawer", () => {
  beforeEach(() => jest.clearAllMocks());

  it("counts the new notifications, and opens the drawer which marks them read", async () => {
    (apiRequest as jest.Mock).mockImplementation(async (path: string) =>
      path === "/notifications"
        ? {
            notifications: [
              notification("newFollower", { username: "bob" }),
              notification("contactReply", {}, true),
            ],
            unread: 1,
          }
        : { unread: 0 },
    );
    render(
      <MemoryRouter>
        <PolledMenuItem />
      </MemoryRouter>,
    );
    expect(await screen.findByText("1")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("menuitem", { name: /notificationsBell.title/ }),
    );
    expect(
      await screen.findByText(
        'notificationsBell.newFollower:{"username":"bob"}',
      ),
    ).toBeInTheDocument();
    // The new one under "New", the read one under "Earlier"
    expect(screen.getByText("notificationsBell.new")).toBeInTheDocument();
    expect(screen.getByText("notificationsBell.earlier")).toBeInTheDocument();
    expect(
      screen.getByText("notificationsBell.contactReply"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/notifications/read", {
        method: "POST",
      }),
    );
  });
});

describe("NotificationDrawer", () => {
  it("says when there is nothing", async () => {
    (apiRequest as jest.Mock).mockResolvedValue({
      notifications: [],
      unread: 0,
    });
    render(
      <MemoryRouter>
        <PolledMenuItem />
      </MemoryRouter>,
    );
    await waitFor(() => expect(apiRequest).toHaveBeenCalled());
    fireEvent.click(
      screen.getByRole("menuitem", { name: /notificationsBell.title/ }),
    );
    expect(
      await screen.findByText("notificationsBell.empty"),
    ).toBeInTheDocument();
  });
});

describe("Removing a notification", () => {
  it("takes it out of the list and deletes it", async () => {
    const item = notification("contactReply", {}, true);
    (apiRequest as jest.Mock).mockImplementation(async (path: string) =>
      path === "/notifications"
        ? { notifications: [item], unread: 0 }
        : { unread: 0 },
    );
    render(
      <MemoryRouter>
        <PolledMenuItem />
      </MemoryRouter>,
    );
    await waitFor(() => expect(apiRequest).toHaveBeenCalled());
    fireEvent.click(
      screen.getByRole("menuitem", { name: /notificationsBell.title/ }),
    );
    expect(
      await screen.findByText("notificationsBell.contactReply"),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "notificationsBell.dismiss" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByText("notificationsBell.contactReply"),
      ).not.toBeInTheDocument(),
    );
    expect(apiRequest).toHaveBeenCalledWith(`/notifications/${item.id}`, {
      method: "DELETE",
    });
  });
});
