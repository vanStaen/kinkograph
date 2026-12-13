import React, { useEffect, useState } from "react";
import { Button, Select, Switch } from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";

import { AuthLayout } from "../../component/AuthForm/AuthLayout";
import { notifyError } from "../../helpers/notifyError";
import {
  SETTINGS_SECTIONS,
  Setting,
  SettingValue,
} from "../Settings/settingsDefinitions";
import {
  EmailPreferences as Preferences,
  getEmailPreferences,
  saveEmailPreferences,
  unsubscribeFromAll,
} from "./emailPreferencesApi";
import { LoaderRing } from "../../component/Loader/Loader";

import "./EmailPreferences.less";

// The emails of the settings page (its "notifications" section)
const EMAIL_SETTINGS: Setting[] =
  SETTINGS_SECTIONS.find((section) => section.key === "notifications")
    ?.settings ?? [];

/** Whether the setting sends no email */
const isOff = (value: SettingValue) => value === false || value === "never";

type Status = "loading" | "ready" | "invalid" | "noAccount" | "failed";

/**
 * The page of the "Unsubscribe" link at the bottom of every email: the email
 * settings of the account using the address the email was sent to, without
 * logging in. The token of the link says which account.
 */
export const EmailPreferences: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { token = "" } = useParams();
  const [status, setStatus] = useState<Status>("loading");
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getEmailPreferences(token)
      .then((data) => {
        if (cancelled) return;
        setPreferences(data);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus(
          err?.status === 404
            ? "noAccount"
            : err?.status === 403
              ? "invalid"
              : "failed",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const apply = async (request: () => Promise<Preferences>) => {
    setSaving(true);
    try {
      setPreferences(await request());
    } catch (err) {
      notifyError(err, t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const change = (key: string, value: SettingValue) =>
    apply(() => saveEmailPreferences(token, { [key]: value }));

  const unsubscribe = () => apply(() => unsubscribeFromAll(token));

  const allOff =
    preferences !== null &&
    EMAIL_SETTINGS.every((setting) => isOff(preferences.settings[setting.key]));

  const goHome = (
    <Button
      type="primary"
      size="large"
      className="authForm__submit"
      onClick={() => navigate("/")}
    >
      {t("emailPreferences.goHome")}
    </Button>
  );

  if (status === "loading") {
    return (
      <AuthLayout>
        <div className="authForm" aria-live="polite">
          <div className="authForm__status">
            <LoaderRing />
          </div>
          <header className="authForm__header">
            <h1 className="authForm__title">{t("emailPreferences.loading")}</h1>
          </header>
        </div>
      </AuthLayout>
    );
  }

  if (status !== "ready" || !preferences) {
    return (
      <AuthLayout>
        <div className="authForm" aria-live="polite">
          <div className="authForm__status authForm__status--error">
            <CloseOutlined />
          </div>
          <header className="authForm__header">
            <h1 className="authForm__title">
              {t(`emailPreferences.${status}Title`)}
            </h1>
            <p className="authForm__subtitle">
              {t(`emailPreferences.${status}Text`)}
            </p>
          </header>
          {goHome}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="authForm emailPreferences" aria-live="polite">
        <header className="authForm__header">
          <span className="authForm__eyebrow">
            {t("emailPreferences.eyebrow")}
          </span>
          <h1 className="authForm__title">{t("emailPreferences.title")}</h1>
          <p className="authForm__subtitle">
            {t("emailPreferences.intro", {
              email: preferences.email,
              username: preferences.username,
            })}
          </p>
        </header>

        {allOff ? (
          <p className="emailPreferences__done" role="status">
            <CheckOutlined /> {t("emailPreferences.unsubscribed")}
          </p>
        ) : (
          <Button
            size="large"
            className="authForm__secondary"
            loading={saving}
            onClick={unsubscribe}
          >
            {t("emailPreferences.unsubscribeAll")}
          </Button>
        )}

        <ul className="emailPreferences__list">
          {EMAIL_SETTINGS.map((setting) => {
            const label = t(`settings.notifications.${setting.key}`);
            const value = preferences.settings[setting.key];
            return (
              <li className="emailPreferences__row" key={setting.key}>
                <span className="emailPreferences__label">{label}</span>
                {setting.type === "switch" ? (
                  <Switch
                    aria-label={label}
                    checked={value === true}
                    disabled={saving}
                    onChange={(checked) => change(setting.key, checked)}
                  />
                ) : setting.type === "select" ||
                  setting.type === "segmented" ? (
                  <Select
                    aria-label={label}
                    className="emailPreferences__select"
                    value={value as string}
                    disabled={saving}
                    onChange={(option) => change(setting.key, option)}
                    options={setting.options.map((option) => ({
                      value: option,
                      label: t(
                        `settings.notifications.${setting.key}_${option}`,
                      ),
                    }))}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>

        <p className="authForm__note">{t("emailPreferences.alwaysSent")}</p>
      </div>
    </AuthLayout>
  );
};
