/**
 * @jest-environment node
 */
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../../models/Notification.js", () => ({
  Notification: {
    findAll: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  },
}));

const { Notification } = require("../../models/Notification.js");
const {
  inAppNotificationService,
  NOTIFICATIONS_SHOWN,
} = require("./inAppNotificationService.js");

beforeEach(() => jest.clearAllMocks());

it("lists the latest notifications of a user, with how many are unread", async () => {
  Notification.findAll.mockResolvedValue([
    {
      id: 2,
      kind: "newFollower",
      data: '{"username":"bob"}',
      read: false,
      createdAt: "2026-12-10",
    },
    { id: 1, kind: "contactReply", data: "oops", read: true, createdAt: "x" },
  ]);
  Notification.count.mockResolvedValue(1);
  const result = await inAppNotificationService.list(5);
  expect(Notification.findAll).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { userId: 5 },
      limit: NOTIFICATIONS_SHOWN,
    }),
  );
  expect(result.unread).toBe(1);
  expect(result.notifications[0]).toEqual({
    id: 2,
    kind: "newFollower",
    data: { username: "bob" },
    read: false,
    createdAt: "2026-12-10",
  });
  // Unreadable data is no data
  expect(result.notifications[1].data).toEqual({});
});

it("marks all the notifications of a user as read", async () => {
  expect(await inAppNotificationService.markAllRead(5)).toEqual({ unread: 0 });
  expect(Notification.update).toHaveBeenCalledWith(
    { read: true },
    { where: { userId: 5, read: false } },
  );
});

it("removes one notification of a user, and counts the unread ones left", async () => {
  Notification.count.mockResolvedValue(2);
  expect(await inAppNotificationService.remove(5, 9)).toEqual({ unread: 2 });
  expect(Notification.destroy).toHaveBeenCalledWith({
    where: { id: 9, userId: 5 },
  });
});
