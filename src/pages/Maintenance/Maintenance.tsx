import React, { useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { AuthLayout } from "../../component/AuthForm/AuthLayout";
import { LoginForm } from "../../component/Login/LoginForm";
import { authStore } from "../../store/authStore";
import { maintenanceStore } from "../../store/maintenanceStore";

import "./Maintenance.less";

// A wrench (the shape of antd's ToolOutlined icon)
const WRENCH =
  "M876.6 239.5c-.5-.9-1.2-1.8-2-2.5-5-5-13.1-5-18.1 0L684.2 409.3l-67.9-67.9L788.7 169c.8-.8 1.4-1.6 2-2.5 3.6-6.1 1.6-13.9-4.5-17.5-98.2-58-226.8-44.7-311.3 39.7-67 67-89.2 162-66.5 247.4l-293 293c-3 3-2.8 7.9.3 11l169.7 169.7c3.1 3.1 8.1 3.3 11 .3l292.9-292.9c85.5 22.8 180.5.7 247.6-66.4 84.4-84.5 97.7-213.1 39.7-311.3zM786 499.8c-58.1 58.1-145.3 69.3-214.6 33.6l-8.8 8.8-.1-.1-274 274.1-79.2-79.2 230.1-230.1s0 .1.1.1l52.8-52.8c-35.7-69.3-24.5-156.5 33.6-214.6a184.2 184.2 0 01144-53.5L537 318.9a32.05 32.05 0 000 45.3l124.5 124.5a32.05 32.05 0 0045.3 0l132.8-132.8c3.7 51.8-14.4 104.8-53.6 143.9z";

/**
 * An empty picture frame hanging from a nail, swaying a little, with a tag
 * and a wrench on its corner: the gallery is being rehung. In gold.
 */
const HangingFrame: React.FC = () => (
  <svg
    className="maintenance__illustration"
    viewBox="0 0 200 170"
    aria-hidden="true"
    focusable="false"
  >
    <circle className="maintenance__nail" cx="100" cy="10" r="3.5" />
    <g className="maintenance__swing">
      <path className="maintenance__wire" d="M100 10 L52 52 M100 10 L148 52" />
      {/* The frame, its mat, and a faint landscape where the photo goes */}
      <rect
        className="maintenance__frame"
        x="40"
        y="50"
        width="120"
        height="90"
        rx="1"
      />
      <rect className="maintenance__mat" x="52" y="62" width="96" height="66" />
      <path
        className="maintenance__landscape"
        d="M56 122 L82 94 L98 110 L112 98 L144 122"
      />
      <circle className="maintenance__sun" cx="126" cy="80" r="6" />
      {/* The tag, tied to the bottom right corner */}
      <g className="maintenance__tag">
        <path
          className="maintenance__string"
          d="M156 138 C158 146 162 150 166 152"
        />
        <g transform="rotate(-14 172 158)">
          <path
            className="maintenance__label"
            d="M162 150 H182 Q185 150 185 153 V164 Q185 167 182 167 H162 L156 158.5 Z"
          />
          <circle className="maintenance__hole" cx="161" cy="158.5" r="1.6" />
          <svg
            x="166"
            y="152"
            width="13"
            height="13"
            viewBox="64 64 896 896"
            className="maintenance__wrench"
          >
            <path d={WRENCH} />
          </svg>
        </g>
      </g>
    </g>
  </svg>
);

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
            <HangingFrame />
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
