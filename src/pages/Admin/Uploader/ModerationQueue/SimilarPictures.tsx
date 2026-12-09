import React, { useEffect, useState } from "react";
import { Tooltip } from "antd";
import { CloseOutlined } from "@ant-design/icons";

import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { postSimilarFingerprint } from "../../../../store/calls/postSimilarFingerprint";
import type { QueuePicture } from "./ModerationQueue";

/** Similarity (in %) of the fingerprints from which a picture is listed */
export const SIMILARITY_THRESHOLD = 95;
const MAX_SHOWN = 4;

interface SimilarPicturesProps {
  picture: QueuePicture;
  /** Only looks for similar pictures once the card is near the viewport */
  enabled: boolean;
  onOpen: (picture: QueuePicture) => void;
}

/**
 * The pictures already in the db that look like this one (same fingerprint:
 * a duplicate). Shows nothing when there is none.
 */
export const SimilarPictures = ({
  picture,
  enabled,
  onOpen,
}: SimilarPicturesProps) => {
  const [similar, setSimilar] = useState<QueuePicture[]>([]);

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
      .then((pictures: QueuePicture[] | null) => {
        if (!cancelled) {
          setSimilar(Array.isArray(pictures) ? pictures : []);
        }
      })
      .catch((err) => console.error("Failed to load similar pictures:", err));
    return () => {
      cancelled = true;
    };
  }, [enabled, picture.id, picture.fingerprint]);

  if (similar.length === 0) {
    return null;
  }

  // Duplicates first
  const sorted = [...similar].sort(
    (a, b) =>
      Number(b.fingerprint === picture.fingerprint) -
      Number(a.fingerprint === picture.fingerprint),
  );
  const hasDuplicate = sorted[0].fingerprint === picture.fingerprint;
  const hidden = sorted.length - MAX_SHOWN;

  return (
    <div className="similarPictures" data-testid={`similar-${picture.id}`}>
      <div
        className={`similarPictures__title${
          hasDuplicate ? " similarPictures__title--duplicate" : ""
        }`}
      >
        {hasDuplicate ? "Possible duplicate" : "Similar pictures"} (
        {similar.length})
      </div>
      <div className="similarPictures__list">
        {sorted.slice(0, MAX_SHOWN).map((similarPicture) => (
          <SimilarThumb
            key={similarPicture.id}
            picture={similarPicture}
            isDuplicate={similarPicture.fingerprint === picture.fingerprint}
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
  isDuplicate,
  onOpen,
}: {
  picture: QueuePicture;
  isDuplicate: boolean;
  onOpen: (picture: QueuePicture) => void;
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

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

  return (
    <Tooltip title={`#${picture.id}${isDuplicate ? " · duplicate" : ""}`}>
      <button
        type="button"
        className={`similarPictures__thumb${
          isDuplicate ? " similarPictures__thumb--duplicate" : ""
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
      </button>
    </Tooltip>
  );
};
