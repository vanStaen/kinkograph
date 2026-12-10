import React from "react";
import { Navigate } from "react-router-dom";
import { observer } from "mobx-react";
import { ConfigProvider } from "antd";

import { authStore } from "../../store/authStore";
import { GOLD_THEME } from "../../style/goldTheme";

import "./PersonalSpace.less";

/**
 * A page of the personal space of a logged in user (the favorites, the
 * collections): its own scrolling page, gold where antd would be blue.
 * Visitors and guests go back to the gallery.
 */
export const PersonalPage = observer(
  ({ children }: { children: React.ReactNode }) => {
    if (authStore.loading) return null;
    if (!authStore.hasAccess || authStore.isGuest) {
      return <Navigate to="/" replace />;
    }
    return (
      <ConfigProvider theme={GOLD_THEME}>
        <div className="personalSpace">{children}</div>
      </ConfigProvider>
    );
  },
);
