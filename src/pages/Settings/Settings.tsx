import React from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { Segmented } from "antd";
import {
  ArrowLeftOutlined,
  DesktopOutlined,
  MoonOutlined,
  SunOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { themeStore, ThemeMode } from "../../store/themeStore";
import { authStore } from "../../store/authStore";
import { userStore } from "../../store/userStore";
import { notifyError } from "../../helpers/notifyError";

import { SETTINGS_SECTIONS } from "./settingsDefinitions";
import { SettingsSection } from "./SettingsSection";
import { AccountSection } from "./AccountSection";

import "./Settings.less";

/** Light / dark / system: saved with the user, or in this browser */
export const ThemeSetting = observer(() => {
  const { t } = useTranslation();

  const changeTheme = (themeMode: ThemeMode) => {
    themeStore.setThemeMode(themeMode);
    // Visitors and guests keep their choice in this browser only
    if (authStore.hasAccess && !authStore.isGuest && userStore.username) {
      userStore
        .updateProfilSettings({ theme: themeMode })
        .catch((err) => notifyError(err, t("settings.themeSaveFailed")));
    }
  };

  return (
    <section className="settings__section" aria-labelledby="settings-display">
      <h2 className="settings__sectionTitle" id="settings-display">
        {t("settings.display")}
      </h2>
      <div className="settings__row">
        <span className="settings__label">{t("settings.theme")}</span>
        <Segmented<ThemeMode>
          aria-label={t("settings.theme")}
          value={themeStore.themeMode}
          onChange={changeTheme}
          options={[
            {
              value: "light",
              label: t("settings.themeLight"),
              icon: <SunOutlined />,
            },
            {
              value: "dark",
              label: t("settings.themeDark"),
              icon: <MoonOutlined />,
            },
            {
              value: "system",
              label: t("settings.themeSystem"),
              icon: <DesktopOutlined />,
            },
          ]}
        />
      </div>
      <p className="settings__help">{t("settings.themeHelp")}</p>
    </section>
  );
});

export const Settings = () => {
  const { t } = useTranslation();
  return (
    <div className="settings__container">
      <div className="settings__containerBackground"></div>
      <div className="settings__title">&nbsp;{t("settings.title")}</div>
      <ThemeSetting />
      {SETTINGS_SECTIONS.map((section) => (
        <SettingsSection key={section.key} section={section} />
      ))}
      <AccountSection />

      <Link
        className="settings__returnLink"
        to="/"
        aria-label={t("settings.back")}
      >
        <ArrowLeftOutlined />
      </Link>
    </div>
  );
};
