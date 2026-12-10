import React from "react";
import { Radio } from "antd";

import { PARTICIPANT_TAGS } from "../../helpers/participants";

import "./ParticipantsPicker.less";

interface ParticipantsPickerProps {
  /** The participants tag picked, null when none yet */
  value: string | null;
  onChange: (participant: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  /** Shown before the choices */
  label?: React.ReactNode;
}

/**
 * The number and gender of the participants of a picture: exactly one of
 * the participants tags (MF, MFF, ...), apart from the other tags.
 */
export const ParticipantsPicker = ({
  value,
  onChange,
  disabled = false,
  ariaLabel = "Participants",
  label,
}: ParticipantsPickerProps) => (
  <div
    className={`participantsPicker${value ? "" : " participantsPicker--missing"}`}
  >
    {label && <span className="participantsPicker__label">{label}</span>}
    <Radio.Group
      size="small"
      optionType="button"
      buttonStyle="solid"
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      options={PARTICIPANT_TAGS.map((tag) => ({ value: tag, label: tag }))}
    />
  </div>
);
