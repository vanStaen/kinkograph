import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Drawer } from "antd";
import {
  BellOutlined,
  CloseOutlined,
  EyeOutlined,
  HeartOutlined,
  MailOutlined,
  TeamOutlined,
  PictureOutlined,
  SafetyCertificateOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { observer } from "mobx-react";
import { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import {
  AppNotification,
  notificationStore,
} from "../../store/notificationStore";
import { pageStore } from "../../store/pageStore";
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
    case "collectionInvite":
      return {
        text: t("notificationsBell.collectionInvite", {
          username: data.username ?? "",
          title: data.title ?? "",
        }),
        link: "/collections",
      };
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

const ICONS: Record<string, React.ReactNode> = {
  friendRequest: <UserAddOutlined />,
  newFollower: <EyeOutlined />,
  moderation: <SafetyCertificateOutlined />,
  followingUploads: <PictureOutlined />,
  favorited: <HeartOutlined />,
  contactReply: <MailOutlined />,
  collectionInvite: <TeamOutlined />,
};

/**
 * The notifications entry of the avatar menu, for users with an account:
 * the new ones counted. It opens (or closes) the notification drawer, and
 * the menu stays open beside it.
 */
export const NotificationsMenuItem = observer(() => {
  const { t } = useTranslation();
  const { drawerOpen } = notificationStore;
  return (
    <button
      type="button"
      role="menuitem"
      aria-expanded={drawerOpen}
      className={`link menu__element notifications__menuItem${
        drawerOpen ? " notifications__menuItem--active" : ""
      }`}
      onClick={
        drawerOpen
          ? notificationStore.closeDrawer
          : notificationStore.openDrawer
      }
    >
      <BellOutlined className="menu__elementIcon" />
      <span className="menu__elementTitle">{t("notificationsBell.title")}</span>
      {notificationStore.unread > 0 && (
        <span className="notifications__count">{notificationStore.unread}</span>
      )}
    </button>
  );
});

/**
 * The notification drawer, from the left: the latest notifications (see
 * the settings "Notifications"), the new ones first. Opening it marks them
 * as read; the ones that were new stay highlighted while it is open, the
 * read ones are greyed out. Each one can be removed (its cross).
 */
export const NotificationDrawer = observer(() => {
  const { t, i18n } = useTranslation();
  const [newIds, setNewIds] = useState<Set<number>>(new Set());
  const { drawerOpen, notifications, loadError } = notificationStore;

  useEffect(() => {
    if (!drawerOpen) return;
    setNewIds(
      new Set(
        notificationStore.notifications
          .filter((notification) => !notification.read)
          .map((notification) => notification.id),
      ),
    );
    notificationStore.markAllRead();
  }, [drawerOpen]);

  // Going to a notification closes the drawer and the menu
  const leave = () => {
    notificationStore.closeDrawer();
    pageStore.setShowMenu(false);
  };

  const fresh = notifications.filter((n) => newIds.has(n.id));
  const earlier = notifications.filter((n) => !newIds.has(n.id));

  const renderList = (items: AppNotification[]) => (
    <ul className="notifications__list">
      {items.map((notification) => {
        const { text, link } = describeNotification(notification, t);
        const isNew = newIds.has(notification.id);
        return (
          <li
            key={notification.id}
            className={`notifications__item${
              isNew ? " notifications__item--new" : " notifications__item--read"
            }`}
          >
            <Link to={link} onClick={leave}>
              <span className="notifications__icon">
                {ICONS[notification.kind] ?? <BellOutlined />}
              </span>
              <span className="notifications__body">
                <span className="notifications__text">{text}</span>
                <span className="notifications__date">
                  {new Date(notification.createdAt).toLocaleString(
                    i18n.language,
                    {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  )}
                </span>
              </span>
              {isNew && <span className="notifications__dot" />}
            </Link>
            <button
              type="button"
              className="notifications__dismiss"
              aria-label={t("notificationsBell.dismiss")}
              title={t("notificationsBell.dismiss")}
              onClick={() => notificationStore.dismiss(notification.id)}
            >
              <CloseOutlined />
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Drawer
      title={t("notificationsBell.title")}
      placement="left"
      size="min(400px, 100vw)"
      open={drawerOpen}
      onClose={notificationStore.closeDrawer}
      rootClassName="notifications__drawer"
    >
      {loadError && (
        <p className="notifications__empty">
          {t("notificationsBell.loadFailed")}
        </p>
      )}
      {!loadError && notifications.length === 0 && (
        <div className="notifications__emptyState">
          <BellOutlined className="notifications__emptyIcon" />
          <p className="notifications__empty">{t("notificationsBell.empty")}</p>
        </div>
      )}
      {fresh.length > 0 && (
        <section>
          <h3 className="notifications__section">
            {t("notificationsBell.new")}
          </h3>
          {renderList(fresh)}
        </section>
      )}
      {earlier.length > 0 && (
        <section>
          {fresh.length > 0 && (
            <h3 className="notifications__section">
              {t("notificationsBell.earlier")}
            </h3>
          )}
          {renderList(earlier)}
        </section>
      )}
    </Drawer>
  );
});
