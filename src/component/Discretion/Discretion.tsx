import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Button } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { settingsStore } from "../../store/settingsStore";
import { authStore } from "../../store/authStore";
import {
  AUTO_LOCK_DELAYS_MS,
  discretionStore,
} from "../../store/discretionStore";
import { PinInput } from "../PinInput/PinInput";

import "./Discretion.less";

// Where the panic key leaves for: a page that says nothing
export const NEUTRAL_PAGE_URL = "https://www.google.com/";
// The two presses of Esc, at most this far apart
export const PANIC_KEY_DELAY_MS = 800;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"];
const IDLE_CHECK_INTERVAL_MS = 10 * 1000;
// Activity is written down at most this often
const ACTIVITY_RECORD_INTERVAL_MS = 5 * 1000;

export const BLUR_ALL_CLASS = "kg-blurAll";

// Where the browser goes (replaced in the tests, which can't navigate)
export const navigation = {
  replace: (url: string) => window.location.replace(url),
  assign: (url: string) => window.location.assign(url),
};

/** Leaves for the neutral page, without a way back */
export const leaveForNeutralPage = () => {
  navigation.replace(NEUTRAL_PAGE_URL);
};

/** The screen over everything while the app is locked */
export const LockScreen = observer(() => {
  const { t } = useTranslation();

  // Forgot the PIN: logging out removes it (and the lock)
  const forgotPin = async () => {
    try {
      await authStore.logout();
    } catch (err) {
      console.error(err);
    }
    discretionStore.removePin();
    await settingsStore.set("autoLock", "never").catch(() => undefined);
    navigation.assign("/");
  };

  return (
    <div className="lockScreen" role="dialog" aria-modal="true">
      <LockOutlined className="lockScreen__icon" />
      <p className="lockScreen__text">{t("settings.lock.locked")}</p>
      <PinInput
        label={t("settings.lock.enterPin")}
        onComplete={discretionStore.unlock}
      />
      <Button type="link" className="lockScreen__forgot" onClick={forgotPin}>
        {t("settings.lock.forgotPin")}
      </Button>
    </div>
  );
});

/**
 * The discretion settings of this browser: blurs the pictures, leaves at
 * once with Esc pressed twice, and locks the app after a while without
 * activity.
 */
export const Discretion = observer(() => {
  const blurAll = settingsStore.value<boolean>("blurUntilHover");
  const panicKey = settingsStore.value<boolean>("panicKey");
  const autoLock = settingsStore.value<string>("autoLock");
  const lockDelay = AUTO_LOCK_DELAYS_MS[autoLock];
  const canLock = Boolean(lockDelay) && discretionStore.hasPin;

  useEffect(() => {
    document.documentElement.classList.toggle(BLUR_ALL_CLASS, blurAll);
  }, [blurAll]);

  useEffect(() => {
    if (!panicKey) return;
    let lastEscape = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const now = Date.now();
      if (now - lastEscape <= PANIC_KEY_DELAY_MS) {
        leaveForNeutralPage();
      }
      lastEscape = now;
    };
    // Before anything else handles Esc (closing a picture...)
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [panicKey]);

  useEffect(() => {
    if (!canLock) return;
    // Away for too long already (the tab was closed): locked at once
    discretionStore.lockIfIdle(lockDelay);
    if (discretionStore.lastActivity() === null) {
      discretionStore.recordActivity();
    }
    let lastRecord = 0;
    const onActivity = () => {
      const now = Date.now();
      if (discretionStore.isLocked) return;
      if (now - lastRecord >= ACTIVITY_RECORD_INTERVAL_MS) {
        lastRecord = now;
        discretionStore.recordActivity(now);
      }
    };
    const check = () => discretionStore.lockIfIdle(lockDelay);
    ACTIVITY_EVENTS.forEach((name) =>
      window.addEventListener(name, onActivity, { passive: true }),
    );
    document.addEventListener("visibilitychange", check);
    const interval = setInterval(check, IDLE_CHECK_INTERVAL_MS);
    return () => {
      ACTIVITY_EVENTS.forEach((name) =>
        window.removeEventListener(name, onActivity),
      );
      document.removeEventListener("visibilitychange", check);
      clearInterval(interval);
    };
  }, [canLock, lockDelay]);

  return canLock && discretionStore.isLocked ? <LockScreen /> : null;
});
