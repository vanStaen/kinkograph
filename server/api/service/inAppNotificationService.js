import { Notification } from "../../models/Notification.js";

// The notifications shown in the app (the bell of the gallery): the latest
// ones of a user, marking them as read, and removing one. They are created by the
// notification service (see notifyInApp).

export const NOTIFICATIONS_SHOWN = 50;

const parseData = (data) => {
  try {
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const inAppNotificationService = {
  /** The latest notifications of a user, and how many are unread */
  async list(userId) {
    const [rows, unread] = await Promise.all([
      Notification.findAll({
        where: { userId },
        order: [["createdAt", "DESC"]],
        limit: NOTIFICATIONS_SHOWN,
      }),
      Notification.count({ where: { userId, read: false } }),
    ]);
    return {
      notifications: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        data: parseData(row.data),
        read: Boolean(row.read),
        createdAt: row.createdAt,
      })),
      unread,
    };
  },

  /** Marks all the notifications of a user as read */
  async markAllRead(userId) {
    await Notification.update(
      { read: true },
      { where: { userId, read: false } },
    );
    return { unread: 0 };
  },

  /** Removes one notification of a user (none of someone else's) */
  async remove(userId, id) {
    await Notification.destroy({ where: { id, userId } });
    return {
      unread: await Notification.count({ where: { userId, read: false } }),
    };
  },
};
