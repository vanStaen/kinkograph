import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Popover } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { observer } from "mobx-react";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import {
  AppNotification,
  notificationStore,
} from "../../store/notificationStore";
import { profilePath } from "../../pages/Profile/profileApi";

import "./NotificationBell.less";

// How often the bell looks for new notifications, while the page is shown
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
 * The bell of the gallery, for users with an account: the latest
 * notifications (see the settings "Notifications"), the new ones counted.
 * Opening it marks them as read.
 */
export const NotificationBell = observer(() => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  // The ones that were new when the list was opened stay highlighted
  const [newIds, setNewIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    notificationStore.load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") notificationStore.load();
    }, NOTIFICATIONS_POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const toggle = (visible: boolean) => {
    setOpen(visible);
    if (visible) {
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

  const content = (
    <div className="notificationBell__panel">
      {notificationStore.loadError && (
        <p className="notificationBell__empty">
          {t("notificationsBell.loadFailed")}
        </p>
      )}
      {!notificationStore.loadError &&
        notificationStore.notifications.length === 0 && (
          <p className="notificationBell__empty">
            {t("notificationsBell.empty")}
          </p>
        )}
      {notificationStore.notifications.length > 0 && (
        <ul className="notificationBell__list">
          {notificationStore.notifications.map((notification) => {
            const { text, link } = describeNotification(notification, t);
            return (
              <li
                key={notification.id}
                className={`notificationBell__item${
                  newIds.has(notification.id)
                    ? " notificationBell__item--new"
                    : ""
                }`}
              >
                <Link to={link} onClick={() => setOpen(false)}>
                  <span className="notificationBell__text">{text}</span>
                  <span className="notificationBell__date">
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
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title={t("notificationsBell.title")}
      content={content}
      open={open}
      onOpenChange={toggle}
    >
      <Badge
        count={notificationStore.unread}
        size="small"
        offset={[-4, 4]}
        className="notificationBell"
      >
        <Button
          type="text"
          shape="circle"
          icon={<BellOutlined />}
          aria-label={t("notificationsBell.title")}
          className="notificationBell__button"
        />
      </Badge>
    </Popover>
  );
});
