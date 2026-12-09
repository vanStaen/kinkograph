import React, { useEffect, useState } from "react";
import { Tooltip } from "antd";
import { CloseOutlined } from "@ant-design/icons";

import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { postSimilarFingerprint } from "../../../../store/calls/postSimilarFingerprint";
import type { QueuePicture } from "./ModerationQueue";

/**
 * Pictures are listed from this similarity (in % of identical fingerprint
 * bits) up. A re-encoded or resized copy stays at 98-100 %, but a slight
 * crop (a screenshot) drops it to 84-90 %; unrelated pictures stay under it.
 */
export const SIMILARITY_THRESHOLD = 83;
/** From this similarity, the pictures are shown as identical */
export const IDENTICAL_FROM = 97;
const MAX_SHOWN = 4;

export interface SimilarPicture extends QueuePicture {
  /** 0-100, sent by the server */
  similarity?: number;
}

export type SimilarState =
  | { status: "pending" }
  | { status: "noFingerprint" }
  | { status: "done"; pictures: SimilarPicture[] };

export const isIdentical = (picture: SimilarPicture) =>
  (picture.similarity ?? 0) >= IDENTICAL_FROM;

/** Looks for the pictures similar to `picture`, once `enabled` */
export const useSimilarPictures = (
  picture: QueuePicture,
  enabled: boolean,
): SimilarState => {
  const [state, setState] = useState<SimilarState>(
    picture.fingerprint ? { status: "pending" } : { status: "noFingerprint" },
  );

  useEffect(() => {
    if (!enabled || !picture.fingerprint) {
      return undefined;
    }
    let cancelled = false;
    postSimilarFingerprint(
      picture.id,
      SIMILARITY_THRESHOLD,
      picture.fingerprint,
    )
      .then((pictures: SimilarPicture[] | null) => {
        if (!cancelled) {
          const list = Array.isArray(pictures) ? [...pictures] : [];
          list.sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
          setState({ status: "done", pictures: list });
        }
      })
      .catch((err) => {
        console.error("Failed to load similar pictures:", err);
        if (!cancelled) {
          setState({ status: "done", pictures: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, picture.id, picture.fingerprint]);

  return state;
};

/** On the thumbnail: tells at a glance that the picture exists already */
export const SimilarBadge = ({ state }: { state: SimilarState }) => {
  if (state.status !== "done" || state.pictures.length === 0) {
    return null;
  }
  const identical = state.pictures.filter(isIdentical).length;
  const label =
    identical > 0
      ? `Identical${identical > 1 ? ` ×${identical}` : ""}`
      : `Similar ×${state.pictures.length}`;
  return (
    <span
      className={`similarBadge${identical > 0 ? " similarBadge--identical" : ""}`}
    >
      {label}
    </span>
  );
};

interface SimilarPicturesProps {
  pictureId: number;
  state: SimilarState;
  onOpen: (picture: QueuePicture) => void;
}

/** The similar pictures, in the card. Shows nothing when there is none */
export const SimilarPictures = ({
  pictureId,
  state,
  onOpen,
}: SimilarPicturesProps) => {
  if (state.status === "noFingerprint") {
    return (
      <div className="similarPictures__title">
        No fingerprint: cannot look for similar pictures
      </div>
    );
  }
  if (state.status !== "done" || state.pictures.length === 0) {
    return null;
  }
  const { pictures } = state;
  const hasIdentical = isIdentical(pictures[0]);
  const hidden = pictures.length - MAX_SHOWN;

  return (
    <div className="similarPictures" data-testid={`similar-${pictureId}`}>
      <div
        className={`similarPictures__title${
          hasIdentical ? " similarPictures__title--identical" : ""
        }`}
      >
        {hasIdentical
          ? "Identical picture already uploaded"
          : "Similar pictures"}{" "}
        ({pictures.length})
      </div>
      <div className="similarPictures__list">
        {pictures.slice(0, MAX_SHOWN).map((similarPicture) => (
          <SimilarThumb
            key={similarPicture.id}
            picture={similarPicture}
            onOpen={onOpen}
          />
        ))}
        {hidden > 0 && <span className="similarPictures__more">+{hidden}</span>}
      </div>
    </div>
  );
};

const SimilarThumb = ({
  picture,
  onOpen,
}: {
  picture: SimilarPicture;
  onOpen: (picture: QueuePicture) => void;
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const identical = isIdentical(picture);

  useEffect(() => {
    let cancelled = false;
    // TODO: use createdBy as folder
    getPictureUrl(`1/${picture.key}_t`, "photos").then((signedUrl) => {
      if (cancelled) {
        return;
      }
      if (signedUrl) {
        setUrl(signedUrl);
      } else {
        setIsError(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [picture.key]);

  const status = picture.tags_missing ? "waiting for moderation" : "in gallery";

  return (
    <Tooltip
      title={`#${picture.id} · ${picture.similarity ?? "?"}% similar · ${status}`}
    >
      <button
        type="button"
        className={`similarPictures__thumb${
          identical ? " similarPictures__thumb--identical" : ""
        }`}
        aria-label={`Show similar picture #${picture.id}`}
        onClick={() => onOpen(picture)}
      >
        {isError ? (
          <CloseOutlined />
        ) : (
          url && (
            <img
              src={url}
              alt={`#${picture.id}`}
              onError={() => setIsError(true)}
            />
          )
        )}
        {picture.similarity !== undefined && (
          <span className="similarPictures__percent">
            {picture.similarity}%
          </span>
        )}
      </button>
    </Tooltip>
  );
};
