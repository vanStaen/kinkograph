import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftOutlined } from "@ant-design/icons";

// Same layout as the other legal pages
import "../Service/Service.less";

// TODO: replace the placeholders in [brackets] with the real details of the
// operator before this goes live (§ 5 DDG requires a full name and a postal
// address that can receive mail, no P.O. box).
export const Impressum = () => {
  return (
    <div className="settings__container">
      <div className="settings__containerBackground"></div>
      <h1 className="settings__title">&nbsp;Impressum</h1>

      <div className="settings__paragraph">
        <span>
          <span className="settings__bold">Angaben gemäß § 5 DDG</span>
          <br />
          [Vorname Nachname]
          <br />
          [Straße Hausnummer]
          <br />
          [PLZ] Berlin
          <br />
          Deutschland
        </span>
      </div>

      <div className="settings__paragraph">
        <span>
          <span className="settings__bold">Kontakt</span>
          <br />
          E-Mail:{" "}
          <a className="link" href="mailto:info@kinkograph.com">
            info@kinkograph.com
          </a>
        </span>
      </div>

      <div className="settings__paragraph">
        <span>
          <span className="settings__bold">
            Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
          </span>
          <br />
          [Vorname Nachname], Anschrift wie oben
        </span>
      </div>

      <div className="settings__paragraph">
        <span>
          <span className="settings__bold">Haftung für Inhalte</span>
          &nbsp;- Die Inhalte dieser Seiten wurden mit größter Sorgfalt
          erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der
          Inhalte können wir jedoch keine Gewähr übernehmen. Als Diensteanbieter
          sind wir nicht verpflichtet, übermittelte oder gespeicherte fremde
          Informationen zu überwachen. Sollte ein Bild, an dem Sie die Rechte
          halten, hier zu finden sein, kontaktieren Sie uns bitte: wir entfernen
          es nach Kenntnis umgehend.
        </span>
      </div>

      <div className="settings__paragraph">
        <span>
          <span className="settings__bold">Haftung für Links</span>
          &nbsp;- Unser Angebot enthält Links zu externen Websites Dritter, auf
          deren Inhalte wir keinen Einfluss haben. Für die Inhalte der
          verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der
          Seiten verantwortlich.
        </span>
      </div>

      <Link className="settings__returnLink" to="/" aria-label="Back">
        <ArrowLeftOutlined />
      </Link>
    </div>
  );
};
