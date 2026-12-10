import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import "./Inbox.less";

/** The frame of the inbox and contact pages: the wordmark and a title */
export const ContactLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { t } = useTranslation();
  return (
    <div className="inbox">
      <div className="inbox__inner">
        <header className="inbox__header">
          <Link className="inbox__brand" to="/">
            kinkograph
          </Link>
          <h1 className="inbox__title">{t("inbox.title")}</h1>
          <p className="inbox__lead">{t("inbox.lead")}</p>
        </header>
        {children}
      </div>
    </div>
  );
};
