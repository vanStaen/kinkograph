import React, { useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import {
  LockOutlined,
  UnlockOutlined,
  SettingOutlined,
  UserOutlined,
  KeyOutlined,
} from "@ant-design/icons";

import { userStore } from "../../../../store/userStore";
import { authStore } from "../../../../store/authStore";
import { pageStore } from "../../../../store/pageStore";

import "./Menu.css";

export const Menu = observer(() => {
  const [showOpenLock, setShowOpenLock] = useState(false);

  const handleClickLogOut = () => {
    authStore.logout();
    setTimeout(function () {
      window.location.reload();
    }, 500);
  };

  return (
    <>
      <div
        className="menu__silentBackground"
        onClick={() => pageStore.setShowMenu(false)}
      ></div>
      <div
        onMouseLeave={() => pageStore.setShowMenu(false)}
        className="menu__Container"
      >
        <div
          className="link menu__element"
          onClick={() => pageStore.setShowProfile(true)}
        >
          <UserOutlined style={{ position: "relative", bottom: "-2px" }} />
          &nbsp; Profile
        </div>
        <div
          className="link menu__element"
          onClick={() => console("Settings)")}
        >
          <SettingOutlined style={{ position: "relative", bottom: "-2px" }} />
          &nbsp; Settings
        </div>

        <div className="menu__whiteline"></div>
        <div
          className="link menu__element"
          onMouseEnter={() => setShowOpenLock(true)}
          onMouseLeave={() => setShowOpenLock(false)}
          onClick={handleClickLogOut}
        >
          {showOpenLock ? (
            <UnlockOutlined style={{ position: "relative", bottom: "-2px" }} />
          ) : (
            <LockOutlined style={{ position: "relative", bottom: "-2px" }} />
          )}
          &nbsp; Logout
        </div>

        {userStore.isAdmin && (
          <>
            <div className="menu__whiteline"></div>
            <div className="link menu__element">
              <Link className="link menu__link" to="/admin/">
                <KeyOutlined style={{ position: "relative", bottom: "-2px" }} />
                &nbsp; Admin
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
});
