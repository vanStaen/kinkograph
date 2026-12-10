import React, { useMemo } from "react";
import { Select, Tag } from "antd";

import { normalizeTags } from "../../../../helpers/upload/saveTags";
import {
  isParticipantTag,
  participantOf,
  withParticipant,
  withoutParticipants,
} from "../../../../helpers/participants";
import { ParticipantsPicker } from "../../../../component/ParticipantsPicker/ParticipantsPicker";

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  /** Known tags, the most used first */
  tagOptions: string[];
  /** Called on Ctrl+Enter (Cmd+Enter on mac) */
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** false: only the known tags can be picked */
  allowNew?: boolean;
}

/**
 * Tag picker: pick known tags or type new ones (Enter or comma to add one,
 * several can be pasted at once separated by commas). With `allowNew`
 * false, only known tags can be picked. Never the participants tags (MF,
 * MFF...): they are picked apart, with the ParticipantsPicker.
 */
export const TagInput = ({
  value,
  onChange,
  tagOptions,
  onSubmit,
  placeholder = "Add tags",
  disabled = false,
  ariaLabel = "Tags",
  allowNew = true,
}: TagInputProps) => {
  const options = useMemo(
    () =>
      withoutParticipants(tagOptions).map((tag) => ({
        value: tag,
        label: tag,
      })),
    [tagOptions],
  );

  return (
    <Select
      mode={allowNew ? "tags" : "multiple"}
      className="moderation__tagInput"
      aria-label={ariaLabel}
      value={value}
      options={options}
      tokenSeparators={allowNew ? [","] : undefined}
      placeholder={placeholder}
      disabled={disabled}
      allowClear
      onChange={(tags: string[]) =>
        onChange(withoutParticipants(normalizeTags(tags)))
      }
      onKeyDown={(e) => {
        if (onSubmit && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.stopPropagation();
          onSubmit();
        }
      }}
    />
  );
};

interface QuickTagsProps {
  tags: string[];
  value: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
}

/** One-click tags (the last used and the most used): click to add/remove */
export const QuickTags = ({
  tags,
  value,
  onChange,
  disabled = false,
}: QuickTagsProps) => {
  const quick = tags.filter((tag) => !isParticipantTag(tag));
  if (quick.length === 0) {
    return null;
  }
  const lowerValue = value.map((tag) => tag.toLowerCase());
  return (
    <div className="moderation__quickTags">
      {quick.map((tag) => {
        const checked = lowerValue.includes(tag.toLowerCase());
        return (
          <Tag.CheckableTag
            key={tag}
            checked={checked}
            onChange={(isChecked) => {
              if (disabled) {
                return;
              }
              onChange(
                isChecked
                  ? normalizeTags([...value, tag])
                  : value.filter((t) => t.toLowerCase() !== tag.toLowerCase()),
              );
            }}
          >
            {tag}
          </Tag.CheckableTag>
        );
      })}
    </div>
  );
};

interface PictureTagsFieldProps extends Omit<
  TagInputProps,
  "value" | "onChange"
> {
  /** All the tags of the picture, its participants tag included */
  value: string[];
  onChange: (tags: string[]) => void;
  /** Shown before the participants choices */
  participantsLabel?: React.ReactNode;
}

/**
 * The tags of a picture: its participants (exactly one, picked with the
 * ParticipantsPicker) and its other tags (TagInput). `value` and
 * `onChange` hold all of them, the participants tag first.
 */
export const PictureTagsField = ({
  value,
  onChange,
  participantsLabel,
  ariaLabel = "Tags",
  ...tagInputProps
}: PictureTagsFieldProps) => {
  const participant = participantOf(value);
  const others = withoutParticipants(value);
  return (
    <>
      <ParticipantsPicker
        value={participant}
        onChange={(picked) => onChange(withParticipant(others, picked))}
        disabled={tagInputProps.disabled}
        ariaLabel={`Participants (${ariaLabel})`}
        label={participantsLabel}
      />
      <TagInput
        {...tagInputProps}
        ariaLabel={ariaLabel}
        value={others}
        onChange={(tags) => onChange(withParticipant(tags, participant))}
      />
    </>
  );
};
