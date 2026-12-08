import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Avatar, Badge, Spin } from "antd";
import { LoadingOutlined } from "@ant-design/icons";

import { userStore } from "../../../store/userStore";
import { authStore } from "../../../store/authStore";
import { pageStore } from "../../../store/pageStore";
import { Menu } from "./Menu/Menu";
import { Filter } from "./Filter/Filter";

import diaboliAvatar from "../../../img/diaboliAvatar.png";

import "./GalleryHeader.less";

export const GalleryHeader = observer(({ tagInUrl, hideFilter, subTitle }) => {
  const spinIcon = (
    <LoadingOutlined style={{ fontSize: 24, color: "var(--kg-accent)" }} spin />
  );

  useEffect(() => {
    const elementHeader = document.getElementById("galleryHeader__main");
    if (elementHeader && hideFilter) {
      setTimeout(() => {
        elementHeader.style.height = "110px";
      }, 500);
    }
  }, [subTitle]);

  return (
    <div className="galleryHeader__main" id="galleryHeader__main">
      {hideFilter ? (
        <div className="filter__container"></div>
      ) : (
        <Filter tagInUrl={tagInUrl} hideFilter={hideFilter} />
      )}
      <div className="galleryHeader__title">
        kinkograph
        {subTitle && <div className="galleryHeader__subtitle">{subTitle}</div>}
      </div>

      <div className="galleryHeader__profile">
        {authStore.isGuest ? (
          <span
            onClick={() => pageStore.setShowMenu(!pageStore.showMenu)}
            className="link"
          >
            <Avatar
              src={diaboliAvatar}
              className="galleryHeader__avatar"
              size={50}
            />
          </span>
        ) : (
          <span
            onClick={() => pageStore.setShowMenu(!pageStore.showMenu)}
            className="link"
          >
            <Badge count={userStore.isLoading ? 0 : 0} offset={[0, 5]}>
              <Avatar
                src={
                  userStore.isLoading
                    ? null
                    : userStore.avatar
                      ? userStore.avatar
                      : diaboliAvatar
                }
                icon={userStore.isLoading && <Spin indicator={spinIcon} />}
                className="galleryHeader__avatar"
                size={50}
              />
            </Badge>
          </span>
        )}
        {pageStore.showMenu && <Menu isGuest={authStore.isGuest} />}
      </div>
    </div>
  );
});
