import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { Uploader } from "./Uploader/Uploader";
import {
  AdminDisplay,
  AdminHeader,
  isAdminDisplay,
} from "./AdminHeader/AdminHeader";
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
  const [display, setDisplay] = useState<AdminDisplay>(
    isAdminDisplay(tabParam) ? tabParam : "overview",
  );
  useEffect(() => {
    if (isAdminDisplay(tabParam)) setDisplay(tabParam);
  }, [tabParam, navigationKey]);
  // Loaded once a dashboard tab is opened by an admin, kept between tabs
  const adminStats = useAdminStats(
    userStore.isAdmin && isDashboardView(display),
  );

  return userStore.isAdmin ? (
    <div>
      <AdminHeader selected={display} setDisplay={setDisplay} />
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
