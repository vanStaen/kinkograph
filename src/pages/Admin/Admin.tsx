import React, { useCallback, useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Modal } from "antd";
import { useTranslation } from "react-i18next";

import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { devStore } from "../../store/devStore";
import { Uploader } from "./Uploader/Uploader";
import {
  ADMIN_TABS,
  AdminDisplay,
  AdminHeader,
  adminDisplayFromPage,
  adminPageOf,
} from "./AdminHeader/AdminHeader";
import { DevTab } from "./Dev/DevTab";
import { TagAdmin } from "./TagAdmin/TagAdmin";
import { PicAdmin } from "./PicAdmin/PicAdmin";
import { AdultAdmin } from "./AdultAdmin/AdultAdmin";
import {
  DASHBOARD_VIEWS,
  Dashboard,
  DashboardView,
} from "./Dashboard/Dashboard";
import { useAdminStats } from "./Dashboard/useAdminStats";
import { DangerTab } from "./Danger/DangerTab";
import { EmailsTab } from "./Emails/EmailsTab";
import { ContactTab } from "./Contact/ContactTab";
import { fetchAdminContact } from "./Contact/contactAdminApi";
import { confirmDialog } from "../../helpers/confirmAction";

import "./Admin.less";

const isDashboardView = (display: AdminDisplay): display is DashboardView =>
  (DASHBOARD_VIEWS as string[]).includes(display);

export const Admin = observer(() => {
  // The open tab is in the URL (/admin?page=uploads), so that it can be
  // linked to and survives a reload. Older links use ?tab=<key>.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected: AdminDisplay =
    adminDisplayFromPage(searchParams.get("page")) ??
    adminDisplayFromPage(searchParams.get("tab")) ??
    "overview";
  const setDisplay = (next: AdminDisplay) =>
    setSearchParams({ page: adminPageOf(next) }, { replace: true });
  const isAdmin = userStore.isAdmin;
  // In development (see devStore), the page also has a "Dev" tab, to be any
  // user. A user who is not an admin sees this tab only, to switch back.
  const devMode = devStore.isDevMode;
  const tabs = ADMIN_TABS.map((tab) => tab.key).filter((key) =>
    key === "dev" ? devMode : isAdmin,
  );
  // The selected tab, or the first one when it is not shown (any more)
  const display = tabs.includes(selected) ? selected : tabs[0];

  const { t } = useTranslation();
  const [modal, modalHolder] = Modal.useModal();
  // Unsaved changes in the Emails tab: confirmed before leaving it
  const emailsDirty = useRef(false);
  const setEmailsDirty = useCallback((dirty: boolean) => {
    emailsDirty.current = dirty;
  }, []);
  // Runs leave() at once, or once unsaved emails changes are discarded
  const confirmLeaveTab = (leave: () => void) => {
    if (display !== "emails" || !emailsDirty.current) {
      leave();
      return;
    }
    confirmDialog(modal.confirm, {
      title: t("adminEmails.discardTitle"),
      content: t("adminEmails.discardText"),
      okText: t("adminEmails.discard"),
      cancelText: t("confirm.cancel"),
      onOk: () => {
        emailsDirty.current = false;
        leave();
      },
    });
  };
  const changeDisplay = (next: AdminDisplay) => {
    if (next === display) return;
    confirmLeaveTab(() => setDisplay(next));
  };
  // The X in the header: back to the gallery
  const navigate = useNavigate();
  const closeAdmin = () => confirmLeaveTab(() => navigate("/"));

  // Number of unread contact messages, shown on the tab (not blocking)
  const [unreadContact, setUnreadContact] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    fetchAdminContact()
      .then((contact) => setUnreadContact(contact.unreadCount))
      .catch(() => setUnreadContact(0));
  }, [isAdmin]);

  // Loaded once a dashboard tab is opened by an admin, kept between tabs
  const adminStats = useAdminStats(isAdmin && isDashboardView(display));

  return isAdmin || devMode ? (
    <div>
      {modalHolder}
      <AdminHeader
        selected={display}
        setDisplay={changeDisplay}
        tabs={tabs}
        onClose={closeAdmin}
        counts={{ contact: unreadContact }}
      />
      {display === "dev" && <DevTab />}
      {isDashboardView(display) && <Dashboard view={display} {...adminStats} />}
      {display === "upload" && <Uploader />}
      {display === "tag" && <TagAdmin />}
      {display === "pic" && <PicAdmin />}
      {display === "adult" && <AdultAdmin />}
      {display === "contact" && <ContactTab onUnreadCount={setUnreadContact} />}
      {display === "emails" && <EmailsTab onDirtyChange={setEmailsDirty} />}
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
