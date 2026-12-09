import React, { useEffect, useState } from "react";
import { Tooltip } from "antd";
import { CloseOutlined } from "@ant-design/icons";

import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { postSimilarFingerprint } from "../../../../store/calls/postSimilarFingerprint";
import { postDuplicateFingerprint } from "../../../../store/calls/postDuplicateFingerprint";
import type { QueuePicture } from "./ModerationQueue";

/**
 * Pictures are asked to the server from this similarity (in % of identical
 * fingerprint bits). A re-encoded or resized copy stays at 98-100 %, but a
 * slightly cropped one (a screenshot) drops to 84-90 %.
 */
export const SIMILARITY_THRESHOLD = 83;
/** From this similarity, a picture counts as a duplicate */
export const DUPLICATE_FROM = 88;

/** % of identical bits of two fingerprints (as computed by the server) */
export const fingerprintSimilarity = (
  hash1?: string | null,
  hash2?: string | null,
): number => {
  if (!hash1 || !hash2) {
    return 0;
  }
  let same = 0;
  for (let index = 0; index < hash1.length; index++) {
    if (hash1[index] === hash2[index]) {
      same++;
    }
  }
  return Math.floor((same / hash1.length) * 100);
};
const MAX_SHOWN = 4;

export interface SimilarState {
  loaded: boolean;
  /** Same or nearly the same fingerprint */
  duplicates: QueuePicture[];
  /** Similar fingerprint, the duplicates excepted */
  similar: QueuePicture[];
}

const EMPTY: SimilarState = { loaded: false, duplicates: [], similar: [] };

/**
 * Looks for the duplicates and the similar pictures of `picture`, once
 * `enabled`, with the same calls as the edit page.
 */
export const useSimilarPictures = (
  picture: QueuePicture,
  enabled: boolean,
): SimilarState => {
  const [state, setState] = useState<SimilarState>(EMPTY);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let cancelled = false;
    Promise.all([
      postSimilarFingerprint(
        picture.id,
        SIMILARITY_THRESHOLD,
        picture.fingerprint,
      ),
      postDuplicateFingerprint(picture.id, picture.fingerprint),
    ])
      .then(([similar, duplicates]) => {
        if (cancelled) {
          return;
        }
        const duplicateList: QueuePicture[] = Array.isArray(duplicates)
          ? [...duplicates]
          : [];
        const duplicateIds = new Set(duplicateList.map((p) => p.id));
        const similarList: QueuePicture[] = [];
        (Array.isArray(similar) ? similar : []).forEach((p: QueuePicture) => {
          if (duplicateIds.has(p.id)) {
            return;
          }
          // Nearly the same fingerprint: the same picture, re-encoded or
          // slightly cropped
          if (
            fingerprintSimilarity(p.fingerprint, picture.fingerprint) >=
            DUPLICATE_FROM
          ) {
            duplicateList.push(p);
          } else {
            similarList.push(p);
          }
        });
        setState({
          loaded: true,
          duplicates: duplicateList,
          similar: similarList,
        });
      })
      .catch((err) => {
        console.error("Failed to load similar pictures:", err);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, picture.id, picture.fingerprint]);

  return state;
};

/** On the thumbnail: tells at a glance that the picture exists already */
export const SimilarBadge = ({ state }: { state: SimilarState }) => {
  const { duplicates, similar } = state;
  if (duplicates.length > 0) {
    return (
      <span className="similarBadge similarBadge--duplicate">
        Duplicate{duplicates.length > 1 ? ` ×${duplicates.length}` : ""}
      </span>
    );
  }
  if (similar.length > 0) {
    return <span className="similarBadge">Similar ×{similar.length}</span>;
  }
  return null;
};

interface SimilarPicturesProps {
  pictureId: number;
  state: SimilarState;
  onOpen: (picture: QueuePicture) => void;
}

/** The duplicate and similar pictures, in the card. Nothing when none */
export const SimilarPictures = ({
  pictureId,
  state,
  onOpen,
}: SimilarPicturesProps) => {
  const { duplicates, similar } = state;
  if (duplicates.length === 0 && similar.length === 0) {
    return null;
  }
  return (
    <div className="similarPictures" data-testid={`similar-${pictureId}`}>
      <SimilarGroup
        title="Duplicate picture"
        pictures={duplicates}
        isDuplicate
        onOpen={onOpen}
      />
      <SimilarGroup
        title="Similar picture"
        pictures={similar}
        isDuplicate={false}
        onOpen={onOpen}
      />
    </div>
  );
};

const SimilarGroup = ({
  title,
  pictures,
  isDuplicate,
  onOpen,
}: {
  title: string;
  pictures: QueuePicture[];
  isDuplicate: boolean;
  onOpen: (picture: QueuePicture) => void;
}) => {
  if (pictures.length === 0) {
    return null;
  }
  const hidden = pictures.length - MAX_SHOWN;
  return (
    <div className="similarPictures__group">
      <div
        className={`similarPictures__title${
          isDuplicate ? " similarPictures__title--duplicate" : ""
        }`}
      >
        {title}
        {pictures.length > 1 && "s"} ({pictures.length})
      </div>
      <div className="similarPictures__list">
        {pictures.slice(0, MAX_SHOWN).map((picture) => (
          <SimilarThumb
            key={picture.id}
            picture={picture}
            isDuplicate={isDuplicate}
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
    <Tooltip title={`#${picture.id}`}>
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
