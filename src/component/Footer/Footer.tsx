import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import "./Footer.less";

// The legal pages, linked from every page of the app
const FOOTER_LINKS = [
  { to: "/info", label: "footer.about" },
  { to: "/service", label: "footer.terms" },
  { to: "/privacy", label: "footer.privacy" },
  { to: "/impressum", label: "footer.impressum" },
];

export const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="footer">
      <nav className="footer__links" aria-label={t("footer.legal")}>
        {FOOTER_LINKS.map(({ to, label }) => (
          <Link key={to} className="footer__link" to={to}>
            {t(label)}
          </Link>
        ))}
      </nav>
      <div className="footer__copyright">
        © {new Date().getFullYear()} kinkograph
      </div>
    </footer>
  );
};
