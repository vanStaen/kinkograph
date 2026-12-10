import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ConfigProvider } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { GOLD_THEME } from "../../style/goldTheme";

import "./Inbox.less";

/**
 * The frame of the inbox and contact pages: the wordmark, a title, and a
 * close button (top right) back to where the user came from
 */
export const ContactLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Back to the previous page of the app, or the gallery when opened directly
  const close = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof index === "number" && index > 0) navigate(-1);
    else navigate("/");
  };
  return (
    <ConfigProvider theme={GOLD_THEME}>
      <div className="inbox">
        <button
          type="button"
          className="inbox__close"
          aria-label={t("inbox.close")}
          title={t("inbox.close")}
          onClick={close}
        >
          <CloseOutlined />
        </button>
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
    </ConfigProvider>
  );
};
