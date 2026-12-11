import React, { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Button, notification } from "antd";
import { StopOutlined, WarningOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { settingsStore } from "../../store/settingsStore";
import { userStore } from "../../store/userStore";
import { notifyError } from "../../helpers/notifyError";

import { archiveAccount } from "./accountApi";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

// How long the "Are you sure?" button stays, in seconds
export const CONFIRM_SECONDS = 5;

/**
 * The danger zone of the settings: archive one's account. A first click
 * shows an "Are you sure?" button for a few seconds; a click on it archives
 * the account and logs out. Logging in again reactivates the account.
 */
export const DangerZone = observer(() => {
  const { t } = useTranslation();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isArchiving, setIsArchiving] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Admin accounts can't be archived
  const disabled = !settingsStore.hasAccount || userStore.isAdmin;

  const stopCountdown = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => stopCountdown, []);

  const askConfirmation = () => {
    stopCountdown();
    setSecondsLeft(CONFIRM_SECONDS);
    timer.current = setInterval(() => {
      setSecondsLeft((seconds) => {
        if (seconds <= 1) {
          stopCountdown();
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
  };

  const archive = async () => {
    stopCountdown();
    setIsArchiving(true);
    try {
      // The server logs out too
      await archiveAccount();
      notification.error({
        title: t("settings.danger.archived"),
        description: t("settings.danger.loginToReactivate"),
        placement: NOTIFICATION_PLACEMENT,
      });
      setTimeout(() => {
        window.location.href = window.location.origin;
      }, 1500);
    } catch (err) {
      setSecondsLeft(0);
      setIsArchiving(false);
      notifyError(err, t("settings.danger.archiveFailed"));
    }
  };

  return (
    <section
      className="settings__section settings__section--danger"
      aria-labelledby="settings-danger"
    >
      <h2 className="settings__sectionTitle" id="settings-danger">
        {t("settings.danger.title")}
      </h2>
      <p className="settings__intro">
        {t("settings.danger.archiveDescription")}
        {!settingsStore.hasAccount && (
          <span className="settings__needsAccount">
            {t("settings.needsAccount")}
          </span>
        )}
      </p>
      {settingsStore.hasAccount && userStore.isAdmin && (
        <p className="settings__help">
          {t("settings.danger.adminCantArchive")}
        </p>
      )}
      <div className="settings__dangerActions">
        <Button
          className="settings__dangerButton"
          icon={<StopOutlined />}
          disabled={disabled || secondsLeft > 0 || isArchiving}
          onClick={askConfirmation}
        >
          {t("settings.danger.archiveAccount")}
        </Button>
        {(secondsLeft > 0 || isArchiving) && (
          <Button
            className="settings__dangerButton"
            icon={<WarningOutlined />}
            loading={isArchiving}
            onClick={archive}
          >
            {t("settings.danger.areYouSure")} ... {secondsLeft}
          </Button>
        )}
      </div>
    </section>
  );
});
