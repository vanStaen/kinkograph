import React from "react";
import { Link } from "react-router-dom";

import {
  LegalNotice,
  LegalPage,
  LegalSection,
  MailLink,
} from "../../component/LegalPage/LegalPage";
import { OPERATOR } from "../../component/LegalPage/operator";

const SECTIONS: LegalSection[] = [
  {
    id: "what",
    title: "What kinkograph is",
    content: (
      <>
        <p>
          kinkograph is a curated and organised collection of sex-positive,
          erotic, fetish and BDSM photography. It is a visual reference: a place
          to find ideas for light, poses, styling, locations and moods, and to
          gather them before a shoot.
        </p>
        <p>
          kinkograph is a private, non-commercial project. The pictures are
          contributed by its users and tagged, so the collection can be searched
          by theme, by look or by technique, and so that similar pictures can be
          found from one another. Whoever uploads a picture is responsible for
          it: see our{" "}
          <Link className="legal__link" to="/service#user-content">
            Terms of Service
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    id: "who",
    title: "Who it is for",
    content: (
      <>
        <p>
          kinkograph is made for photographers, models, stylists and creative
          couples who plan an erotic or fine-art shoot together and want a
          shared language for it. Instead of describing a picture in words,
          build a collection and share it with the people you will work with.
        </p>
        <ul>
          <li>
            <strong>Browse and search</strong> the gallery by tags.
          </li>
          <li>
            <strong>Keep favourites</strong> and organise them in collections.
          </li>
          <li>
            <strong>Share a collection</strong> with a link, to prepare a shoot
            with your model or photographer.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "principles",
    title: "Our principles",
    content: (
      <>
        <LegalNotice title="Adults only">
          <p>
            Because of the nature of the pictures, kinkograph is only for
            adults. You must be at least 18 years old, and of legal age in the
            country you are in, to access this website.
          </p>
        </LegalNotice>
        <ul>
          <li>
            <strong>Consent first.</strong> kinkograph celebrates erotic
            photography made between consenting adults. Content that depicts
            minors, non-consensual acts or anyone who did not agree to be shown
            has no place here and is removed as soon as we learn of it.
          </li>
          <li>
            <strong>Respect for creators.</strong> The pictures belong to their
            photographers and models. They are shown as a reference, to inspire
            new work, never to be copied, sold or passed off as one&apos;s own.
          </li>
          <li>
            <strong>Privacy by design.</strong> No advertising, no tracking, no
            analytics. We only keep what the service needs to work: see our{" "}
            <Link className="legal__link" to="/privacy">
              Privacy Policy
            </Link>
            .
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "rights",
    title: "Is one of your pictures here?",
    content: (
      <p>
        If you hold the rights to a picture shown on kinkograph, or appear in
        one, and do not want it to be here, write to{" "}
        <MailLink email={OPERATOR.email} /> with a link to the picture. We
        remove it promptly, no questions asked. See{" "}
        <Link className="legal__link" to="/service#takedown">
          Notices of illegal content and takedown
        </Link>{" "}
        in our Terms of Service.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <p>
        Questions, ideas or feedback: <MailLink email={OPERATOR.email} />.
      </p>
    ),
  },
];

export const Info = () => (
  <LegalPage
    eyebrow="About"
    title="A visual reference for erotic photography"
    lead={
      <p>
        Inspiration to plan a playful shoot between model and photographer, and
        to trigger your creativity.
      </p>
    }
    sections={SECTIONS}
    numbered={false}
  />
);
