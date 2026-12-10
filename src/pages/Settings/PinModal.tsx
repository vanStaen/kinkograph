import React, { useState } from "react";
import { Modal } from "antd";
import { useTranslation } from "react-i18next";

import { PinInput } from "../../component/PinInput/PinInput";
import { discretionStore } from "../../store/discretionStore";

interface PinModalProps {
  onSaved: () => void;
  onCancel: () => void;
}

/** Chooses the PIN that unlocks the app: typed twice */
export const PinModal: React.FC<PinModalProps> = ({ onSaved, onCancel }) => {
  const { t } = useTranslation();
  const [first, setFirst] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(false);

  const complete = async (pin: string) => {
    if (first === null) {
      setFirst(pin);
      setMismatch(false);
      return true;
    }
    if (pin !== first) {
      // Start again
      setFirst(null);
      setMismatch(true);
      return false;
    }
    await discretionStore.setPin(pin);
    onSaved();
    return true;
  };

  return (
    <Modal
      open
      title={t("settings.lock.choosePin")}
      footer={null}
      onCancel={onCancel}
      destroyOnHidden
    >
      <p className="settings__help" role="status">
        {first !== null
          ? t("settings.lock.confirmPin")
          : mismatch
            ? t("settings.lock.pinMismatch")
            : t("settings.lock.choosePinHelp")}
      </p>
      <PinInput
        key={first === null ? "first" : "confirm"}
        label={
          first === null
            ? t("settings.lock.choosePin")
            : t("settings.lock.confirmPin")
        }
        onComplete={complete}
      />
    </Modal>
  );
};
