import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellOutlined, DownOutlined, UpOutlined } from "@ant-design/icons";
import { observer } from "mobx-react";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import {
  AppNotification,
  notificationStore,
} from "../../store/notificationStore";
import { profilePath } from "../../pages/Profile/profileApi";

import "./Notifications.less";

// How often the app looks for new notifications, while the page is shown
export const NOTIFICATIONS_POLL_MS = 2 * 60 * 1000;

/** What a notification says, and where it leads */
export const describeNotification = (
  notification: AppNotification,
  t: TFunction,
): { text: string; link: string } => {
  const { data } = notification;
  switch (notification.kind) {
    case "friendRequest":
    case "newFollower":
      return {
        text: t(`notificationsBell.${notification.kind}`, {
          username: data.username ?? "",
        }),
        link: data.username ? profilePath(data.username) : "/profile",
      };
    case "moderation":
      return {
        text: [
          data.online
            ? t("notificationsBell.moderationOnline", { count: data.online })
            : null,
          data.refused
            ? t("notificationsBell.moderationRefused", { count: data.refused })
            : null,
        ]
          .filter(Boolean)
          .join(". "),
        link: "/profile?tab=pictures",
      };
    case "followingUploads":
      return {
        text: t("notificationsBell.followingUploads", {
          summary: data.summary ?? "",
        }),
        link: "/",
      };
    case "favorited":
      return {
        text: t("notificationsBell.favorited", { count: data.count ?? 1 }),
        link: "/profile?tab=pictures",
      };
    case "contactReply":
      return { text: t("notificationsBell.contactReply"), link: "/inbox" };
    default:
      return { text: "", link: "/" };
  }
};

/**
 * Looks for new notifications now, then regularly while the page is shown,
 * so the avatar can tell there are new ones while the menu is closed.
 */
export const useNotificationsPolling = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    notificationStore.load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") notificationStore.load();
    }, NOTIFICATIONS_POLL_MS);
    return () => clearInterval(timer);
  }, [enabled]);
};

/**
 * The notifications entry of the avatar menu, for users with an account:
 * the new ones counted, and the latest ones (see the settings
 * "Notifications") listed under it once opened. Opening it marks them as
 * read.
 */
export const NotificationsMenuItem = observer(
  ({ onNavigate }: { onNavigate?: () => void }) => {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = useState(false);
    // The ones that were new when the list was opened stay highlighted
    const [newIds, setNewIds] = useState<Set<number>>(new Set());

    const toggle = () => {
      const opening = !open;
      setOpen(opening);
      if (opening) {
        setNewIds(
          new Set(
            notificationStore.notifications
              .filter((notification) => !notification.read)
              .map((notification) => notification.id),
          ),
        );
        notificationStore.markAllRead();
      }
    };

    return (
      <>
        <button
          type="button"
          role="menuitem"
          aria-expanded={open}
          className="link menu__element notifications__menuItem"
          onClick={toggle}
        >
          <BellOutlined className="menu__elementIcon" />
          <span className="menu__elementTitle">
            {t("notificationsBell.title")}
          </span>
          {notificationStore.unread > 0 && (
            <span
              className="notifications__count"
              aria-label={`${notificationStore.unread}`}
            >
              {notificationStore.unread}
            </span>
          )}
          {open ? (
            <UpOutlined className="notifications__chevron" />
          ) : (
            <DownOutlined className="notifications__chevron" />
          )}
        </button>
        {open && (
          <div className="notifications__panel">
            {notificationStore.loadError && (
              <p className="notifications__empty">
                {t("notificationsBell.loadFailed")}
              </p>
            )}
            {!notificationStore.loadError &&
              notificationStore.notifications.length === 0 && (
                <p className="notifications__empty">
                  {t("notificationsBell.empty")}
                </p>
              )}
            {notificationStore.notifications.length > 0 && (
              <ul className="notifications__list">
                {notificationStore.notifications.map((notification) => {
                  const { text, link } = describeNotification(notification, t);
                  return (
                    <li
                      key={notification.id}
                      className={`notifications__item${
                        newIds.has(notification.id)
                          ? " notifications__item--new"
                          : ""
                      }`}
                    >
                      <Link to={link} onClick={onNavigate}>
                        <span className="notifications__text">{text}</span>
                        <span className="notifications__date">
                          {new Date(notification.createdAt).toLocaleDateString(
                            i18n.language,
                            { day: "numeric", month: "short" },
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </>
    );
  },
);
