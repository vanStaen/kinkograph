import React from "react";
import { observer } from "mobx-react";
import { Avatar, Spin } from "antd";
import { LoadingOutlined, UserOutlined } from "@ant-design/icons";

import { userStore } from "../../../store/userStore";
import { authStore } from "../../../store/authStore";
import { pageStore } from "../../../store/pageStore";
import { Menu } from "./Menu/Menu";
import { Filter } from "./Filter/Filter";
import {
  NotificationDrawer,
  useNotificationsPolling,
} from "../../../component/Notifications/Notifications";
import { notificationStore } from "../../../store/notificationStore";
import { settingsStore } from "../../../store/settingsStore";

import "./GalleryHeader.less";

export const GalleryHeader = observer(({ tagInUrl }) => {
  const spinIcon = (
    <LoadingOutlined style={{ fontSize: 20, color: "var(--kg-accent)" }} spin />
  );

  useNotificationsPolling(settingsStore.hasAccount);
  const hasNewNotifications =
    settingsStore.hasAccount && notificationStore.unread > 0;

  const isLoadingUser = !authStore.isGuest && userStore.isLoading;
  // Without an avatar of their own, the user gets a plain icon
  const avatarSrc =
    authStore.isGuest || isLoadingUser ? null : userStore.avatar || null;

  return (
    <header className="galleryHeader__main" id="galleryHeader__main">
      <Filter tagInUrl={tagInUrl} />
      <div className="galleryHeader__title">
        <div className="galleryHeader__wordmark">kinkograph</div>
      </div>

      <div
        className={`galleryHeader__profile${
          notificationStore.drawerOpen && pageStore.showMenu
            ? " galleryHeader__profile--aboveDrawer"
            : ""
        }`}
      >
        <button
          type="button"
          aria-label={hasNewNotifications ? "Menu, new notifications" : "Menu"}
          aria-haspopup="menu"
          aria-expanded={pageStore.showMenu}
          onClick={() => pageStore.setShowMenu(!pageStore.showMenu)}
          className={`galleryHeader__avatarButton${
            pageStore.showMenu ? " galleryHeader__avatarButton--open" : ""
          }`}
        >
          <Avatar
            src={avatarSrc}
            icon={
              isLoadingUser ? (
                <Spin indicator={spinIcon} />
              ) : (
                !avatarSrc && <UserOutlined />
              )
            }
            className="galleryHeader__avatar"
            size={44}
          />
          {hasNewNotifications && (
            <span className="galleryHeader__notificationDot" />
          )}
        </button>
        {pageStore.showMenu && (
          <Menu isGuest={authStore.isGuest} avatar={avatarSrc} />
        )}
      </div>
      {settingsStore.hasAccount && <NotificationDrawer />}
    </header>
  );
});
