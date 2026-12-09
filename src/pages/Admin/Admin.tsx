import React, { useCallback, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { Modal } from "antd";
import { useTranslation } from "react-i18next";

import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { Uploader } from "./Uploader/Uploader";
import { AdminDisplay, AdminHeader } from "./AdminHeader/AdminHeader";
import { TagAdmin } from "./TagAdmin/TagAdmin";
import { PicAdmin } from "./PicAdmin/PicAdmin";
import {
  DASHBOARD_VIEWS,
  Dashboard,
  DashboardView,
} from "./Dashboard/Dashboard";
import { useAdminStats } from "./Dashboard/useAdminStats";
import { EmailsTab } from "./Emails/EmailsTab";
import { confirmDialog } from "../../helpers/confirmAction";

import "./Admin.less";

const isDashboardView = (display: AdminDisplay): display is DashboardView =>
  (DASHBOARD_VIEWS as string[]).includes(display);

export const Admin = observer(() => {
  const [display, setDisplay] = useState<AdminDisplay>("overview");
  const { t } = useTranslation();
  const [modal, modalHolder] = Modal.useModal();
  // Unsaved changes in the Emails tab: confirmed before leaving it
  const emailsDirty = useRef(false);
  const setEmailsDirty = useCallback((dirty: boolean) => {
    emailsDirty.current = dirty;
  }, []);
  const changeDisplay = (next: AdminDisplay) => {
    if (next === display) return;
    if (display !== "emails" || !emailsDirty.current) {
      setDisplay(next);
      return;
    }
    confirmDialog(modal.confirm, {
      title: t("adminEmails.discardTitle"),
      content: t("adminEmails.discardText"),
      okText: t("adminEmails.discard"),
      cancelText: t("confirm.cancel"),
      onOk: () => {
        emailsDirty.current = false;
        setDisplay(next);
      },
    });
  };
  // Loaded once a dashboard tab is opened by an admin, kept between tabs
  const adminStats = useAdminStats(
    userStore.isAdmin && isDashboardView(display),
  );

  return userStore.isAdmin ? (
    <div>
      {modalHolder}
      <AdminHeader selected={display} setDisplay={changeDisplay} />
      {isDashboardView(display) && <Dashboard view={display} {...adminStats} />}
      {display === "upload" && <Uploader />}
      {display === "tag" && <TagAdmin />}
      {display === "pic" && <PicAdmin />}
      {display === "emails" && <EmailsTab onDirtyChange={setEmailsDirty} />}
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
