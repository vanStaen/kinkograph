import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { devStore } from "../../store/devStore";
import { Uploader } from "./Uploader/Uploader";
import {
  ADMIN_TABS,
  AdminDisplay,
  AdminHeader,
  isAdminDisplay,
} from "./AdminHeader/AdminHeader";
import { DevTab } from "./Dev/DevTab";
import { TagAdmin } from "./TagAdmin/TagAdmin";
import { PicAdmin } from "./PicAdmin/PicAdmin";
import {
  DASHBOARD_VIEWS,
  Dashboard,
  DashboardView,
} from "./Dashboard/Dashboard";
import { useAdminStats } from "./Dashboard/useAdminStats";
import { DangerTab } from "./Danger/DangerTab";

import "./Admin.less";

const isDashboardView = (display: AdminDisplay): display is DashboardView =>
  (DASHBOARD_VIEWS as string[]).includes(display);

export const Admin = observer(() => {
  // A tab can be opened from a link (/admin?tab=danger), also when the
  // admin page is already open (each navigation has its own key)
  const [searchParams] = useSearchParams();
  const { key: navigationKey } = useLocation();
  const tabParam = searchParams.get("tab");
  const [selected, setDisplay] = useState<AdminDisplay>(
    isAdminDisplay(tabParam) ? tabParam : "overview",
  );
  useEffect(() => {
    if (isAdminDisplay(tabParam)) setDisplay(tabParam);
  }, [tabParam, navigationKey]);
  const isAdmin = userStore.isAdmin;
  // In development (see devStore), the page also has a "Dev" tab, to be any
  // user. A user who is not an admin sees this tab only, to switch back.
  const devMode = devStore.isDevMode;
  const tabs = ADMIN_TABS.map((tab) => tab.key).filter((key) =>
    key === "dev" ? devMode : isAdmin,
  );
  // The selected tab, or the first one when it is not shown (any more)
  const display = tabs.includes(selected) ? selected : tabs[0];

  // Loaded once a dashboard tab is opened by an admin, kept between tabs
  const adminStats = useAdminStats(isAdmin && isDashboardView(display));

  return isAdmin || devMode ? (
    <div>
      <AdminHeader selected={display} setDisplay={setDisplay} tabs={tabs} />
      {display === "dev" && <DevTab />}
      {isDashboardView(display) && <Dashboard view={display} {...adminStats} />}
      {display === "upload" && <Uploader />}
      {display === "tag" && <TagAdmin />}
      {display === "pic" && <PicAdmin />}
      {display === "danger" && (
        <DangerTab
          // The users list, when loaded, no longer has the deleted accounts
          onUsersDeleted={() => {
            if (adminStats.stats) adminStats.reload();
          }}
        />
      )}
    </div>
  ) : authStore.hasAccess ? (
    <div className="admin__noAccess">
      You do not have admin rights.
      <br />
      <br />
      <br />
      <br />
      <br />
    </div>
  ) : (
    <div className="admin__noAccess">
      <Link className="link" to="/">
        You will need to connect first.
      </Link>
      <br />
      <br />
      <br />
      <br />
      <br />
    </div>
  );
});
