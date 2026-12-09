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
          (together, the &quot;Service&quot;). The Service is a private,
          non-commercial project, run free of charge and without any intention
          to make a profit by a private individual, {OPERATOR.name},{" "}
          {OPERATOR.city}, {OPERATOR.countryEn} (&quot;kinkograph&quot;,
          &quot;we&quot;, &quot;us&quot;), who can be reached at{" "}
          <MailLink email={OPERATOR.email} />.
        </p>
        <p>
          By accessing or using the Service, in particular by entering an
          invitation code, using guest access, creating an account or uploading
          content, you accept these Terms. If you do not agree with them, do not
          use the Service.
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
          material is illegal where you are. You are solely responsible for
          complying with the laws that apply to you. Do not allow minors to
          access the Service through your device, your access code or your
          account.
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
      <p>
        The Service contains artistic nude, erotic, fetish and BDSM photography,
        which may include sexually explicit images, uploaded by its users. You
        access this content voluntarily, at your own discretion and at your own
        risk. Content on the Service reflects the views of whoever uploaded it,
        not ours, and its presence on the Service does not mean that we endorse
        it.
      </p>
    ),
  },
  {
    id: "access",
    title: "Access and accounts",
    content: (
      <>
        <p>
          Access to the Service is by invitation code, by guest access where we
          offer it, or with a personal account. We decide at our sole discretion
          to whom we grant access, and may change or revoke invitation codes at
          any time. There is no entitlement to access, to an account or to the
          upload of content.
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
            not offensive and does not impersonate another person;
          </li>
          <li>
            inform us without delay at <MailLink email={OPERATOR.email} /> if
            you suspect that your account has been used without your permission.
          </li>
        </ul>
        <p>
          You are responsible for everything that is done with your account,
          including the content uploaded with it, unless you prove that you are
          not responsible for its misuse. Invitation codes are personal: do not
          publish them or pass them on to anyone you cannot be sure is an adult.
        </p>
        <p>
          You may stop using the Service and ask us to delete your account at
          any time, by writing to <MailLink email={OPERATOR.email} /> from the
          email address of your account.
        </p>
      </>
    ),
  },
  {
    id: "user-content",
    title: "Your content: your responsibility",
    content: (
      <>
        <LegalNotice title="You are responsible for what you upload">
          <p>
            Pictures, videos, texts, tags, collection names and any other
            material you upload, post or share on the Service (&quot;your
            content&quot;) are your content, not ours. You alone are
            responsible, under civil and criminal law, for your content, for
            having the right to upload it, and for every consequence of making
            it available on the Service.
          </p>
        </LegalNotice>
        <p>
          We do not create, request, review or approve content before it is
          published, and we do not make your content our own. We may organise,
          tag, resize or display it next to other content to run the Service,
          but this does not mean that we have checked it, that we know whether
          it is lawful, or that we take responsibility for it.
        </p>
        <p>
          Keep your own copies of your content: we do not guarantee that it is
          stored, and may remove it at any time (see the section on removal
          below).
        </p>
      </>
    ),
  },
  {
    id: "guarantees",
    title: "What you guarantee when you upload",
    content: (
      <>
        <p>
          Each time you upload content, you represent and guarantee to us that:
        </p>
        <ol>
          <li>
            <strong>Rights.</strong> You are the author of the content, or hold
            all the rights, licences and permissions needed to upload it to the
            Service and to grant us the licence below, including from the
            photographer and any other right holder.
          </li>
          <li>
            <strong>Age of everyone depicted.</strong> Every person depicted in
            the content was at least 18 years old when it was made, and you have
            verified this with an official identity document.
          </li>
          <li>
            <strong>Consent of everyone depicted.</strong> Every identifiable
            person depicted freely consented, in a form you can prove (such as a
            signed model release), both to being recorded and to the publication
            of the content on a website like this one, and has not withdrawn
            that consent.
          </li>
          <li>
            <strong>Records.</strong> You keep these proofs of age, identity and
            consent for as long as the content is on the Service and for three
            years after, and will hand them over to us without delay if we ask
            for them, in particular after a complaint.
          </li>
          <li>
            <strong>Legality.</strong> The content, and its upload, are lawful
            in Germany and in the country you are in, and do not infringe any
            right of a third party, including copyright, trademarks, personality
            rights, the right to one&apos;s own image and data protection
            rights.
          </li>
        </ol>
        <p>
          If any of these guarantees becomes untrue, you must remove the content
          concerned, or ask us to remove it, without delay.
        </p>
      </>
    ),
  },
  {
    id: "prohibited",
    title: "Prohibited content",
    content: (
      <>
        <p>You must never upload, post or share content that:</p>
        <ul>
          <li>
            depicts, or appears to depict, a person under 18, in any context, or
            sexualises minors in any way, including drawn, animated or generated
            images;
          </li>
          <li>
            was recorded or is published without the consent of a person
            depicted, including hidden-camera material, leaked private images
            and &quot;revenge porn&quot;;
          </li>
          <li>
            shows real, non-consensual sexual violence, or a person who is
            unconscious, drugged or otherwise unable to consent;
          </li>
          <li>
            is a deepfake or other manipulated or AI-generated image showing a
            real, identifiable person without their consent;
          </li>
          <li>
            shows bestiality, necrophilia or bodily excrement in a sexual
            context, or incites violence or hatred;
          </li>
          <li>
            reveals personal information of others, such as names, addresses or
            contact details of the people depicted;
          </li>
          <li>
            is spam, advertising, or contains malware or links to illegal
            content.
          </li>
        </ul>
        <p>
          We report content that depicts the sexual abuse of minors, and the
          data of whoever uploaded it, to the law enforcement authorities.
        </p>
      </>
    ),
  },
  {
    id: "licence",
    title: "The licence you grant us",
    content: (
      <>
        <p>
          You keep all the rights to your content. By uploading it, you grant us
          a free, non-exclusive, worldwide licence to store, reproduce, adapt
          (for example, resize it, make thumbnails, compute its fingerprint and
          tag it) and make it available to the users of the Service, for as long
          as it is on the Service and only to run the Service. The licence ends
          when the content is removed, except for copies in backups, which are
          kept only to restore the Service.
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
            download, copy, scrape, harvest or mirror content in bulk, by
            automated means (bots, crawlers, scripts) or otherwise;
          </li>
          <li>
            republish, distribute, sell or otherwise make available content of
            others from the Service, or use it to train machine-learning or AI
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
            rights.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "collections",
    title: "Collections and shared links",
    content: (
      <p>
        You can gather pictures into collections and share a collection with a
        link. Anyone who has that link can view the collection. You decide with
        whom you share it, and you alone are responsible for sharing it only
        with adults who are allowed to view such content. The names and
        descriptions of your collections are your content.
      </p>
    ),
  },
  {
    id: "role",
    title: "Our role: hosting only",
    content: (
      <>
        <p>
          For content uploaded by users, we only provide storage space on behalf
          of the user (a hosting service within the meaning of Art. 6 of the EU
          Digital Services Act). We have no general obligation to monitor the
          content stored on the Service, nor to actively look for facts or
          circumstances that indicate illegal activity (Art. 8 DSA), and we do
          not do so.
        </p>
        <p>
          We are not liable for content uploaded by users, as long as we have no
          actual knowledge of its illegality. As soon as we obtain such
          knowledge, in particular through a notice under the next section, we
          act expeditiously to remove it or disable access to it. Any voluntary
          check or removal of content on our part does not mean that we assume
          responsibility for content we have not removed.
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
          If you believe that content on the Service infringes your copyright or
          your personal rights, depicts you without your consent, or is
          otherwise illegal, send a notice to{" "}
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
          We confirm receipt of your notice, review it diligently and remove or
          disable access to the content concerned without delay where it is
          justified. A person depicted in a picture who does not want to appear
          on the Service only needs to tell us: we remove the picture. We inform
          the uploader of the removal and its reason, unless this would hinder
          an investigation or is otherwise not permitted.
        </p>
      </>
    ),
  },
  {
    id: "enforcement",
    title: "Removal, suspension and cooperation with authorities",
    content: (
      <>
        <p>
          We may, at our sole discretion and without notice, remove or disable
          access to any content, and suspend or close any account, in particular
          if we believe that it breaches these Terms or the law, that a
          guarantee given in these Terms is untrue, or that this is needed to
          protect the Service, its users or third parties. We may also close
          accounts with reasonable notice without giving a reason.
        </p>
        <p>
          Where the law requires or allows it, we disclose the data of the
          uploader of content (such as username, email address and the time of
          upload) to law enforcement authorities, courts, and to persons whose
          rights were infringed by that content (§ 21 TDDDG), so that they can
          pursue their claims directly against the uploader.
        </p>
      </>
    ),
  },
  {
    id: "indemnification",
    title: "Indemnification",
    content: (
      <>
        <p>
          If a third party (including a person depicted, a photographer or
          another right holder) or an authority asserts claims against us
          because of your content, or because you breached these Terms or the
          law, you indemnify us against all these claims. This includes the
          costs of our reasonable legal defence (lawyers&apos; and court fees at
          the statutory rates), as well as damages and settlement amounts we
          have to pay because of your content.
        </p>
        <p>
          You must support us in our defence, in particular by providing,
          without delay, the proofs of rights, age and consent described above.
          This obligation to indemnify does not apply if you prove that you are
          not responsible for the breach.
        </p>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual property",
    content: (
      <p>
        The content uploaded by users belongs to them or their licensors. Using
        the Service does not grant you any right to it beyond viewing it on the
        Service. The name kinkograph, the design of the website and its software
        are ours, and may not be reproduced without our prior written consent.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability of the Service",
    content: (
      <p>
        The Service is a private project, provided free of charge and as it is.
        There is no entitlement to its availability or to any particular
        feature. We may change, interrupt, restrict or discontinue the Service,
        or parts of it, at any time, and may delete content in doing so.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    content: (
      <>
        <p>
          Because the Service is provided privately and free of charge, we are
          only liable for intent and gross negligence (as for any gift or loan,
          see §§ 521 and 599 of the German Civil Code, BGB). We are not liable
          for slight negligence.
        </p>
        <p>
          This limitation does not apply to injury to life, body or health, to
          claims under the German Product Liability Act (Produkthaftungsgesetz),
          or where we fraudulently concealed a defect. It also applies to the
          personal liability of anyone helping us run the Service. We are not
          responsible for content uploaded by users (see &quot;Our role: hosting
          only&quot; above), nor for the content of external websites.
        </p>
      </>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    content: (
      <p>
        How we process personal data is explained in our{" "}
        <Link className="legal__link" to="/privacy">
          Privacy Policy
        </Link>
        . If your content shows other people, you are responsible for having a
        legal basis to publish their personal data.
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
        in the email. If you object, we may close your account from the date the
        changes take effect. The date at the top of this page shows when the
        Terms were last updated.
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
          <strong>Survival.</strong> Your guarantees about your content and your
          obligation to indemnify us remain in force after your account is
          closed or your content is removed.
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
        The rules for using kinkograph, a private, non-commercial project: who
        may use it, what you may upload, and what you are responsible for.
        Please read them carefully, in particular before you upload anything.
      </p>
    }
    sections={SECTIONS}
  />
);
