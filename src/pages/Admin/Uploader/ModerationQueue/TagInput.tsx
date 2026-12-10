import React, { useMemo } from "react";
import { Select, Tag } from "antd";

import { normalizeTags } from "../../../../helpers/upload/saveTags";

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
 * false, only known tags can be picked.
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
    () => tagOptions.map((tag) => ({ value: tag, label: tag })),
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
      onChange={(tags: string[]) => onChange(normalizeTags(tags))}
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
  if (tags.length === 0) {
    return null;
  }
  const lowerValue = value.map((tag) => tag.toLowerCase());
  return (
    <div className="moderation__quickTags">
      {tags.map((tag) => {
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
