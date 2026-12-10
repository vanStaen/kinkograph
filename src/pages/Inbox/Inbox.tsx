import React from "react";
import { Navigate } from "react-router-dom";
import { Spin } from "antd";
import { observer } from "mobx-react";

import { authStore } from "../../store/authStore";
import { ContactLayout } from "./ContactLayout";
import { ContactView } from "./ContactView";
import { CONTACT_PATH } from "./contactApi";

import "./Inbox.less";

/**
 * The inbox of a member: their conversation with the team. Visitors and
 * guests (no account to be answered on) are sent to the contact page.
 */
export const Inbox: React.FC = observer(() => {
  if (authStore.loading) {
    return (
      <div className="inbox inbox--loading">
        <Spin />
      </div>
    );
  }
  if (!authStore.hasAccess || authStore.isGuest) {
    return <Navigate to={CONTACT_PATH} replace />;
  }
  return (
    <ContactLayout>
      <ContactView />
    </ContactLayout>
  );
});
