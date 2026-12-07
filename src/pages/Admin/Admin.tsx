import React, { useState } from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { LockOutlined } from "@ant-design/icons";
import { ConfigProvider, theme } from "antd";

import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { Uploader } from "./Uploader/Uploader";
import { AdminHeader } from "./AdminHeader/AdminHeader";
import { UserAdmin } from "./UserAdmin/UserAdmin";
import { TagAdmin } from "./TagAdmin/TagAdmin";
import { PicAdmin } from "./PicAdmin/PicAdmin";

import "./Admin.less";

// Scope a dark antd theme to the admin area so drawers, selects, inputs and
// switches match the page instead of rendering with antd's light defaults.
const adminTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: "#ffffff",
    colorBgElevated: "#1c1c1c",
    borderRadius: 3,
  },
};

export const Admin = observer(() => {
  const [display, setDisplay] = useState("upload");
  return userStore.isAdmin ? (
    <ConfigProvider theme={adminTheme}>
      <div className="admin__main">
        <AdminHeader setDisplay={setDisplay} />
        {display === "upload" && <Uploader />}
        {display === "tag" && <TagAdmin />}
        {display === "user" && <UserAdmin />}
        {display === "pic" && <PicAdmin />}
      </div>
    </ConfigProvider>
  ) : authStore.hasAccess ? (
    <div className="admin__noAccess">
      <LockOutlined className="admin__noAccessIcon" />
      You do not have admin rights.
    </div>
  ) : (
    <div className="admin__noAccess">
      <LockOutlined className="admin__noAccessIcon" />
      <Link className="link" to="/">
        You will need to connect first.
      </Link>
    </div>
  );
});
