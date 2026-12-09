import React, { useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { AuthLayout } from "../../component/AuthForm/AuthLayout";
import { LoginForm } from "../../component/Login/LoginForm";
import { authStore } from "../../store/authStore";
import { maintenanceStore } from "../../store/maintenanceStore";

import "./Maintenance.less";

/**
 * Shown instead of the app while it is offline for maintenance, in the
 * layout of the welcome page, with the message of the admin. An admin can
 * still log in from here, and then uses the app as usual.
 */
export const Maintenance: React.FC = observer(() => {
  const { t } = useTranslation();
  const [showLogin, setShowLogin] = useState(false);
  const loggedIn = authStore.hasAccess;

  const logout = async () => {
    try {
      await authStore.logout();
    } finally {
      authStore.setIsGuest(false);
      authStore.setHasAccess(false);
    }
  };

  return (
    <AuthLayout footer={false}>
      <div className="maintenance" data-testid="maintenance">
        {showLogin && !loggedIn ? (
          <>
            <LoginForm />
            <button
              type="button"
              className="maintenance__link"
              onClick={() => setShowLogin(false)}
            >
              ← {t("maintenance.back")}
            </button>
          </>
        ) : (
          <>
            <span className="maintenance__eyebrow">
              {t("maintenance.eyebrow")}
            </span>
            <h1 className="maintenance__title">{t("maintenance.title")}</h1>
            <p className="maintenance__text">{t("maintenance.text")}</p>
            {maintenanceStore.message && (
              <figure className="maintenance__message">
                <figcaption className="maintenance__messageLabel">
                  {t("maintenance.messageFrom")}
                </figcaption>
                <blockquote>{maintenanceStore.message}</blockquote>
              </figure>
            )}
            {loggedIn && !authStore.isGuest && (
              <p className="maintenance__text">{t("maintenance.notAdmin")}</p>
            )}
            <p className="maintenance__thanks">{t("maintenance.thanks")}</p>
            <button
              type="button"
              className="maintenance__link"
              onClick={() => (loggedIn ? logout() : setShowLogin(true))}
            >
              {loggedIn ? t("maintenance.logout") : t("maintenance.adminLogin")}
            </button>
          </>
        )}
      </div>
    </AuthLayout>
  );
});
