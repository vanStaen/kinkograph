import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import "./NotFound.less";

interface NotFoundProps {
  /** Replaces the default "page not found" text */
  message?: string;
}

/**
 * The corners of a camera viewfinder, framing the 404: an empty frame, with
 * nothing in focus. Drawn in gold; the corners close in and back, slowly,
 * like a lens hunting for focus.
 */
const Viewfinder: React.FC = () => (
  <svg
    className="notFound__viewfinder"
    viewBox="0 0 300 160"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
  >
    <g className="notFound__corners">
      <path d="M1 25 V1 H25" />
      <path d="M275 1 H299 V25" />
      <path d="M299 135 V159 H275" />
      <path d="M25 159 H1 V135" />
    </g>
  </svg>
);

export const NotFound: React.FC<NotFoundProps> = ({ message }) => {
  const { t } = useTranslation();

  return (
    <div className="notFound" data-testid="not-found">
      <Link className="notFound__brand" to="/">
        kinkograph
      </Link>
      <div className="notFound__frame">
        <Viewfinder />
        <h1 className="notFound__code">404</h1>
      </div>
      <div className="notFound__rule" aria-hidden="true" />
      <p className="notFound__title">{t("notFound.title")}</p>
      <p className="notFound__text">{message ?? t("notFound.text")}</p>
    </div>
  );
};
