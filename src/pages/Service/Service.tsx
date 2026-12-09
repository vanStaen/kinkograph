import React from "react";
import { Link } from "react-router-dom";

import {
  LegalNotice,
  LegalPage,
  LegalSection,
  MailLink,
} from "../../component/LegalPage/LegalPage";
import {
  LEGAL_LAST_UPDATED,
  OPERATOR,
} from "../../component/LegalPage/operator";

const SECTIONS: LegalSection[] = [
  {
    id: "scope",
    title: "Scope and operator",
    content: (
      <>
        <p>
          These Terms of Service (the &quot;Terms&quot;) govern your access to
          and use of the website kinkograph.com and every service offered on it
          (together, the &quot;Service&quot;). The Service is operated by{" "}
          {OPERATOR.name}, {OPERATOR.street}, {OPERATOR.city},{" "}
          {OPERATOR.countryEn} (&quot;kinkograph&quot;, &quot;we&quot;,
          &quot;us&quot;). Full details are in the{" "}
          <Link className="legal__link" to="/impressum">
            Impressum
          </Link>
          .
        </p>
        <p>
          By accessing or using the Service, in particular by entering an
          invitation code, using guest access or creating an account, you accept
          these Terms. If you do not agree with them, do not use the Service.
          Terms of users that differ from these Terms do not apply, unless we
          expressly agree to them in writing.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Age and eligibility",
    content: (
      <>
        <LegalNotice title="18+ only">
          <p>
            The Service is only for adults. By using it, you confirm that you
            are at least 18 years old and have reached the age of majority in
            the jurisdiction where you live and from which you access the
            Service.
          </p>
        </LegalNotice>
        <p>
          You may not use the Service if viewing sexually explicit or erotic
          material is illegal where you are, or if you find such material
          offensive. You are responsible for complying with the laws that apply
          to you. Do not allow minors to access the Service through your device,
          your access code or your account.
        </p>
        <p>
          If we have reason to believe that a user is under 18, we suspend their
          access immediately and delete their account.
        </p>
      </>
    ),
  },
  {
    id: "adult-content",
    title: "Nature of the content",
    content: (
      <>
        <p>
          The Service shows artistic nude, erotic, fetish and BDSM photography,
          which may include sexually explicit images. The pictures are shown as
          a visual reference, to inspire and plan photo shoots between
          consenting adults. They do not encourage any practice, and depict
          staged scenes between adults.
        </p>
        <p>
          You access this content voluntarily and at your own discretion. All
          persons depicted were, to our knowledge, at least 18 years old at the
          time the pictures were made. Content that depicts minors, or sexual
          acts without consent, is strictly prohibited and is reported to the
          competent authorities when the law requires it.
        </p>
      </>
    ),
  },
  {
    id: "access",
    title: "Access and accounts",
    content: (
      <>
        <p>
          Access to the gallery is by invitation code, by guest access where we
          offer it, or with a personal account. We decide at our sole discretion
          to whom we grant access, and may change or revoke invitation codes at
          any time. There is no entitlement to access or to an account.
        </p>
        <p>When you create an account, you agree to:</p>
        <ul>
          <li>
            provide accurate information, in particular a valid email address
            you control, and keep it up to date;
          </li>
          <li>
            keep your password confidential, not share your account and not use
            the account of anyone else;
          </li>
          <li>
            choose a username that does not infringe the rights of others, is
            not offensive and does not impersonate another person or kinkograph;
          </li>
          <li>
            inform us without delay at <MailLink email={OPERATOR.email} /> if
            you suspect that your account has been used without your permission.
          </li>
        </ul>
        <p>
          Invitation codes are personal. Do not publish them or pass them on to
          anyone you cannot be sure is an adult.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <>
        <p>
          You may use the Service only for lawful purposes, for your personal,
          non-commercial reference. In particular, you must not:
        </p>
        <ul>
          <li>
            download, copy, scrape, harvest or mirror pictures or other content
            in bulk, by automated means (bots, crawlers, scripts) or otherwise;
          </li>
          <li>
            republish, distribute, sell, license or otherwise make available any
            picture from the Service, or use it to train machine-learning or AI
            models;
          </li>
          <li>
            circumvent, disable or interfere with the access restrictions or
            security features of the Service, or try to access data, accounts or
            areas you are not authorised to access;
          </li>
          <li>
            overload, disrupt or impair the Service or the servers and networks
            it runs on;
          </li>
          <li>
            use the Service to harass, expose, stalk or identify any person
            depicted in it, or to violate anyone&apos;s privacy or personal
            rights;
          </li>
          <li>
            use names, descriptions or collections that are unlawful,
            defamatory, hateful, or that refer to minors in a sexual context.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "collections",
    title: "Collections and shared links",
    content: (
      <>
        <p>
          You can gather pictures into collections and share a collection with a
          link. Anyone who has that link can view the collection. You decide
          with whom you share it, and you are responsible for sharing it only
          with adults who are allowed to view such content.
        </p>
        <p>
          The names and descriptions you give to your collections are your
          content. You grant us the non-exclusive, free right to store and
          display them as needed to provide the Service. We may remove names or
          descriptions that breach these Terms.
        </p>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual property",
    content: (
      <>
        <p>
          The pictures shown on the Service are the works of their respective
          photographers and are protected by copyright and, where applicable, by
          the personal rights of the people depicted. Using the Service does not
          grant you any right to them, beyond viewing them on the Service for
          your personal reference.
        </p>
        <p>
          The name kinkograph, the design of the website, its software, its
          selection, arrangement and tagging of the pictures (as a database
          within the meaning of §§ 87a et seq. of the German Copyright Act,
          UrhG) are protected and belong to us. You may not reproduce or reuse
          them, in whole or in substantial part, without our prior written
          consent.
        </p>
      </>
    ),
  },
  {
    id: "takedown",
    title: "Notices of illegal content and takedown",
    content: (
      <>
        <p>
          We take the rights of creators and of the people depicted seriously.
          If you believe that content on the Service infringes your copyright or
          your personal rights, or is otherwise illegal, send a notice to{" "}
          <MailLink email={OPERATOR.email} /> (in line with Art. 16 of the EU
          Digital Services Act). To let us act quickly, please include:
        </p>
        <ul>
          <li>the exact link (URL) of each picture or collection concerned;</li>
          <li>
            an explanation of why you consider the content illegal or
            infringing, and, if you are a rights holder, of the right concerned;
          </li>
          <li>
            your name and email address (except for notices about child sexual
            abuse material, which may be sent anonymously);
          </li>
          <li>
            a statement that you believe in good faith that the information in
            your notice is accurate and complete.
          </li>
        </ul>
        <p>
          We confirm receipt of your notice, review it diligently and
          objectively, and remove or disable access to the content concerned
          without delay where it is justified. We inform you of our decision. A
          person depicted in a picture who does not want to appear on the
          Service only needs to tell us: we remove the picture.
        </p>
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability of the Service",
    content: (
      <>
        <p>
          The Service is provided free of charge. We strive to keep it available
          and working, but cannot guarantee uninterrupted availability: it may
          be unavailable during maintenance, updates or for reasons beyond our
          control.
        </p>
        <p>
          We may change, extend, restrict or discontinue the Service, or parts
          of it, at any time. If we discontinue the Service as a whole, we will
          inform registered users by email in reasonable time beforehand where
          possible.
        </p>
      </>
    ),
  },
  {
    id: "termination",
    title: "Suspension and termination",
    content: (
      <>
        <p>
          You may stop using the Service and ask us to delete your account at
          any time, by writing to <MailLink email={OPERATOR.email} /> from the
          email address of your account.
        </p>
        <p>
          We may terminate your account with reasonable notice. We may suspend
          or terminate access immediately, without notice, if there is good
          cause, in particular if you breach these Terms, if you are or appear
          to be under 18, or if this is necessary to protect the Service, other
          users or third parties. When deciding, we take into account the
          legitimate interests of everyone concerned.
        </p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    content: (
      <>
        <p>
          Since the Service is free of charge, we are liable without limitation
          only for intent and gross negligence. In all cases, we are liable
          without limitation for injury to life, body or health, under the
          German Product Liability Act (Produkthaftungsgesetz) and where we
          fraudulently concealed a defect or gave a guarantee.
        </p>
        <p>
          In cases of slight negligence, we are liable only for the breach of an
          essential contractual obligation (an obligation whose fulfilment makes
          the proper performance of the contract possible in the first place,
          and on whose fulfilment you may regularly rely), and only up to the
          damage that is typical and foreseeable for this kind of contract.
        </p>
        <p>
          Any further liability is excluded. These limitations also apply to the
          personal liability of our representatives and assistants. We are not
          responsible for the content of external websites linked from the
          Service.
        </p>
      </>
    ),
  },
  {
    id: "indemnification",
    title: "Indemnification",
    content: (
      <p>
        If a third party asserts claims against us because you culpably breached
        these Terms or the law when using the Service, you indemnify us against
        these claims, including the reasonable costs of our legal defence. You
        remain free to prove that the damage was lower or did not occur.
      </p>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    content: (
      <p>
        How we process your personal data is explained in our{" "}
        <Link className="legal__link" to="/privacy">
          Privacy Policy
        </Link>
        . It is not part of these Terms: it informs you, as the law requires.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    content: (
      <p>
        We may update these Terms to reflect changes to the Service or to the
        law. We inform registered users of material changes by email at least
        four weeks before they take effect. If you do not object within that
        period, the updated Terms apply from then on; we point this out to you
        in the email. If you object, we may terminate your account with effect
        from the date the changes take effect. The date at the top of this page
        shows when the Terms were last updated.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and jurisdiction",
    content: (
      <>
        <p>
          These Terms are governed by the laws of the Federal Republic of
          Germany, excluding the UN Convention on Contracts for the
          International Sale of Goods (CISG). If you are a consumer, this choice
          of law does not deprive you of the protection of the mandatory
          provisions of the law of the country where you habitually reside.
        </p>
        <p>
          If you are a merchant, a legal entity under public law or have no
          general place of jurisdiction in Germany, the exclusive place of
          jurisdiction for all disputes arising from these Terms is Berlin,
          Germany.
        </p>
      </>
    ),
  },
  {
    id: "disputes",
    title: "Consumer dispute resolution",
    content: (
      <p>
        We are neither obliged nor willing to take part in dispute resolution
        proceedings before a consumer arbitration board (§ 36 of the German
        Consumer Dispute Resolution Act, VSBG). If you have a complaint, please
        write to us: we will do our best to find a solution with you.
      </p>
    ),
  },
  {
    id: "final",
    title: "Final provisions",
    content: (
      <ul>
        <li>
          <strong>Severability.</strong> If any provision of these Terms is or
          becomes invalid, the validity of the remaining provisions is not
          affected. The statutory provisions apply in place of the invalid one.
        </li>
        <li>
          <strong>Entire agreement.</strong> These Terms are the entire
          agreement between you and us regarding the Service.
        </li>
        <li>
          <strong>No waiver.</strong> If we do not enforce a right or provision
          of these Terms, this does not waive that right or provision.
        </li>
        <li>
          <strong>Language.</strong> These Terms are written in English. Where a
          translation exists, the English version prevails.
        </li>
      </ul>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <p>
        For any question about these Terms, write to{" "}
        <MailLink email={OPERATOR.email} />.
      </p>
    ),
  },
];

export const Service = () => (
  <LegalPage
    eyebrow="Legal"
    title="Terms of Service"
    meta={`Last updated ${LEGAL_LAST_UPDATED}`}
    lead={
      <p>
        The rules for using kinkograph: who may use it, what you may do with it,
        and what you and we are responsible for. Please read them carefully.
      </p>
    }
    sections={SECTIONS}
  />
);
