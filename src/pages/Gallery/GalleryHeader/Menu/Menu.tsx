import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { Avatar } from "antd";
import {
  LockOutlined,
  UnlockOutlined,
  SettingOutlined,
  UserOutlined,
  ReconciliationOutlined,
  HeartOutlined,
  AppstoreOutlined,
  SignatureOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { userStore } from "../../../../store/userStore";
import { authStore } from "../../../../store/authStore";
import { pageStore } from "../../../../store/pageStore";
import { devStore } from "../../../../store/devStore";
import { notificationStore } from "../../../../store/notificationStore";
import { settingsStore } from "../../../../store/settingsStore";
import { NotificationsMenuItem } from "../../../../component/Notifications/Notifications";

import "./Menu.less";

// Length of the fade in/out, keep in step with Menu.less
const TRANSITION_MS = 250;

export const Menu = observer(({ isGuest, avatar = null }) => {
  const [showOpenLock, setShowOpenLock] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const isClosing = useRef(false);
  const { t } = useTranslation();

  useEffect(() => {
    // Mount hidden, then show on the next frame so the transition runs
    const frame = requestAnimationFrame(() => setIsVisible(true));
    const handleKeyDown = (event: KeyboardEvent) => {
      // With the drawer open, Escape closes the drawer only (run before the
      // drawer's own handler, so it still reads as open)
      if (event.key === "Escape" && !notificationStore.drawerOpen) {
        handleHideMenu();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  const handleHideMenu = () => {
    if (isClosing.current) {
      return;
    }
    isClosing.current = true;
    setIsVisible(false);
    notificationStore.closeDrawer();
    setTimeout(() => {
      pageStore.setShowMenu(false);
    }, TRANSITION_MS);
  };

  const handleClickLogOut = () => {
    authStore.logout();
    setTimeout(function () {
      window.location.href = window.location.origin;
    }, 500);
  };

  const visibleClass = isVisible ? " menu--visible" : "";

  return (
    <>
      {/* With the drawer open, its mask is the background (a click on it
          closes the drawer only) */}
      {!notificationStore.drawerOpen && (
        <div
          className={`menu__silentBackground${visibleClass}`}
          onClick={handleHideMenu}
        ></div>
      )}
      <div
        onMouseLeave={() => {
          // The drawer's mask comes under the mouse: the menu stays open
          if (!notificationStore.drawerOpen) handleHideMenu();
        }}
        className={`menu__Container${visibleClass}`}
        role="menu"
      >
        <div className="menu__identity">
          <Avatar
            src={avatar}
            size={36}
            className="menu__identityAvatar"
            icon={!avatar && <UserOutlined />}
          />
          <div className="menu__identityText">
            <div className="menu__identityName">
              {isGuest ? "Guest" : userStore.username || "…"}
            </div>
            <div className="menu__identityCaption">
              {isGuest ? "Browsing as guest" : "Signed in"}
            </div>
          </div>
        </div>
        <div className="menu__divider"></div>

        {isGuest ? (
          <>
            <div
              role="menuitem"
              className="link menu__element menu__element--highlight"
              onClick={() =>
                (window.location.href = window.location.origin + "/signup")
              }
            >
              <SignatureOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">{t("login.signUp")}</span>
            </div>
            <Link
              role="menuitem"
              className="link menu__element"
              to="/settings"
              onClick={handleHideMenu}
            >
              <SettingOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Settings</span>
            </Link>
          </>
        ) : (
          <>
            <Link
              role="menuitem"
              className="link menu__element"
              to="/profile"
              onClick={handleHideMenu}
            >
              <UserOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Profile</span>
            </Link>
            {settingsStore.hasAccount && <NotificationsMenuItem />}
            <Link
              role="menuitem"
              className="link menu__element"
              to="/favorites"
              onClick={handleHideMenu}
            >
              <HeartOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Favorites</span>
            </Link>
            <Link
              role="menuitem"
              className="link menu__element"
              to="/my-collections"
              onClick={handleHideMenu}
            >
              <AppstoreOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Collections</span>
            </Link>
            <Link
              role="menuitem"
              className="link menu__element"
              to="/settings"
              onClick={handleHideMenu}
            >
              <SettingOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Settings</span>
            </Link>
          </>
        )}

        {/* In development, the admin page has the Dev tab for everybody */}
        {(userStore.isAdmin || devStore.isDevMode) && (
          <>
            <div className="menu__divider"></div>
            <Link
              role="menuitem"
              className="link menu__element"
              to="/admin/"
              onClick={handleHideMenu}
            >
              <ReconciliationOutlined className="menu__elementIcon" />
              <span className="menu__elementTitle">Admin</span>
            </Link>
          </>
        )}

        {!isGuest && (
          <>
            <div className="menu__divider"></div>
            <div
              role="menuitem"
              className="link menu__element menu__element--danger"
              onMouseEnter={() => setShowOpenLock(true)}
              onMouseLeave={() => setShowOpenLock(false)}
              onClick={handleClickLogOut}
            >
              {showOpenLock ? (
                <UnlockOutlined className="menu__elementIcon" />
              ) : (
                <LockOutlined className="menu__elementIcon" />
              )}
              <span className="menu__elementTitle">Logout</span>
            </div>
          </>
        )}
      </div>
    </>
  );
});
