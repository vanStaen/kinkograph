import { action, makeObservable, observable, runInAction } from "mobx";

import { apiRequest } from "../helpers/api";
import { InAppNotificationKind } from "../pages/Settings/settingsDefinitions";

/** A notification of the app (the bell of the gallery) */
export interface AppNotification {
  id: number;
  kind: InAppNotificationKind;
  /** Who or how many, depending on the kind */
  data: {
    username?: string;
    title?: string;
    count?: number;
    online?: number;
    refused?: number;
    summary?: string;
  };
  read: boolean;
  createdAt: string;
}

/** The latest notifications of the logged in user, and how many are new */
export class NotificationStore {
  notifications: AppNotification[] = [];
  unread = 0;
  loadError: unknown = null;
  /** The notification drawer is shown */
  drawerOpen = false;

  constructor() {
    makeObservable(this, {
      notifications: observable,
      unread: observable,
      loadError: observable,
      drawerOpen: observable,
      openDrawer: action,
      closeDrawer: action,
      load: action,
      markAllRead: action,
      dismiss: action,
    });
  }

  load = async () => {
    try {
      const result = await apiRequest<{
        notifications: AppNotification[];
        unread: number;
      }>("/notifications");
      runInAction(() => {
        this.notifications = result?.notifications ?? [];
        this.unread = result?.unread ?? 0;
        this.loadError = null;
      });
    } catch (err) {
      runInAction(() => {
        this.loadError = err;
      });
    }
  };

  openDrawer = () => {
    this.drawerOpen = true;
  };

  closeDrawer = () => {
    this.drawerOpen = false;
  };

  /** Marks them all as read (they stay in the list) */
  markAllRead = async () => {
    if (this.unread === 0) return;
    this.unread = 0;
    try {
      await apiRequest("/notifications/read", { method: "POST" });
    } catch (err) {
      // Shown as new again at the next load
      console.error(err);
    }
  };

  /** Removes one notification, right away from the list */
  dismiss = async (id: number) => {
    const removed = this.notifications.find((n) => n.id === id);
    if (!removed) return;
    this.notifications = this.notifications.filter((n) => n.id !== id);
    if (!removed.read && this.unread > 0) this.unread -= 1;
    try {
      await apiRequest(`/notifications/${id}`, { method: "DELETE" });
    } catch (err) {
      // Back at the next load
      console.error(err);
    }
  };
}

export const notificationStore = new NotificationStore();
