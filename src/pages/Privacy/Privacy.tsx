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
    id: "controller",
    title: "Controller",
    content: (
      <>
        <p>
          The controller responsible for the processing of personal data on
          kinkograph.com, a private and non-commercial project, within the
          meaning of the EU General Data Protection Regulation (GDPR), is:
        </p>
        <address>
          {OPERATOR.name}
          <br />
          {OPERATOR.city}
          <br />
          {OPERATOR.countryEn}
          <br />
          Email: <MailLink email={OPERATOR.email} />
        </address>
        <p>
          We are not required to appoint a data protection officer. For any
          question about your data, or to exercise your rights, write to the
          address above.
        </p>
      </>
    ),
  },
  {
    id: "summary",
    title: "At a glance",
    content: (
      <>
        <ul>
          <li>
            We only process the data needed to run kinkograph: no advertising,
            no analytics, no tracking, no profiling, no sale of data.
          </li>
          <li>
            We use a single, strictly necessary cookie, to keep you logged in.
            That is why there is no cookie banner.
          </li>
          <li>
            Pictures, favourites and collections are stored in the European
            Union; some service providers we rely on are based in the United
            States (see section 7).
          </li>
          <li>
            You can ask at any time for a copy of your data, or for its
            deletion.
          </li>
        </ul>
        <div className="legal__tableWrap">
          <table className="legal__table">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Purpose</th>
                <th scope="col">Legal basis</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Server logs</td>
                <td>Delivering the website, security</td>
                <td>Art. 6(1)(f) GDPR</td>
              </tr>
              <tr>
                <td>Session cookie</td>
                <td>Access and login</td>
                <td>§ 25(2) TDDDG, Art. 6(1)(b) GDPR</td>
              </tr>
              <tr>
                <td>Account data</td>
                <td>Providing your account</td>
                <td>Art. 6(1)(b) GDPR</td>
              </tr>
              <tr>
                <td>Favourites, collections</td>
                <td>Features you choose to use</td>
                <td>Art. 6(1)(b), Art. 9(2)(a) GDPR</td>
              </tr>
              <tr>
                <td>Uploads</td>
                <td>Publishing your content, handling complaints</td>
                <td>Art. 6(1)(b), (c) and (f) GDPR</td>
              </tr>
              <tr>
                <td>Emails</td>
                <td>Verification, password recovery, notices</td>
                <td>Art. 6(1)(b) and (f) GDPR</td>
              </tr>
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: "visit",
    title: "Visiting the website",
    content: (
      <>
        <p>
          When you open kinkograph.com, your browser automatically sends
          information to our server, which our hosting provider records in log
          files:
        </p>
        <ul>
          <li>your IP address;</li>
          <li>the date and time of the request;</li>
          <li>
            the page or file requested, and the HTTP status of the answer;
          </li>
          <li>the amount of data transferred;</li>
          <li>
            your browser and operating system (user agent), and the referring
            page.
          </li>
        </ul>
        <p>
          This data is needed to deliver the website to you, to keep it stable
          and secure, and to detect and fend off attacks. The legal basis is our
          legitimate interest in a secure and working website (Art. 6(1)(f)
          GDPR). Logs are only kept for as long as needed for these purposes,
          and are not combined with other data or used to identify you.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Access, account and use of the Service",
    content: (
      <>
        <h3>Invitation codes and guest access</h3>
        <p>
          When you enter an invitation code or use guest access, we store in
          your session cookie that you have access. We do not ask for any
          personal data for this.
        </p>
        <h3>Your account</h3>
        <p>When you create an account, we process:</p>
        <ul>
          <li>your username and email address;</li>
          <li>
            your password, which we never store in clear text, only as a salted
            hash (bcrypt);
          </li>
          <li>
            the information you choose to add to your profile, and your settings
            (such as language, theme and email preferences);
          </li>
          <li>
            technical information about your account: whether your email address
            is verified, when you last logged in, and the date of the creation
            and last change of the account.
          </li>
        </ul>
        <p>
          We process this data to create and run your account, to let you log
          in, and to secure it (Art. 6(1)(b) GDPR). Providing it is voluntary,
          but without a username, an email address and a password we cannot
          create an account for you.
        </p>
        <h3>Favourites and collections</h3>
        <p>
          When you mark pictures as favourites or gather them into collections,
          we store them with your account, so you can find them again and share
          them. A collection you share can be viewed by anyone who has its link.
        </p>
        <LegalNotice title="Special categories of data">
          <p>
            The pictures you save may allow conclusions about your sex life or
            sexual orientation, which are special categories of personal data
            (Art. 9 GDPR). We store them only because, and as long as, you
            actively save them. By doing so, you explicitly consent to this
            processing (Art. 9(2)(a) GDPR). You can withdraw your consent at any
            time, with effect for the future, by removing your favourites and
            collections or by asking us to delete your account. We never analyse
            this data, never use it for profiling, and never share it with
            anyone.
          </p>
        </LegalNotice>
        <h3>Content you upload</h3>
        <p>
          When you upload content, we store the files, the information you add
          to them (such as tags and descriptions), your account as their
          uploader and the time of upload. Image files can contain metadata
          (EXIF), such as the camera, the date or the location where a picture
          was taken: remove what you do not want to share before you upload. The
          legal basis is the performance of our agreement with you (Art. 6(1)(b)
          GDPR).
        </p>
        <p>
          If your content shows other people, you are responsible, as the person
          who decided to publish it, for having a legal basis for doing so, in
          particular their consent. We keep the link between content and its
          uploader to be able to handle complaints and to answer requests from
          authorities and right holders (Art. 6(1)(c) and (f) GDPR).
        </p>
        <h3>Administration</h3>
        <p>
          The administrators of kinkograph can see the accounts (username, email
          address, last login) to manage access, answer requests and prevent
          misuse (Art. 6(1)(b) and (f) GDPR). They see this data only as far as
          needed for these tasks.
        </p>
      </>
    ),
  },
  {
    id: "emails",
    title: "Emails",
    content: (
      <>
        <p>We send you emails when this is needed for the Service:</p>
        <ul>
          <li>to verify your email address after you sign up;</li>
          <li>to let you choose a new password, when you ask for one;</li>
          <li>
            to inform you of important matters about the Service or your
            account, such as changes to our Terms.
          </li>
        </ul>
        <p>
          The legal basis is the performance of our agreement with you (Art.
          6(1)(b) GDPR) and our legitimate interest in informing our users (Art.
          6(1)(f) GDPR). We do not send newsletters or advertising.
        </p>
        <p>
          When you write to us, we process your email address and the content of
          your message to answer you (Art. 6(1)(b) or (f) GDPR). We delete the
          correspondence once your request is settled, unless we must keep it by
          law.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and local storage",
    content: (
      <>
        <p>
          We use exactly one cookie, named <code>session</code>. It keeps you
          logged in, or remembers that you entered a valid invitation code. It
          is strictly necessary to provide the Service you asked for, so it does
          not require your consent (§ 25(2) no. 2 TDDDG). It is protected
          against access by scripts (HttpOnly), is only sent to kinkograph.com,
          and is encrypted in transit. It is deleted when you close your
          browser, or after 30 days if you chose &quot;Remember me&quot; when
          logging in.
        </p>
        <p>
          Your browser also stores, on your device only, your choice of light or
          dark theme, and the files of the website so it loads faster and can be
          installed as an app. This data never leaves your device. You can
          delete it at any time in the settings of your browser.
        </p>
        <p>
          We do not use any tracking, analytics, advertising or social media
          cookies, nor any third-party cookies.
        </p>
      </>
    ),
  },
  {
    id: "recipients",
    title: "Service providers and international transfers",
    content: (
      <>
        <p>
          We rely on the following service providers, who process data on our
          behalf and are bound by data processing agreements (Art. 28 GDPR):
        </p>
        <ul>
          <li>
            <strong>Hosting and database:</strong> Heroku, a service of
            Salesforce, Inc., 415 Mission Street, San Francisco, CA 94105, USA.
          </li>
          <li>
            <strong>Storage of the pictures and of backups:</strong> Amazon Web
            Services EMEA SARL, 38 Avenue John F. Kennedy, L-1855 Luxembourg,
            with data centres in Frankfurt am Main, Germany.
          </li>
          <li>
            <strong>Sending of emails:</strong> Twilio SendGrid, a service of
            Twilio Inc., 101 Spear Street, San Francisco, CA 94105, USA.
          </li>
        </ul>
        <p>
          Some of these providers are based in the United States, or may access
          data from there. Transfers to the United States are based on the
          adequacy decision of the European Commission for the EU-U.S. Data
          Privacy Framework (Art. 45 GDPR) where the provider is certified under
          it, and otherwise on the Standard Contractual Clauses of the European
          Commission (Art. 46(2)(c) GDPR).
        </p>
        <p>
          We do not sell your data, and do not share it with anyone else, except
          where the law requires or allows it: in particular, we disclose the
          data of the uploader of illegal content to law enforcement authorities
          and courts, and to persons whose rights the content infringes so that
          they can pursue their claims (§ 21 TDDDG, Art. 6(1)(c) and (f) GDPR).
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep your data",
    content: (
      <>
        <p>
          We keep your account data for as long as your account exists. When you
          ask us to delete your account, we delete it, with your favourites and
          collections, without undue delay. Content you uploaded may be kept,
          without your account, where this is needed to handle a complaint or a
          request from the authorities that concerns it. Accounts that we
          archive (for example, after a breach of our Terms) are deleted after a
          period of at most one year.
        </p>
        <p>
          For disaster recovery, we keep backup copies of our database, stored
          with restricted access in the European Union. Data deleted from the
          Service may remain in these backups until they are deleted, and is
          only used if the Service must be restored.
        </p>
        <p>
          Where the law requires us to keep data for longer, we restrict its
          processing to that purpose and delete it once the obligation ends.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    content: (
      <>
        <p>Under the GDPR, you have the right:</p>
        <ul>
          <li>
            to <strong>access</strong> the personal data we hold about you, and
            to get a copy of it (Art. 15);
          </li>
          <li>
            to have inaccurate data <strong>rectified</strong> (Art. 16);
          </li>
          <li>
            to have your data <strong>erased</strong> (Art. 17);
          </li>
          <li>
            to have the processing of your data <strong>restricted</strong>{" "}
            (Art. 18);
          </li>
          <li>
            to receive your data in a structured, machine-readable format, and
            to have it transmitted to another controller (
            <strong>data portability</strong>, Art. 20);
          </li>
          <li>
            to <strong>withdraw your consent</strong> at any time, with effect
            for the future (Art. 7(3));
          </li>
          <li>
            to <strong>lodge a complaint</strong> with a supervisory authority
            (Art. 77), in particular in the EU country where you live or work.
            The authority competent for us is the Berliner Beauftragte für
            Datenschutz und Informationsfreiheit, Alt-Moabit 59–61, 10555
            Berlin, Germany.
          </li>
        </ul>
        <LegalNotice title="Right to object (Art. 21 GDPR)">
          <p>
            Where we process your data on the basis of our legitimate interests
            (Art. 6(1)(f) GDPR), you have the right to object to this processing
            at any time, on grounds relating to your particular situation. We
            then stop processing your data, unless we can demonstrate compelling
            legitimate grounds that override your interests, rights and
            freedoms, or the processing serves the establishment, exercise or
            defence of legal claims.
          </p>
        </LegalNotice>
        <p>
          To exercise any of these rights, write to{" "}
          <MailLink email={OPERATOR.email} />, from the email address of your
          account if you have one, so we can make sure the request comes from
          you. We answer within one month.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <p>
        We protect your data with technical and organisational measures suited
        to the risk: all connections to kinkograph.com are encrypted (HTTPS),
        passwords are stored as salted hashes only, the session cookie cannot be
        read by scripts, and access to the database and storage is restricted to
        the administrators who need it. No transmission over the internet is
        entirely secure, but we review these measures as technology evolves.
      </p>
    ),
  },
  {
    id: "minors",
    title: "Minors",
    content: (
      <p>
        kinkograph is only for adults. We do not knowingly process the data of
        anyone under 18. If we learn that an account belongs to a minor, we
        delete it immediately.
      </p>
    ),
  },
  {
    id: "automated",
    title: "Automated decisions",
    content: (
      <p>
        We do not use automated decision-making, including profiling, within the
        meaning of Art. 22 GDPR.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <p>
        We update this Privacy Policy when our Service or the law changes. The
        date at the top of this page shows when it was last updated. We inform
        registered users of material changes by email. This policy completes our{" "}
        <Link className="legal__link" to="/service">
          Terms of Service
        </Link>
        .
      </p>
    ),
  },
];

export const Privacy = () => (
  <LegalPage
    eyebrow="Legal"
    title="Privacy Policy"
    meta={`Last updated ${LEGAL_LAST_UPDATED}`}
    lead={
      <p>
        Your privacy matters to us, all the more given what kinkograph is about.
        This policy explains which personal data we process, why, on which legal
        basis, and what your rights are.
      </p>
    }
    sections={SECTIONS}
  />
);
