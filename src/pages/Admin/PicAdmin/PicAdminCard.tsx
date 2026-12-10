import React, { useEffect, useState } from "react";
import { Button, Checkbox, Switch, Tooltip } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  ExpandOutlined,
  LoadingOutlined,
  UndoOutlined,
} from "@ant-design/icons";

import { parsePictureTags } from "../../../helpers/upload/saveTags";
import type { ManagedPicture } from "../../../store/calls/getManagedPictures";
import type { ClickMode } from "./PicAdmin";
import { PictureTagsField } from "../Uploader/ModerationQueue/TagInput";
import { hasOneParticipant } from "../../../helpers/participants";

interface PicAdminCardProps {
  picture: ManagedPicture;
  tagOptions: string[];
  selected: boolean;
  onToggleSelect: (id: number) => void;
  /** What a click on the picture does */
  clickMode: ClickMode;
  onOpen: (picture: ManagedPicture) => void;
  onSaveTags: (picture: ManagedPicture, tags: string[]) => Promise<boolean>;
  onAdultChange: (picture: ManagedPicture, isAdult: boolean) => void;
}

const sameTags = (a: string[], b: string[]) =>
  a.length === b.length && a.every((tag, index) => tag === b[index]);

/** A tagged picture: edit its tags and its 18+ flag, or select it */
export const PicAdminCard = ({
  picture,
  tagOptions,
  selected,
  onToggleSelect,
  clickMode,
  onOpen,
  onSaveTags,
  onAdultChange,
}: PicAdminCardProps) => {
  const savedTags = parsePictureTags(picture.tags);
  const [tags, setTags] = useState<string[]>(savedTags);
  const [isSaving, setIsSaving] = useState(false);
  const [imageState, setImageState] = useState<"loading" | "loaded" | "error">(
    picture.thumbUrl ? "loading" : "error",
  );

  // The tags saved changed (bulk action): the edited ones follow
  useEffect(() => {
    setTags(parsePictureTags(picture.tags));
  }, [picture.tags]);

  const isDirty = !sameTags(tags, savedTags);

  const save = async () => {
    if (!isDirty || !hasOneParticipant(tags) || isSaving) {
      return;
    }
    setIsSaving(true);
    await onSaveTags(picture, tags);
    setIsSaving(false);
  };

  return (
    <div
      className={[
        "picAdminCard",
        selected && "picAdminCard--selected",
        clickMode === "adult" && "picAdminCard--adultMode",
        clickMode === "adult" && picture.adult_content && "picAdminCard--adult",
      ]
        .filter(Boolean)
        .join(" ")}
      data-testid={`pic-admin-card-${picture.id}`}
    >
      <div
        className="picAdminCard__thumb"
        title={
          clickMode === "adult"
            ? picture.adult_content
              ? "Click: not 18+"
              : "Click: 18+"
            : undefined
        }
        onClick={() =>
          clickMode === "adult"
            ? onAdultChange(picture, !picture.adult_content)
            : onToggleSelect(picture.id)
        }
      >
        {imageState !== "loaded" && (
          <div className="picAdminCard__placeholder">
            {imageState === "error" ? (
              <CloseOutlined />
            ) : (
              <LoadingOutlined spin />
            )}
          </div>
        )}
        {picture.thumbUrl && imageState !== "error" && (
          <img
            src={picture.thumbUrl}
            alt={`#${picture.id}`}
            loading="lazy"
            className={
              imageState === "loaded" ? "" : "picAdminCard__img--loading"
            }
            onLoad={() => setImageState("loaded")}
            onError={() => setImageState("error")}
          />
        )}
        {clickMode === "select" && (
          <Checkbox
            className="picAdminCard__select"
            checked={selected}
            aria-label={`Select picture #${picture.id}`}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onToggleSelect(picture.id)}
          />
        )}
        <Tooltip title="Full screen">
          <button
            type="button"
            className="picAdminCard__open"
            aria-label={`Open picture #${picture.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(picture);
            }}
          >
            <ExpandOutlined />
          </button>
        </Tooltip>
        {picture.adult_content && (
          <span className="picAdminCard__adultBadge">18+</span>
        )}
      </div>

      <div className="picAdminCard__body">
        <div className="picAdminCard__name">#{picture.id}</div>
        <PictureTagsField
          value={tags}
          onChange={setTags}
          tagOptions={tagOptions}
          onSubmit={save}
          disabled={isSaving}
          ariaLabel={`Tags of picture #${picture.id}`}
        />
        <div className="picAdminCard__actions">
          <label className="picAdminCard__adult">
            <Switch
              size="small"
              checked={!!picture.adult_content}
              aria-label={`18+ picture #${picture.id}`}
              onChange={(checked) => onAdultChange(picture, checked)}
            />
            18+
          </label>
          {isDirty && (
            <>
              <Tooltip title="Undo the changes">
                <Button
                  size="small"
                  icon={<UndoOutlined />}
                  aria-label={`Undo the tags of picture #${picture.id}`}
                  disabled={isSaving}
                  onClick={() => setTags(savedTags)}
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
                  Save
                </Button>
              </Tooltip>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
