import React from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowLeftOutlined } from "@ant-design/icons";

import "./LegalPage.less";

export interface LegalSection {
  /** The anchor of the section, in the table of contents */
  id: string;
  title: string;
  content: React.ReactNode;
}

interface LegalPageProps {
  /** Small caps above the title */
  eyebrow: string;
  title: string;
  /** "Last updated", "Stand", ... with its date; none on the About page */
  meta?: React.ReactNode;
  /** The lead paragraph, under the title */
  lead?: React.ReactNode;
  sections: LegalSection[];
  /** Numbers the sections (1., 2., ...) and lists them in a contents box */
  numbered?: boolean;
  /** Title of the table of contents */
  contentsLabel?: string;
  lang?: string;
}

// The legal pages, linked from each other at the end of every page
const LEGAL_LINKS = [
  { to: "/info", label: "About" },
  { to: "/service", label: "Terms of Service" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/impressum", label: "Impressum" },
];

/**
 * The layout of the About and legal pages: a header with the wordmark, a
 * title and its date, a table of contents, then the sections, one after the
 * other, in a column narrow enough to be read.
 */
export const LegalPage: React.FC<LegalPageProps> = ({
  eyebrow,
  title,
  meta,
  lead,
  sections,
  numbered = true,
  contentsLabel = "Contents",
  lang,
}) => {
  return (
    <div className="legal" lang={lang}>
      <div className="legal__inner">
        <header className="legal__header">
          <Link className="legal__brand" to="/">
            kinkograph
          </Link>
          <p className="legal__eyebrow">{eyebrow}</p>
          <h1 className="legal__title">{title}</h1>
          {meta && <p className="legal__meta">{meta}</p>}
          <div className="legal__rule" aria-hidden="true" />
          {lead && <div className="legal__lead">{lead}</div>}
        </header>

        {numbered && sections.length > 2 && (
          <nav className="legal__toc" aria-label={contentsLabel}>
            <p className="legal__tocTitle">{contentsLabel}</p>
            <ol className="legal__tocList">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>
                    <span className="legal__tocNumber">{index + 1}.</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <article className="legal__article">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="legal__section"
              aria-labelledby={`${section.id}-title`}
            >
              <h2 className="legal__sectionTitle" id={`${section.id}-title`}>
                {numbered && (
                  <span className="legal__sectionNumber">{index + 1}.</span>
                )}
                {section.title}
              </h2>
              <div className="legal__body">{section.content}</div>
            </section>
          ))}
        </article>

        <footer className="legal__footer">
          <nav className="legal__related" aria-label="Legal">
            {LEGAL_LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive
                    ? "legal__relatedLink legal__relatedLink--active"
                    : "legal__relatedLink"
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <Link className="legal__back" to="/">
            <ArrowLeftOutlined />
            <span>Back to kinkograph</span>
          </Link>
        </footer>
      </div>
    </div>
  );
};

/** A highlighted note inside a section (age notice, right to object, ...) */
export const LegalNotice: React.FC<{
  title?: string;
  children: React.ReactNode;
}> = ({ title, children }) => (
  <aside className="legal__notice">
    {title && <p className="legal__noticeTitle">{title}</p>}
    {children}
  </aside>
);

/** A mailto link, styled as the links of the legal texts */
export const MailLink: React.FC<{ email: string }> = ({ email }) => (
  <a className="legal__link" href={`mailto:${email}`}>
    {email}
  </a>
);
