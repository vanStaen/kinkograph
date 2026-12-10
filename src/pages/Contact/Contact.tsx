import React from "react";
import { Navigate } from "react-router-dom";
import { Spin } from "antd";
import { observer } from "mobx-react";

import { authStore } from "../../store/authStore";
import { ContactLayout } from "../Inbox/ContactLayout";
import { ContactView } from "../Inbox/ContactView";
import { INBOX_PATH } from "../Inbox/contactApi";

import "../Inbox/Inbox.less";

/**
 * Write to the team without an account: a name, an email to be answered
 * at, and the message. Members have the conversation in their inbox.
 */
export const Contact: React.FC = observer(() => {
  if (authStore.loading) {
    return (
      <div className="inbox inbox--loading">
        <Spin />
      </div>
    );
  }
  if (authStore.hasAccess && !authStore.isGuest) {
    return <Navigate to={INBOX_PATH} replace />;
  }
  return (
    <ContactLayout>
      <ContactView isVisitor />
    </ContactLayout>
  );
});
