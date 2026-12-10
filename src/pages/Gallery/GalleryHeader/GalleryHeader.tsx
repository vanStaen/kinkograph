import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Avatar, Spin } from "antd";
import { LoadingOutlined } from "@ant-design/icons";

import { userStore } from "../../../store/userStore";
import { authStore } from "../../../store/authStore";
import { pageStore } from "../../../store/pageStore";
import { Menu } from "./Menu/Menu";
import { Filter } from "./Filter/Filter";
import { NotificationBell } from "../../../component/NotificationBell/NotificationBell";
import { settingsStore } from "../../../store/settingsStore";

import diaboliAvatar from "../../../img/diaboliAvatar.png";

import "./GalleryHeader.less";

export const GalleryHeader = observer(({ tagInUrl, hideFilter, subTitle }) => {
  const spinIcon = (
    <LoadingOutlined style={{ fontSize: 20, color: "var(--kg-accent)" }} spin />
  );

  useEffect(() => {
    const elementHeader = document.getElementById("galleryHeader__main");
    if (elementHeader && hideFilter) {
      setTimeout(() => {
        elementHeader.style.height = "110px";
      }, 500);
    }
  }, [subTitle]);

  const isLoadingUser = !authStore.isGuest && userStore.isLoading;
  const avatarSrc = authStore.isGuest
    ? diaboliAvatar
    : isLoadingUser
      ? null
      : userStore.avatar || diaboliAvatar;

  return (
    <header className="galleryHeader__main" id="galleryHeader__main">
      {hideFilter ? (
        <div className="filter__container"></div>
      ) : (
        <Filter tagInUrl={tagInUrl} />
      )}
      <div className="galleryHeader__title">
        <div className="galleryHeader__wordmark">kinkograph</div>
        {subTitle && <div className="galleryHeader__subtitle">{subTitle}</div>}
      </div>

      <div className="galleryHeader__profile">
        {settingsStore.hasAccount && (
          <div className="galleryHeader__bell">
            <NotificationBell />
          </div>
        )}
        <button
          type="button"
          aria-label="Menu"
          aria-haspopup="menu"
          aria-expanded={pageStore.showMenu}
          onClick={() => pageStore.setShowMenu(!pageStore.showMenu)}
          className={`galleryHeader__avatarButton${
            pageStore.showMenu ? " galleryHeader__avatarButton--open" : ""
          }`}
        >
          <Avatar
            src={avatarSrc}
            icon={isLoadingUser && <Spin indicator={spinIcon} />}
            className="galleryHeader__avatar"
            size={44}
          />
        </button>
        {pageStore.showMenu && (
          <Menu isGuest={authStore.isGuest} avatar={avatarSrc} />
        )}
      </div>
    </header>
  );
});
