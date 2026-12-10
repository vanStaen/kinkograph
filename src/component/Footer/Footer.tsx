import React from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { authStore } from "../../store/authStore";
import { CONTACT_PATH, INBOX_PATH } from "../../pages/Inbox/contactApi";

import "./Footer.less";

// The legal pages, linked from every page of the app
const FOOTER_LINKS = [
  { to: "/info", label: "footer.about" },
  { to: "/service", label: "footer.terms" },
  { to: "/privacy", label: "footer.privacy" },
];

export const Footer = observer(() => {
  const { t } = useTranslation();
  // "Contact" opens the conversation with the team: in the inbox for a
  // member, on the contact page for visitors and guests (no account)
  const isMember = authStore.hasAccess && !authStore.isGuest;

  return (
    <footer className="footer">
      <nav className="footer__links" aria-label={t("footer.legal")}>
        {FOOTER_LINKS.map(({ to, label }) => (
          <Link key={to} className="footer__link" to={to}>
            {t(label)}
          </Link>
        ))}
        <Link
          className="footer__link"
          to={isMember ? INBOX_PATH : CONTACT_PATH}
        >
          {t("footer.contact")}
        </Link>
      </nav>
      <div className="footer__copyright">
        © {new Date().getFullYear()} kinkograph
      </div>
    </footer>
  );
});
