import React, { useEffect, useRef, useState, useCallback } from "react";
import { Button, Checkbox, Switch, Tooltip } from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  ExpandOutlined,
  CloseOutlined,
} from "@ant-design/icons";

import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { picturePath } from "../../../../helpers/picture/picturePath";
import { useInView } from "../../../../helpers/useInView";
import { parsePictureTags } from "../../../../helpers/upload/saveTags";
import { PictureTagsField, QuickTags } from "./TagInput";
import { hasOneParticipant } from "../../../../helpers/participants";
import {
  SimilarBadge,
  SimilarPictures,
  useSimilarPictures,
} from "./SimilarPictures";
import type { QueuePicture } from "./ModerationQueue";
import { LoaderRing } from "../../../../component/Loader/Loader";

interface ModerationCardProps {
  picture: QueuePicture;
  tagOptions: string[];
  quickTags: string[];
  selected: boolean;
  onToggleSelect: (id: number) => void;
  onOpen: (picture: QueuePicture) => void;
  onSave: (picture: QueuePicture, tags: string[]) => Promise<boolean>;
  onDelete: (picture: QueuePicture) => void;
  onAdultChange: (picture: QueuePicture, isAdult: boolean) => void;
}

/** A picture waiting for moderation: tag it, flag it or delete it in place */
export const ModerationCard = ({
  picture,
  tagOptions,
  quickTags,
  selected,
  onToggleSelect,
  onOpen,
  onSave,
  onDelete,
  onAdultChange,
}: ModerationCardProps) => {
  const ref = useRef<HTMLDivElement>(null);
  // The thumbnail is only fetched once the card comes near the viewport
  const isVisible = useInView(ref, { once: true, rootMargin: "400px" });
  const [url, setUrl] = useState<string | null>(null);
  const [imageState, setImageState] = useState<"loading" | "loaded" | "error">(
    "loading",
  );
  const [tags, setTags] = useState<string[]>(() =>
    parsePictureTags(picture.tags),
  );
  const [isSaving, setIsSaving] = useState(false);
  const similar = useSimilarPictures(picture, isVisible);

  const path = picturePath(picture, "_t");
  useEffect(() => {
    if (!isVisible) {
      return undefined;
    }
    let cancelled = false;
    getPictureUrl(path, "photos").then((signedUrl) => {
      if (cancelled) {
        return;
      }
      if (signedUrl) {
        setUrl(signedUrl);
      } else {
        setImageState("error");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isVisible, path]);

  const save = useCallback(async () => {
    if (!hasOneParticipant(tags) || isSaving) {
      return;
    }
    setIsSaving(true);
    const saved = await onSave(picture, tags);
    // On success the card leaves the queue (and is unmounted)
    if (!saved) {
      setIsSaving(false);
    }
  }, [tags, isSaving, onSave, picture]);

  return (
    <div
      ref={ref}
      className={`moderationCard${selected ? " moderationCard--selected" : ""}`}
      data-testid={`moderation-card-${picture.id}`}
    >
      <div className="moderationCard__thumb">
        {imageState === "error" ? (
          <div className="moderationCard__placeholder">
            <CloseOutlined />
          </div>
        ) : (
          <>
            {imageState === "loading" && (
              <div className="moderationCard__placeholder">
                <LoaderRing />
              </div>
            )}
            {url && (
              <img
                src={url}
                alt={picture.original_name ?? `#${picture.id}`}
                loading="lazy"
                className={
                  imageState === "loaded" ? "" : "moderationCard__img--loading"
                }
                onLoad={() => setImageState("loaded")}
                onError={() => setImageState("error")}
                onClick={() => onOpen(picture)}
              />
            )}
          </>
        )}
        <Checkbox
          className="moderationCard__select"
          checked={selected}
          aria-label={`Select picture #${picture.id}`}
          onChange={() => onToggleSelect(picture.id)}
        />
        <Tooltip title="Full screen">
          <button
            type="button"
            className="moderationCard__open"
            aria-label={`Open picture #${picture.id}`}
            onClick={() => onOpen(picture)}
          >
            <ExpandOutlined />
          </button>
        </Tooltip>
        <SimilarBadge state={similar} />
        {picture.adult_content && (
          <span className="moderationCard__adultBadge">18+</span>
        )}
      </div>

      <div className="moderationCard__body">
        <div className="moderationCard__name" title={picture.original_name}>
          #{picture.id} · {picture.original_name}
        </div>
        <SimilarPictures
          pictureId={picture.id}
          state={similar}
          onOpen={onOpen}
        />
        <PictureTagsField
          value={tags}
          onChange={setTags}
          tagOptions={tagOptions}
          onSubmit={save}
          disabled={isSaving}
          ariaLabel={`Tags of picture #${picture.id}`}
        />
        <QuickTags
          tags={quickTags}
          value={tags}
          onChange={setTags}
          disabled={isSaving}
        />
        <div className="moderationCard__actions">
          <label className="moderationCard__adult">
            <Switch
              size="small"
              checked={!!picture.adult_content}
              onChange={(checked) => onAdultChange(picture, checked)}
            />
            18+
          </label>
          <Tooltip title="Delete">
            <Button
              size="small"
              icon={<DeleteOutlined />}
              aria-label={`Delete picture #${picture.id}`}
              onClick={() => onDelete(picture)}
              disabled={isSaving}
            />
          </Tooltip>
          <Tooltip
            title={
              hasOneParticipant(tags)
                ? "Save the tags (Ctrl+Enter)"
                : "Pick the participants first"
            }
          >
            <Button
              size="small"
              type="primary"
              icon={<CheckOutlined />}
              loading={isSaving}
              disabled={!hasOneParticipant(tags)}
              onClick={save}
            >
              Approve
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};
