import React from "react";
import { Link } from "react-router-dom";

import {
  LegalPage,
  LegalSection,
  MailLink,
} from "../../component/LegalPage/LegalPage";
import { OPERATOR } from "../../component/LegalPage/operator";

// The details of the operator are in component/LegalPage/operator.ts
const SECTIONS: LegalSection[] = [
  {
    id: "anbieter",
    title: "Angaben gemäß § 5 DDG",
    content: (
      <address>
        {OPERATOR.name}
        <br />
        {OPERATOR.street}
        <br />
        {OPERATOR.city}
        <br />
        {OPERATOR.country}
      </address>
    ),
  },
  {
    id: "kontakt",
    title: "Kontakt",
    content: (
      <p>
        E-Mail: <MailLink email={OPERATOR.email} />
      </p>
    ),
  },
  {
    id: "verantwortlich",
    title: "Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV",
    content: (
      <p>
        {OPERATOR.name}
        <br />
        Anschrift wie oben
      </p>
    ),
  },
  {
    id: "jugendschutz",
    title: "Jugendschutz",
    content: (
      <p>
        Dieses Angebot richtet sich ausschließlich an Erwachsene. Es enthält
        erotische Fotografie, die für Personen unter 18 Jahren nicht geeignet
        ist. Der Zugang zur Galerie ist nur mit einem Einladungscode, einem
        Gastzugang oder einem Benutzerkonto möglich. Hinweise auf
        jugendgefährdende oder rechtswidrige Inhalte richten Sie bitte an{" "}
        <MailLink email={OPERATOR.email} />.
      </p>
    ),
  },
  {
    id: "streitbeilegung",
    title: "Verbraucherstreitbeilegung",
    content: (
      <p>
        Wir sind nicht bereit und nicht verpflichtet, an
        Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle
        teilzunehmen (§ 36 VSBG).
      </p>
    ),
  },
  {
    id: "haftung-inhalte",
    title: "Haftung für Inhalte",
    content: (
      <p>
        Die Inhalte dieser Website wurden mit größter Sorgfalt erstellt. Für die
        Richtigkeit, Vollständigkeit und Aktualität der Inhalte übernehmen wir
        jedoch keine Gewähr. Als Diensteanbieter sind wir nach § 7 Abs. 1 DDG
        für eigene Inhalte nach den allgemeinen Gesetzen verantwortlich. Nach
        den §§ 8 bis 10 DDG sind wir jedoch nicht verpflichtet, übermittelte
        oder gespeicherte fremde Informationen zu überwachen oder nach Umständen
        zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.
        Verpflichtungen zur Entfernung oder Sperrung der Nutzung von
        Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt.
        Sobald wir von einer konkreten Rechtsverletzung Kenntnis erlangen,
        entfernen wir die betreffenden Inhalte umgehend.
      </p>
    ),
  },
  {
    id: "haftung-links",
    title: "Haftung für Links",
    content: (
      <p>
        Unser Angebot kann Links zu externen Websites Dritter enthalten, auf
        deren Inhalte wir keinen Einfluss haben. Für diese fremden Inhalte
        können wir daher keine Gewähr übernehmen; verantwortlich ist stets der
        jeweilige Anbieter oder Betreiber der verlinkten Seiten. Zum Zeitpunkt
        der Verlinkung waren keine Rechtsverstöße erkennbar. Werden uns
        Rechtsverletzungen bekannt, entfernen wir derartige Links umgehend.
      </p>
    ),
  },
  {
    id: "urheberrecht",
    title: "Urheberrecht und Bildrechte",
    content: (
      <>
        <p>
          Die auf dieser Website gezeigten Fotografien sind Werke ihrer
          jeweiligen Urheberinnen und Urheber und unterliegen dem deutschen
          Urheberrecht sowie den Persönlichkeitsrechten der abgebildeten
          Personen. Sie werden ausschließlich als visuelle Referenz gezeigt.
          Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung
          außerhalb der Grenzen des Urheberrechts bedürfen der Zustimmung der
          jeweiligen Rechteinhaber.
        </p>
        <p>
          Sollte ein Bild, an dem Sie die Rechte halten oder auf dem Sie
          abgebildet sind, hier zu finden sein, kontaktieren Sie uns bitte unter{" "}
          <MailLink email={OPERATOR.email} />: Wir entfernen es nach Kenntnis
          umgehend. Weitere Informationen finden Sie in unseren{" "}
          <Link className="legal__link" to="/service#takedown">
            Nutzungsbedingungen
          </Link>{" "}
          und unserer{" "}
          <Link className="legal__link" to="/privacy">
            Datenschutzerklärung
          </Link>
          .
        </p>
      </>
    ),
  },
];

export const Impressum = () => (
  <LegalPage
    lang="de"
    eyebrow="Legal notice"
    title="Impressum"
    lead={
      <p>
        Anbieterkennzeichnung nach deutschem Recht. <br />
        <span lang="en">Legal notice as required by German law.</span>
      </p>
    }
    sections={SECTIONS}
    numbered={false}
  />
);
