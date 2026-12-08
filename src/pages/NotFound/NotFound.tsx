import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import "./NotFound.less";

interface NotFoundProps {
  /** Replaces the default "page not found" text */
  message?: string;
}

/** An empty picture frame, hanging from a nail: the 404 hangs under it */
const EmptyFrame: React.FC = () => (
  <svg
    className="notFound__illustration"
    viewBox="0 0 200 120"
    aria-hidden="true"
    focusable="false"
  >
    <g className="notFound__frame">
      {/* The string, from the nail to the top corners of the frame */}
      <path className="notFound__string" d="M64 44 L100 12 L136 44" />
      <rect className="notFound__border" x="52" y="42" width="96" height="72" />
      {/* Where the picture should be: only its outline is left */}
      <rect
        className="notFound__placeholder"
        x="62"
        y="52"
        width="76"
        height="52"
      />
      <circle className="notFound__sun" cx="82" cy="67" r="5" />
      <path
        className="notFound__hills"
        d="M66 98 L88 78 L100 89 L114 74 L134 98"
      />
    </g>
    <circle className="notFound__nail" cx="100" cy="12" r="3.5" />
  </svg>
);

export const NotFound: React.FC<NotFoundProps> = ({ message }) => {
  const { t } = useTranslation();

  return (
    <div className="notFound" data-testid="not-found">
      <Link className="notFound__brand" to="/">
        kinkograph
      </Link>
      <div className="notFound__sign">
        <EmptyFrame />
        <h1 className="notFound__code">404</h1>
        <p className="notFound__text">{message ?? t("notFound.text")}</p>
      </div>
    </div>
  );
};
