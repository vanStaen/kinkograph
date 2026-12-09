import React, { useEffect, useRef, useState } from "react";
import { Input } from "antd";
import type { GetRef } from "antd";

export const PIN_CODE_LENGTH = 6;

type OTPRef = GetRef<typeof Input.OTP>;

export interface PinInputProps {
  /**
   * Called with the code once all the boxes are filled. Resolves with true
   * when the code was accepted; otherwise the boxes are emptied for a new try.
   */
  onComplete: (code: string) => Promise<boolean>;
  disabled?: boolean;
  /** Accessible name of the boxes */
  label: string;
}

/**
 * The access code: six boxes, sent as soon as the last one is filled.
 * Typing, pasting the whole code and the mobile keyboards all work.
 */
export const PinInput: React.FC<PinInputProps> = ({
  onComplete,
  disabled = false,
  label,
}) => {
  // A new attempt mounts new, empty boxes
  const [attempt, setAttempt] = useState(0);
  const [hasError, setHasError] = useState(false);
  const otpRef = useRef<OTPRef>(null);
  const groupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The code is sent as typed (codes are case sensitive): keep the mobile
    // keyboards from capitalising each box, which they see as a new field
    groupRef.current?.querySelectorAll("input").forEach((input) => {
      input.setAttribute("autocapitalize", "none");
      input.setAttribute("autocorrect", "off");
      input.spellcheck = false;
    });
    otpRef.current?.focus();
  }, [attempt]);

  const handleChange = async (code: string) => {
    if (code.length < PIN_CODE_LENGTH) {
      return;
    }
    const accepted = await onComplete(code);
    if (!accepted) {
      setHasError(true);
      setAttempt((count) => count + 1);
    }
  };

  return (
    <div ref={groupRef} className="pinInput" role="group" aria-label={label}>
      <Input.OTP
        key={attempt}
        ref={otpRef}
        length={PIN_CODE_LENGTH}
        size="large"
        disabled={disabled}
        status={hasError ? "error" : undefined}
        autoComplete="off"
        onInput={() => setHasError(false)}
        onChange={handleChange}
      />
    </div>
  );
};
